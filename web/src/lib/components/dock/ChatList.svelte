<script lang="ts">
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import { tick } from 'svelte';
	import Braille from '#lib/dx/Braille.svelte';
	import type { Chat } from '#lib/api/bindings.ts';
	import { ROLE_LABEL } from '#lib/model.ts';
	import { ago } from '#lib/format.ts';

	/**
	 * Every chat of the course as a small tree for the dock's picker: the ones waiting on you first, then newest first;
	 * branches sit under the chat they came from on a hairline. A chat open in a tab is marked; the showing one holds
	 * the accent dither. Arrow keys move, Enter opens. With `ondelete`, each row has a delete button (on hover or focus;
	 * always on touch) that asks first, in the row; a chat goes with every branch under it.
	 */
	let {
		chats,
		active,
		open = [],
		onpick,
		ondelete
	}: { chats: Chat[]; active: string | null; open?: string[]; onpick: (id: string) => void; ondelete?: (id: string) => Promise<boolean> } = $props();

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

	// the row asking "Delete this chat?", and whether its delete is on its way
	let asking = $state<string | null>(null);
	let deleting = $state(false);
	let listEl = $state<HTMLElement>();
	/** How many branches sit under the row at `i` (the rows after it, deeper than it). */
	function branchesUnder(i: number): number {
		let n = 0;
		while (rows[i + n + 1] && rows[i + n + 1].depth > rows[i].depth) n++;
		return n;
	}
	async function remove(id: string) {
		if (!ondelete || deleting) return;
		const i = rows.findIndex((r) => r.chat.id === id);
		deleting = true;
		const ok = await ondelete(id);
		deleting = false;
		asking = null;
		await tick();
		// the focus goes to the row that took its place (or stays on it when it wasn't deleted)
		const all = [...(listEl?.querySelectorAll<HTMLElement>('button.row') ?? [])];
		all[Math.max(0, Math.min(all.length - 1, ok ? i : rows.findIndex((r) => r.chat.id === id)))]?.focus();
	}
	async function ask(id: string) {
		asking = id;
		await tick();
		listEl?.querySelector<HTMLElement>('.confirm .keep')?.focus();
	}
	async function keep() {
		const id = asking;
		asking = null;
		await tick();
		listEl?.querySelector<HTMLElement>(`[data-chat="${id}"] .del`)?.focus();
	}

	function key(e: KeyboardEvent) {
		const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
		if (!d) return;
		e.preventDefault();
		const all = [...(e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('button.row')];
		const i = all.indexOf(document.activeElement as HTMLElement);
		all[Math.max(0, Math.min(all.length - 1, i + d))]?.focus();
	}
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<ul class="list" role="tree" aria-label="Chats" bind:this={listEl} onkeydown={key}>
	{#each rows as { chat, depth }, i (chat.id)}
		<li role="treeitem" aria-selected={chat.id === active} aria-level={depth + 1} style:--depth={depth} data-chat={chat.id}>
			{#if asking === chat.id}
				{@const n = branchesUnder(i)}
				<!-- svelte-ignore a11y_no_static_element_interactions -->
				<div
					class="confirm"
					role="group"
					aria-label={`Delete ${chat.title}`}
					onkeydown={(e) => {
						if (e.key !== 'Escape') return;
						e.stopPropagation();
						void keep();
					}}
				>
					<span class="q">Delete this chat{n ? ` and its ${n} ${n === 1 ? 'branch' : 'branches'}` : ''}?</span>
					<button type="button" class="yes" disabled={deleting} onclick={() => void remove(chat.id)}>{deleting ? 'Deleting…' : 'Delete'}</button>
					<button type="button" class="keep" disabled={deleting} onclick={() => void keep()}>Keep</button>
				</div>
			{:else}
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
				{#if ondelete}
					<button type="button" class="del" aria-label={`Delete ${chat.title}`} title="Delete this chat" disabled={deleting} onclick={() => void ask(chat.id)}><Trash2 aria-hidden="true" /></button>
				{/if}
			{/if}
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
		display: flex;
		align-items: center;
		gap: 2px;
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
		flex: 1;
		min-inline-size: 0;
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
	/* the delete button: shows on the row's hover or focus (always on touch) */
	.del {
		display: inline-grid;
		place-items: center;
		flex: none;
		inline-size: 28px;
		block-size: 28px;
		padding: 0;
		border: 0;
		border-radius: var(--dx-r);
		background: none;
		color: var(--dx-ink-3);
		cursor: pointer;
		opacity: 0;
	}
	li:hover .del,
	li:focus-within .del {
		opacity: 1;
	}
	.del:hover,
	.del:focus-visible {
		color: var(--dx-a2);
		background: var(--dx-line-2);
	}
	.del :global(svg) {
		inline-size: 14px;
		block-size: 14px;
	}
	.confirm {
		flex: 1;
		min-inline-size: 0;
		display: flex;
		align-items: center;
		gap: 6px;
		min-block-size: 34px;
		padding: 0 4px 0 8px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		font-size: 13px;
		color: var(--dx-ink);
	}
	.q {
		flex: 1;
		min-inline-size: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.confirm button {
		flex: none;
		min-block-size: 26px;
		padding: 0 10px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: none;
		font: inherit;
		font-size: 12.5px;
		color: var(--dx-ink-2);
		cursor: pointer;
	}
	.confirm button:hover,
	.confirm button:focus-visible {
		color: var(--dx-ink);
		border-color: var(--dx-ink-3);
	}
	.confirm .yes {
		color: var(--dx-a2);
		border-color: color-mix(in oklch, var(--dx-a2) 45%, transparent);
	}
	.confirm .yes:hover,
	.confirm .yes:focus-visible {
		color: var(--dx-a2);
		border-color: var(--dx-a2);
	}
	.confirm button:disabled {
		cursor: default;
		opacity: 0.6;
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
		.row,
		.confirm {
			min-block-size: 44px;
		}
		.del {
			inline-size: 40px;
			block-size: 40px;
			opacity: 1;
		}
		.confirm button {
			min-block-size: 36px;
		}
	}
</style>
