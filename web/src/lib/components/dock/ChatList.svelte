<script lang="ts">
	import Braille from '#lib/dx/Braille.svelte';
	import type { Chat } from '#lib/api/bindings.ts';
	import { ROLE_LABEL } from '#lib/model.ts';
	import { ago } from '#lib/format.ts';

	/**
	 * Every chat of the course as a small tree for the dock's picker: the ones waiting on you first, then newest first;
	 * branches sit under the chat they came from on a hairline. A chat open in a tab is marked; the showing one holds
	 * the accent dither. Arrow keys move, Enter opens.
	 */
	let { chats, active, open = [], onpick }: { chats: Chat[]; active: string | null; open?: string[]; onpick: (id: string) => void } = $props();

	type Row = { chat: Chat; depth: number };
	const waits = (c: Chat) => Number(c.status === 'asking' || c.status === 'working');
	const rows = $derived.by(() => {
		const out: Row[] = [];
		const order = (a: Chat, b: Chat) => waits(b) - waits(a) || b.updatedAt - a.updatedAt;
		const kids = (pid: string) => chats.filter((c) => c.parentId === pid).sort(order);
		const walk = (c: Chat, depth: number) => {
			out.push({ chat: c, depth });
			for (const k of kids(c.id)) walk(k, depth + 1);
		};
		const ids = new Set(chats.map((c) => c.id));
		for (const c of chats.filter((c) => c.parentId === null || !ids.has(c.parentId)).sort(order)) walk(c, 0);
		return out;
	});

	function key(e: KeyboardEvent) {
		const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
		if (!d) return;
		e.preventDefault();
		const all = [...(e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('button')];
		const i = all.indexOf(document.activeElement as HTMLElement);
		all[Math.max(0, Math.min(all.length - 1, i + d))]?.focus();
	}
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<ul class="list" role="tree" aria-label="Chats" onkeydown={key}>
	{#each rows as { chat, depth } (chat.id)}
		<li role="treeitem" aria-selected={chat.id === active} aria-level={depth + 1} style:--depth={depth}>
			<button type="button" class="row dx-dith" class:on={chat.id === active} onclick={() => onpick(chat.id)}>
				<span class="role">{ROLE_LABEL[chat.role]}</span>
				<span class="title">{chat.title}</span>
				<span class="end">
					{#if chat.status === 'working'}<Braille label="Working" />
					{:else if chat.status === 'asking'}<span class="ask">your turn</span>
					{:else if chat.status === 'error'}<span class="when">stopped</span>
					{:else}<span class="when">{ago(chat.updatedAt)}</span>{/if}
					{#if open.includes(chat.id)}<span class="tabbed" title="Open in a tab" aria-label="open in a tab"></span>{/if}
				</span>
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
	li {
		position: relative;
		padding-inline-start: calc(var(--depth) * 16px);
	}
	/* a branch hangs off its parent on a hairline */
	li[aria-level='2']::before,
	li[aria-level='3']::before,
	li[aria-level='4']::before {
		content: '';
		position: absolute;
		inset-block: 0 50%;
		inset-inline-start: calc(var(--depth) * 16px - 9px);
		inline-size: 7px;
		border-inline-start: 1px solid var(--dx-line-3);
		border-block-end: 1px solid var(--dx-line-3);
	}
	.row {
		display: flex;
		align-items: center;
		gap: 10px;
		inline-size: 100%;
		min-block-size: 34px;
		padding: 0 8px;
		background: none;
		border: 0;
		border-radius: var(--dx-r);
		text-align: start;
		color: var(--dx-ink-2);
		cursor: pointer;
		font-size: 13.5px;
	}
	.row:hover,
	.row.on {
		color: var(--dx-ink);
	}
	.role {
		flex: none;
		inline-size: 56px;
		font-family: var(--dx-mono);
		font-size: 11px;
		color: var(--dx-ink-3);
	}
	.title {
		flex: 1;
		min-inline-size: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.end {
		flex: none;
		display: inline-flex;
		align-items: center;
		gap: 8px;
		font-family: var(--dx-mono);
		font-size: 11px;
	}
	.when {
		color: var(--dx-ink-3);
	}
	.ask {
		color: var(--dx-accent-ink);
	}
	.tabbed {
		inline-size: 6px;
		block-size: 6px;
		border-radius: 1px;
		background: var(--dx-ink-3);
	}
	.none {
		padding: 10px 8px;
	}
	@media (pointer: coarse) {
		.row {
			min-block-size: 44px;
		}
	}
</style>
