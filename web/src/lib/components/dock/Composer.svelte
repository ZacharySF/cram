<script lang="ts">
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import Square from '@lucide/svelte/icons/square';
	import EffortChip from './EffortChip.svelte';
	import type { ChatSession } from './chat-session.svelte.ts';
	import { ROLE_LABEL } from '#lib/model.ts';

	/**
	 * A chat's message box, pinned at the foot of the dock's ChatView and of the Cat tutor's stage: Enter sends, Shift
	 * Enter breaks the line, Stop while the agent works, the effort chip under it. `el` is the textarea, for focus;
	 * `branching`: the chat above lets a selection branch, so the hint says so.
	 */
	let {
		session,
		el = $bindable(),
		branching = true,
		onsent
	}: { session: ChatSession; el?: HTMLTextAreaElement; branching?: boolean; onsent?: () => void } = $props();

	const chat = $derived(session.chat);

	async function send(e?: SubmitEvent) {
		e?.preventDefault();
		if (await session.send()) onsent?.();
	}
</script>

<form class="compose" onsubmit={send}>
	{#if session.sendError}<div class="dx-error" role="alert"><span>Didn’t send: {session.sendError}</span><button type="submit" class="dx-link">Try again</button></div>{/if}
	<div class="field">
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
		<button type="submit" class="send" aria-label="Send" title="Send (Enter)" disabled={!session.text.trim() || session.sending || session.locked}><ArrowUp /></button>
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
		padding: 5px 5px 5px 12px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: var(--dx-sunk);
	}
	.field:focus-within {
		border-color: var(--dx-chat);
	}
	.field:has(textarea:disabled) {
		opacity: 0.45;
		border-style: dashed;
	}
	.field textarea {
		flex: 1;
		min-block-size: 36px;
		max-block-size: 220px;
		field-sizing: content;
		resize: none;
		padding: 7px 0;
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
