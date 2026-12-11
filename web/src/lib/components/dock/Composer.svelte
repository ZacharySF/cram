<script lang="ts">
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import Square from '@lucide/svelte/icons/square';
	import ImagePlus from '@lucide/svelte/icons/image-plus';
	import X from '@lucide/svelte/icons/x';
	import Loader from '#lib/dx/Loader.svelte';
	import EffortChip from './EffortChip.svelte';
	import type { ChatSession } from './chat-session.svelte.ts';
	import { ROLE_LABEL } from '#lib/model.ts';
	import { MAX_PICTURES, picturesIn } from '#lib/pictures.ts';

	/**
	 * A chat's message box, pinned at the foot of the dock's ChatView and of the Cat tutor's stage: Enter sends, Shift
	 * Enter breaks the line, Stop while the agent works, the effort chip under it. Pictures come in by pasting, by
	 * dropping them on the chat (the view hands drops to the session) or with the picture button (the camera on a
	 * phone); they wait as thumbnails over the box, each with its ×. `el` is the textarea, for focus; `branching`: the
	 * chat above lets a selection branch, so the hint says so.
	 */
	let {
		session,
		el = $bindable(),
		branching = true,
		onsent
	}: { session: ChatSession; el?: HTMLTextAreaElement; branching?: boolean; onsent?: () => void } = $props();

	const chat = $derived(session.chat);
	const full = $derived(session.pictures.length + session.preparing >= MAX_PICTURES);
	let picker = $state<HTMLInputElement>();

	async function send(e?: SubmitEvent) {
		e?.preventDefault();
		if (await session.send()) onsent?.();
	}

	/** A pasted picture (a screenshot, a copied photo) joins the draft; pasted words paste as usual. */
	function paste(e: ClipboardEvent) {
		const data = e.clipboardData;
		const listed = picturesIn(data?.files);
		// some browsers list a pasted picture only among the items
		const files = listed.length ? listed : picturesIn([...(data?.items ?? [])].flatMap((i) => i.getAsFile() ?? []));
		if (!files.length) return;
		e.preventDefault();
		void session.addPictures(files);
	}

	function picked() {
		if (!picker) return;
		void session.addPictures(picturesIn(picker.files));
		picker.value = '';
		el?.focus();
	}
</script>

<form class="compose" onsubmit={send}>
	{#if session.sendError}<div class="dx-error" role="alert"><span>Didn’t send: {session.sendError}</span><button type="submit" class="dx-link">Try again</button></div>{/if}
	{#if session.pictureError}<div class="dx-error" role="alert"><span>{session.pictureError}</span><button type="button" class="dx-link" onclick={() => (session.pictureError = null)}>OK</button></div>{/if}
	{#if session.pictures.length || session.preparing}
		<ul class="pics" aria-label="Pictures to send">
			{#each session.pictures as p, i (p.id)}
				<li class="pic">
					<img src={p.url} alt={`Picture ${i + 1}`} draggable="false" />
					<button type="button" class="drop" aria-label={`Remove picture ${i + 1}`} title="Remove" onclick={() => session.removePicture(p.id)}><X /></button>
				</li>
			{/each}
			{#each { length: session.preparing } as _, i (i)}
				<li class="pic wait"><Loader kind="breathe" size={14} label="Getting the picture ready" /></li>
			{/each}
		</ul>
	{/if}
	<div class="field" class:over={session.dragging}>
		<button
			type="button"
			class="dx-icon attach"
			aria-label="Add a picture"
			title={full ? `Up to ${MAX_PICTURES} pictures` : 'Add a picture (or paste one)'}
			disabled={session.locked || full}
			onclick={() => picker?.click()}><ImagePlus /></button
		>
		<input bind:this={picker} type="file" accept="image/*" multiple hidden onchange={picked} />
		<textarea
			bind:this={el}
			bind:value={session.text}
			rows="1"
			placeholder={session.agentOff
				? 'The agents are off'
				: session.locked
					? 'Answer the question above first'
					: session.lessonWaits
						? 'Or tell the tutor what’s unclear'
						: session.working
							? 'Add a follow-up (sent when it’s done)'
							: chat.excerpt && !session.messages.length
								? 'What do you want to know about this passage?'
								: `Ask the ${ROLE_LABEL[chat.role].toLowerCase()}…`}
			aria-label="Message"
			disabled={session.locked}
			onpaste={paste}
			onkeydown={(e) => {
				if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
					e.preventDefault();
					void send();
				}
			}}
		></textarea>
		{#if session.working}
			<button type="button" class="dx-icon" aria-label="Stop the agent" title="Stop" onclick={() => session.stop()}><Square /></button>
		{/if}
		<button type="submit" class="send" aria-label="Send" title="Send (Enter)" disabled={!session.ready || session.sending || session.locked}><ArrowUp /></button>
	</div>
	<div class="under">
		{#if !session.agentOff}<EffortChip {chat} store={session.store} />{/if}
		<p class="dx-hint keys"><kbd>enter</kbd> send · <kbd>shift enter</kbd> new line{branching ? ' · select text to branch' : ''}</p>
	</div>
</form>

<style>
	.compose {
		display: grid;
		gap: 6px;
		padding: 10px var(--side, 16px) 16px;
	}
	.field {
		display: flex;
		align-items: flex-end;
		gap: 4px;
		padding: 5px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: var(--dx-sunk);
	}
	.field:focus-within,
	.field.over {
		border-color: var(--dx-chat);
	}
	.field.over {
		border-style: dashed;
	}
	.field:has(textarea:disabled) {
		opacity: 0.45;
		border-style: dashed;
	}
	.attach {
		align-self: flex-end;
		inline-size: 36px;
		block-size: 36px;
	}
	.field textarea {
		flex: 1;
		min-inline-size: 0;
		min-block-size: 36px;
		max-block-size: 220px;
		field-sizing: content;
		resize: none;
		padding: 7px 0 7px 2px;
		background: none;
		border: 0;
		outline: none;
		font: inherit;
		font-size: 15px;
		color: var(--dx-ink);
	}
	.field textarea::placeholder {
		color: var(--dx-ink-3);
	}
	/* pictures waiting to go: square thumbnails on a hairline, each with its × in the corner */
	.pics {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.pic {
		position: relative;
		display: grid;
		place-items: center;
		inline-size: 64px;
		block-size: 64px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: var(--dx-sunk);
		overflow: hidden;
	}
	.pic img {
		inline-size: 100%;
		block-size: 100%;
		object-fit: cover;
	}
	.drop {
		position: absolute;
		inset: 2px 2px auto auto;
		display: grid;
		place-items: center;
		inline-size: 20px;
		block-size: 20px;
		padding: 0;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r-sm);
		background: var(--dx-pane-solid);
		color: var(--dx-ink);
		cursor: pointer;
	}
	.drop:hover,
	.drop:focus-visible {
		border-color: var(--dx-chat);
	}
	.drop :global(svg) {
		inline-size: 12px;
		block-size: 12px;
	}
	.send {
		display: grid;
		place-items: center;
		flex: none;
		inline-size: 36px;
		block-size: 36px;
		padding: 0;
		border: 0;
		border-radius: 999px;
		background: var(--dx-ink);
		color: var(--dx-ground);
		cursor: pointer;
	}
	.send :global(svg) {
		inline-size: 17px;
		block-size: 17px;
	}
	.send:disabled {
		background: var(--dx-line-2);
		color: var(--dx-ink-3);
		cursor: default;
	}
	/* a size container, so the effort chip's popover can be no wider than the composer */
	.under {
		container-type: inline-size;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px 12px;
	}
	.keys {
		margin: 0;
		font-family: var(--dx-mono);
		font-size: 11px;
	}
	@media (pointer: coarse) {
		.keys {
			display: none;
		}
		/* a 44px target for the × on a touch screen, the visible box staying small */
		.drop::after {
			content: '';
			position: absolute;
			inset: -12px;
		}
		.attach {
			inline-size: 44px;
			block-size: 44px;
			margin: -4px 0;
		}
	}
	@media (max-width: 760px) {
		.compose {
			padding-block-end: 10px;
		}
		.keys {
			display: none;
		}
	}
</style>
