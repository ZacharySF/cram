<script lang="ts">
	import MessagesSquare from '@lucide/svelte/icons/messages-square';
	import type { Chat } from '#lib/api/bindings.ts';
	import { ROLE_LABEL } from '#lib/model.ts';
	import { ui } from '#lib/ui.svelte.ts';

	/**
	 * Chats on the map, newest first, their titles in a list on hover or focus: a card's tab hanging from its bottom
	 * edge (a dot per chat, up to three, and how many past one), or with `tray` the map's Course chats, for the chats
	 * about no unit. The stack opens the newest; a title opens that chat. `zoom`: the map's scale, so the list reads at
	 * the same size at any zoom.
	 */
	let { chats, courseId, tray = false, zoom = 1 }: { chats: Chat[]; courseId: string; tray?: boolean; zoom?: number } = $props();

	const active = $derived(ui.dock.activeChat(courseId));
	const open = (c: Chat) => ui.dock.open({ courseId, chatId: c.id });
	const name = (c: Chat) => `${ROLE_LABEL[c.role]}: ${c.title}`;
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="stack" class:tray data-chat onpointerdown={(e) => e.stopPropagation()}>
	<button
		type="button"
		class="face"
		class:on={chats.some((c) => c.id === active)}
		aria-label={chats.length === 1 ? `Open the ${name(chats[0])}` : `${tray ? 'Course chats' : 'Chats'}: ${chats.length}. Open the newest, ${name(chats[0])}`}
		onclick={() => open(chats[0])}
	>
		<MessagesSquare aria-hidden="true" />
		{#if tray}<span class="dx-label">Course chats</span>{/if}
		<span class="dots" aria-hidden="true">
			{#each chats.slice(0, 3) as c (c.id)}<i class="dot {c.status}" class:on={c.id === active}></i>{/each}
		</span>
		{#if chats.length > 1}<span class="n" aria-hidden="true">{chats.length}</span>{/if}
	</button>
	<ul class="peek dx-pane" style:scale={tray ? undefined : 1 / zoom}>
		{#each chats as c (c.id)}
			<li>
				<button type="button" class:on={c.id === active} onclick={() => open(c)}>
					<i class="dot {c.status}" aria-hidden="true"></i>
					<span class="role dx-label">{ROLE_LABEL[c.role]}</span>
					<span class="title">{c.title}</span>
				</button>
			</li>
		{/each}
	</ul>
</div>

<style>
	.stack {
		position: relative;
	}
	.face {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		block-size: 22px;
		padding: 0 8px;
		border: 1px solid var(--dx-line-3);
		border-block-start: 0;
		border-radius: 0 0 var(--dx-r) var(--dx-r);
		background: var(--dx-pane-solid);
		color: var(--dx-ink-2);
		font: 500 12px / 1 var(--dx-mono);
		cursor: pointer;
	}
	.face :global(svg) {
		inline-size: 13px;
		block-size: 13px;
	}
	.face:hover,
	.face:focus-visible,
	.face.on {
		border-color: var(--dx-ink-3);
		color: var(--dx-ink);
	}
	.face:focus-visible {
		outline: 1px solid var(--dx-accent-ink);
		outline-offset: 1px;
	}
	.dots {
		display: inline-flex;
	}
	.dot {
		inline-size: 8px;
		block-size: 8px;
		flex: none;
		border-radius: 50%;
		border: 1px solid var(--dx-ink-3);
		background: var(--dx-pane-solid);
	}
	.dots .dot + .dot {
		margin-inline-start: -3px;
	}
	.dot.on {
		border-color: var(--dx-ink);
		background: var(--dx-ink-3);
	}
	.dot.working,
	.dot.asking {
		border-color: var(--dx-accent-ink);
		background: var(--dx-accent);
	}
	.dot.error {
		border-color: var(--dx-a2);
	}
	/* the course's own chats: a labelled pill in the map's corner */
	.tray .face {
		block-size: 30px;
		padding: 0 10px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: var(--dx-pane-2);
	}
	.tray .face :global(svg) {
		inline-size: 14px;
		block-size: 14px;
	}
	.tray .face .dx-label {
		color: inherit;
	}
	.peek {
		display: none;
		position: absolute;
		z-index: 6;
		inset-block-start: calc(100% + 4px);
		inset-inline-start: 0;
		transform-origin: 0 0;
		min-inline-size: 220px;
		max-inline-size: 300px;
		max-block-size: 280px;
		overflow-y: auto;
		margin: 0;
		padding: 4px;
		list-style: none;
		background: var(--dx-pane-2);
		box-shadow: 0 16px 36px -14px oklch(0 0 0 / 0.8);
	}
	.tray .peek {
		inset-block: auto calc(100% + 4px);
		transform-origin: 0 100%;
	}
	/* a bridge over the gap, so the pointer can reach the list */
	.peek::before {
		content: '';
		position: absolute;
		inset-inline: 0;
		inset-block-start: -6px;
		block-size: 6px;
	}
	.tray .peek::before {
		inset-block: auto -6px;
	}
	.stack:hover .peek,
	.stack:focus-within .peek {
		display: block;
	}
	.peek button {
		display: grid;
		grid-template-columns: auto auto minmax(0, 1fr);
		align-items: center;
		gap: 8px;
		inline-size: 100%;
		padding: 6px 8px;
		border: 0;
		border-radius: var(--dx-r);
		background: none;
		color: var(--dx-ink-2);
		text-align: start;
		cursor: pointer;
	}
	.peek button:hover,
	.peek button:focus-visible,
	.peek button.on {
		background: var(--dx-sunk);
		color: var(--dx-ink);
		outline: none;
	}
	.role {
		font-size: 10.5px;
	}
	.title {
		font-size: 13px;
		line-height: 1.3;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
</style>
