<script lang="ts">
	import CornerDownRight from '@lucide/svelte/icons/corner-down-right';
	import Braille from '#lib/dx/Braille.svelte';
	import type { Chat } from '#lib/api/bindings.ts';
	import { ROLE_LABEL } from '#lib/model.ts';

	/** Chats as a small tree: roots newest first, branches indented under their parent. */
	let { chats, active, onpick }: { chats: Chat[]; active: string | null; onpick: (id: string) => void } = $props();

	type Row = { chat: Chat; depth: number };
	const rows = $derived.by(() => {
		const out: Row[] = [];
		const kids = (pid: string | null) => chats.filter((c) => c.parentId === pid).sort((a, b) => b.updatedAt - a.updatedAt);
		const walk = (c: Chat, depth: number) => {
			out.push({ chat: c, depth });
			for (const k of kids(c.id)) walk(k, depth + 1);
		};
		const ids = new Set(chats.map((c) => c.id));
		for (const c of chats.filter((c) => c.parentId === null || !ids.has(c.parentId)).sort((a, b) => b.updatedAt - a.updatedAt)) walk(c, 0);
		return out;
	});
</script>

<ul class="list" role="tree" aria-label="Chats">
	{#each rows as { chat, depth } (chat.id)}
		<li role="treeitem" aria-selected={chat.id === active} aria-level={depth + 1}>
			<button type="button" class:on={chat.id === active} style:padding-inline-start={`${8 + depth * 14}px`} onclick={() => onpick(chat.id)}>
				{#if depth}<CornerDownRight size={12} aria-hidden="true" />{/if}
				<span class="role dx-label">{ROLE_LABEL[chat.role]}</span>
				<span class="title">{chat.title}</span>
				{#if chat.status === 'working'}<Braille label="Working" />{:else if chat.status === 'asking'}<span class="ask dx-label">your turn</span>{:else if chat.status === 'error'}<span class="dx-label">stopped</span>{/if}
			</button>
		</li>
	{:else}
		<li class="none dx-hint">No chats yet. Start one, or press Learn on a unit.</li>
	{/each}
</ul>

<style>
	.list {
		list-style: none;
		margin: 0;
		padding: 4px;
		display: grid;
		gap: 1px;
	}
	button {
		display: flex;
		align-items: center;
		gap: 8px;
		inline-size: 100%;
		min-block-size: 30px;
		padding: 0 8px;
		background: none;
		border: 0;
		text-align: start;
		color: var(--dx-ink-2);
		cursor: pointer;
		font-size: 13px;
	}
	button:hover {
		background: var(--dx-line);
		color: var(--dx-ink);
	}
	button.on {
		color: var(--dx-ink);
		background: var(--dx-line);
		box-shadow: inset 1px 0 0 var(--dx-accent);
	}
	button :global(svg) {
		flex: none;
		color: var(--dx-ink-3);
	}
	.role {
		flex: none;
		inline-size: 52px;
	}
	.title {
		flex: 1;
		min-inline-size: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.ask {
		flex: none;
		white-space: nowrap;
		color: var(--dx-accent-ink);
	}
	.none {
		padding: 8px;
	}
	@media (pointer: coarse) {
		button {
			min-block-size: 44px;
		}
	}
</style>
