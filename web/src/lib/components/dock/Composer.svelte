<script lang="ts">
	import { untrack } from 'svelte';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import Square from '@lucide/svelte/icons/square';
	import ImagePlus from '@lucide/svelte/icons/image-plus';
	import Mic from '@lucide/svelte/icons/mic';
	import MicOff from '@lucide/svelte/icons/mic-off';
	import X from '@lucide/svelte/icons/x';
	import Loader from '#lib/dx/Loader.svelte';
	import EffortChip from './EffortChip.svelte';
	import type { ChatSession } from './chat-session.svelte.ts';
	import { ROLE_LABEL } from '#lib/model.ts';
	import { MAX_PICTURES, picturesIn } from '#lib/pictures.ts';
	import { Speech } from '#lib/speech/speech.svelte.ts';

	/**
	 * A chat's message box, pinned at the foot of the dock's ChatView and of the Cat tutor's stage: Enter sends, Shift
	 * Enter breaks the line, Stop while the agent works, the effort chip under it. Pictures come in by pasting, by
	 * dropping them on the chat (the view hands drops to the session) or with the picture button (the camera on a
	 * phone); they wait as thumbnails over the box, each with its ×. `el` is the textarea, for focus.
	 *
	 * Send fills the box's right edge; the mic sits under it on the effort row. The mic dictates into the box (`Speech`, as
	 * New course hears): the words arrive in the box as they are heard, after what was already typed, and the box
	 * is the mic's while it listens; a second tap stops. Sending stops it too. Where this computer can't hear
	 * (whisper.cpp or ffmpeg missing), the mic says what to install.
	 */
	let { session, el = $bindable(), onsent }: { session: ChatSession; el?: HTMLTextAreaElement; onsent?: () => void } = $props();

	const chat = $derived(session.chat);
	const full = $derived(session.pictures.length + session.preparing >= MAX_PICTURES);
	let picker = $state<HTMLInputElement>();

	// dictation: `base` is the box's words before the ones still arriving; `heed` is off once the words go elsewhere
	let base = '';
	let heed = $state(false);
	/** The mic's error or install hint is showing (after a tap, until OK). */
	let noticed = $state(false);
	const speech = new Speech((s) => {
		if (!heed) return;
		base = joined(base, s);
		write();
	});
	const dictating = $derived(speech.listening || speech.preparing);
	const clock = $derived(`${Math.floor(speech.seconds / 60)}:${String(speech.seconds % 60).padStart(2, '0')}`);

	function joined(...parts: string[]): string {
		return parts
			.map((p) => p.trim())
			.filter(Boolean)
			.join(' ');
	}

	function write() {
		session.text = joined(base, speech.arriving);
	}

	// the words still arriving show in the box as they come
	$effect(() => {
		speech.arriving;
		untrack(() => heed && write());
	});

	// another chat, or leaving: the mic stops and late words go nowhere
	$effect(() => {
		session;
		void speech.probe();
		return () => {
			heed = false;
			speech.close();
		};
	});

	function mic() {
		if (speech.unavailable) {
			noticed = true;
			return;
		}
		if (dictating) return speech.stop();
		base = session.text;
		heed = true;
		noticed = true;
		speech.start();
		el?.focus();
	}

	async function send(e?: SubmitEvent) {
		e?.preventDefault();
		if (session.ready && !session.sending) {
			heed = false;
			speech.close();
		}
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

{#snippet words(text: string)}
	{#each text.split('`') as part, i (i)}{#if i % 2}<code>{part}</code>{:else}{part}{/if}{/each}
{/snippet}

<form class="compose" onsubmit={send}>
	{#if session.sendError}<div class="dx-error" role="alert"><span>Didn’t send: {session.sendError}</span><button type="submit" class="dx-link">Try again</button></div>{/if}
	{#if session.pictureError}<div class="dx-error" role="alert"><span>{session.pictureError}</span><button type="button" class="dx-link" onclick={() => (session.pictureError = null)}>OK</button></div>{/if}
	{#if noticed && speech.error}<div class="note" role="note"><span>{@render words(speech.error)}</span><button type="button" class="dx-link" onclick={() => (noticed = false)}>OK</button></div>{/if}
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
			readonly={speech.listening || !!speech.arriving}
			placeholder={speech.listening
				? 'Listening…'
				: session.agentOff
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
			oninput={() => (base = session.text)}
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
		<div class="keys">
			<button type="submit" class="key send" aria-label="Send" title="Send (Enter)" disabled={!session.ready || session.sending || session.locked}><ArrowUp /></button>
		</div>
	</div>
	<div class="under">
		{#if !session.agentOff}<EffortChip {chat} store={session.store} />{/if}
		<span class="end">
			{#if heed && (speech.listening || speech.status)}
				<span class="heard" aria-live="polite">
					{#if speech.listening}<i class="dot" aria-hidden="true"></i>Listening <span class="time">{clock}</span>{:else}{speech.status}{/if}
				</span>
			{/if}
			{#if speech.supported}
				<button
					type="button"
					class="key mic"
					class:live={speech.listening}
					class:off={speech.unavailable}
					style:--lv={speech.local ? Math.min(1, speech.loudness * 8) : speech.arriving ? 0.8 : 0.4}
					aria-pressed={dictating}
					aria-label={dictating ? 'Stop dictating' : speech.unavailable ? 'Dictation isn’t set up on this computer' : 'Dictate'}
					title={dictating ? 'Stop dictating' : speech.unavailable ? (speech.error ?? 'Dictation isn’t set up') : 'Dictate into the box'}
					disabled={session.locked}
					onclick={mic}
				>
					{#if speech.preparing}<Loader kind="pulse" size={12} label="Getting the mic ready" />{:else if speech.unavailable}<MicOff />{:else}<Mic />{/if}
				</button>
			{/if}
		</span>
	</div>
</form>

<style>
	.compose {
		display: grid;
		gap: 6px;
		padding: 10px var(--side, 16px) 16px;
	}
	/* `--inset`: the gap around the keys on the right edge, the same above, beside and below them */
	.field {
		--inset: 3px;
		display: flex;
		align-items: flex-end;
		gap: 4px;
		padding: var(--inset) var(--inset) var(--inset) 5px;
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
		margin-block-end: 2px;
		inline-size: 36px;
		block-size: 36px;
	}
	.field textarea {
		flex: 1;
		align-self: stretch;
		min-inline-size: 0;
		min-block-size: 36px;
		max-block-size: 220px;
		field-sizing: content;
		resize: none;
		padding: 9px 0 9px 2px;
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
	/* send fills the box's right edge: a quiet rounded key, the box's corner less the inset */
	.keys {
		flex: none;
		align-self: stretch;
		display: grid;
		grid-template-rows: minmax(28px, 1fr);
		grid-auto-rows: 28px;
		gap: var(--inset);
		inline-size: 34px;
	}
	.key {
		display: grid;
		place-items: center;
		padding: 0;
		border: 0;
		border-radius: max(1px, calc(var(--dx-r) - var(--inset)));
		background: var(--dx-line);
		color: var(--dx-ink-2);
		cursor: pointer;
		transition:
			background 0.15s var(--dx-ease),
			color 0.15s var(--dx-ease);
	}
	.key :global(svg) {
		inline-size: 16px;
		block-size: 16px;
	}
	.key:hover:not(:disabled) {
		background: var(--dx-line-2);
		color: var(--dx-ink);
	}
	.key:focus-visible {
		outline: 1px solid var(--dx-chat);
		outline-offset: 0;
	}
	.key:disabled {
		color: var(--dx-ink-3);
		cursor: default;
	}
	/* the accent only once there is something to send */
	.send:not(:disabled) {
		background: var(--dx-chat);
		color: var(--dx-chat-ink);
	}
	.send:not(:disabled):hover {
		background: color-mix(in oklch, var(--dx-chat) 85%, var(--dx-ink));
		color: var(--dx-chat-ink);
	}
	/* the mic, on the effort row, under Send: same width, lined up with Send's right edge */
	.mic {
		--inset: 3px;
		inline-size: 34px;
		block-size: 28px;
		margin-inline-end: 4px;
		color: var(--dx-ink-3);
	}
	.end {
		display: inline-flex;
		align-items: center;
		gap: 10px;
		margin-inline-start: auto;
	}
	.mic :global(svg) {
		inline-size: 14px;
		block-size: 14px;
	}
	/* listening: the accent, its ring swelling with the voice (`--lv`, 0 to 1) */
	.mic.live,
	.mic.live:hover {
		background: color-mix(in oklch, var(--dx-chat) 22%, transparent);
		color: var(--dx-chat);
		box-shadow: inset 0 0 0 calc(1px + var(--lv, 0) * 2px) var(--dx-chat);
		transition: box-shadow 0.1s linear;
	}
	.mic.off {
		opacity: 0.6;
	}
	/* the mic's word: an error, or what to install */
	.note {
		display: flex;
		align-items: baseline;
		gap: 10px;
		padding: 8px 10px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: var(--dx-sunk);
		font-size: 12.5px;
		line-height: 1.45;
		color: var(--dx-ink-2);
	}
	.note span {
		flex: 1;
		min-inline-size: 0;
	}
	.note code {
		font-family: var(--dx-mono);
		font-size: 11.5px;
		color: var(--dx-ink);
		overflow-wrap: anywhere;
	}
	/* how the dictation goes, at the far end under the mic */
	.heard {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font-size: 12.5px;
		color: var(--dx-ink-3);
	}
	.heard .time {
		font-family: var(--dx-mono);
		font-size: 11.5px;
		font-variant-numeric: tabular-nums;
	}
	.dot {
		inline-size: 6px;
		block-size: 6px;
		border-radius: 999px;
		background: var(--dx-chat);
		animation: beat 1.2s ease-in-out infinite;
	}
	@keyframes beat {
		50% {
			opacity: 0.3;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.dot {
			animation: none;
		}
	}
	/* a size container, so the effort chip's popover can be no wider than the composer */
	.under {
		container-type: inline-size;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px 12px;
	}
	@media (pointer: coarse) {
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
		.keys {
			inline-size: 44px;
			grid-template-rows: minmax(40px, 1fr);
			grid-auto-rows: 40px;
		}
	}
	@media (max-width: 760px) {
		.compose {
			padding-block-end: 10px;
		}
	}
</style>
