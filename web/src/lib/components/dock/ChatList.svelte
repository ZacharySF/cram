<script lang="ts">
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import { tick as settle } from 'svelte';
	import Orbit from '#lib/dx/Orbit.svelte';
	import Button from '#lib/dx/Button.svelte';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import type { Chat } from '#lib/api/bindings.ts';
	import { ROLE_LABEL } from '#lib/model.ts';
	import { ago } from '#lib/format.ts';
	import { deletion, isTicked, kept, selectAll, tick } from './chat-select.ts';

	/**
	 * Every chat of the course as a small tree for the dock's picker: the ones waiting on you first, then newest first;
	 * branches sit under the chat they came from on a hairline. A chat open in a tab is marked; the showing one holds
	 * the accent dither. Arrow keys move, Enter opens.
	 *
	 * With `ondelete`, each row has a delete button that asks first, in the row, and a tick box (both on hover or
	 * focus, always on touch; the ticks stay in view once one is ticked) to delete many at once: shift-click ticks a
	 * range, the bar over the list ticks them all, and Delete asks once. A chat goes with every branch under it, so a
	 * branch under a ticked chat shows ticked and can't be unticked alone (chat-select.ts). Esc clears the ticks.
	 */
	let {
		chats,
		active,
		open = [],
		onpick,
		ondelete
	}: { chats: Chat[]; active: string | null; open?: string[]; onpick: (id: string) => void; ondelete?: (ids: string[]) => Promise<boolean> } = $props();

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
	const tree = $derived(rows.map((r) => ({ id: r.chat.id, depth: r.depth })));

	// the ticks: the picked chats (only those still listed count) and the last one clicked, for shift ranges
	let ticks = $state<Set<string>>(new Set());
	let anchor = $state<string | null>(null);
	const picked = $derived(kept(tree, ticks));
	const plan = $derived(deletion(tree, picked));
	const all = $derived(tree.length > 0 && tree.every((r) => isTicked(tree, picked, r.id) !== 'no'));
	// Delete N asking "Delete N chats?" over the list
	let confirming = $state(false);

	function toggle(id: string, range: boolean) {
		const t = tick(picked, tree, id, anchor, range);
		ticks = t.picked;
		anchor = t.anchor;
		confirming = false;
	}
	function clear() {
		ticks = new Set();
		anchor = null;
		confirming = false;
	}
	async function removeMany() {
		if (!ondelete || deleting) return;
		deleting = true;
		const ok = await ondelete(plan.ids);
		deleting = false;
		confirming = false;
		if (ok) clear();
		await settle();
		listEl?.querySelector<HTMLElement>('button.row')?.focus();
	}

	// the row asking "Delete this chat?", and whether a delete is on its way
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
		const ok = await ondelete([id]);
		deleting = false;
		asking = null;
		await settle();
		// the focus goes to the row that took its place (or stays on it when it wasn't deleted)
		const buttons = [...(listEl?.querySelectorAll<HTMLElement>('button.row') ?? [])];
		buttons[Math.max(0, Math.min(buttons.length - 1, ok ? i : rows.findIndex((r) => r.chat.id === id)))]?.focus();
	}
	async function ask(id: string) {
		asking = id;
		await settle();
		listEl?.querySelector<HTMLElement>('.confirm [data-keep]')?.focus();
	}
	async function keep() {
		const id = asking;
		asking = null;
		await settle();
		listEl?.querySelector<HTMLElement>(`[data-chat="${id}"] .del`)?.focus();
	}

	// moves from the row holding the focus (its row button, its delete button or its confirm) to the next or previous
	// row; an open confirm is left unanswered, as Keep. Esc with ticks clears them (and nothing else).
	function key(e: KeyboardEvent) {
		if (e.key === 'Escape' && picked.size && !asking) {
			e.stopPropagation();
			clear();
			return;
		}
		const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
		if (!d || deleting) return;
		e.preventDefault();
		const items = [...(e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('li[role=treeitem]')];
		const i = items.indexOf((document.activeElement as HTMLElement | null)?.closest<HTMLElement>('li[role=treeitem]') as HTMLElement);
		const to = items[Math.max(0, Math.min(items.length - 1, i + d))];
		if (to !== items[i]) asking = null;
		to?.querySelector<HTMLElement>('button.row, [data-keep]')?.focus();
	}
</script>

{#snippet box(on: boolean)}
	<span class="box" class:on aria-hidden="true">{#if on}<DitherFill ramp="flat" from={0.7} to={0.7} cell={2} fill={1} colors={[ink.accent]} />{/if}</span>
{/snippet}

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="chats" class:picking={picked.size > 0} onkeydown={key}>
	{#if ondelete && picked.size}
		<div class="bar" role="group" aria-label="Ticked chats">
			{#if confirming}
				<span class="q" id="bulk-ask">
					Delete {plan.chats} {plan.chats === 1 ? 'chat' : 'chats'}?{#if plan.branches}
						{' '}That includes {plan.branches} {plan.branches === 1 ? 'branch' : 'branches'} under the ones you ticked.{/if}
				</span>
				<span class="acts">
					<Button variant="secondary" busy={deleting} disabled={deleting} aria-describedby="bulk-ask" onclick={() => void removeMany()}>{deleting ? 'Deleting…' : 'Delete'}</Button>
					<Button variant="quiet" disabled={deleting} onclick={() => (confirming = false)}>Keep</Button>
				</span>
			{:else}
				<button type="button" role="checkbox" class="tick all" aria-checked={all} aria-label="Tick every chat" title={all ? 'Untick all' : 'Tick all'} onclick={() => (all ? clear() : (ticks = selectAll(tree)))}>
					{@render box(all)}
				</button>
				<span class="count">{plan.chats} ticked</span>
				<span class="acts">
					<Button variant="secondary" onclick={() => (confirming = true)}>
						{#snippet icon()}<Trash2 />{/snippet}Delete {plan.chats}
					</Button>
					<Button variant="quiet" onclick={clear}>Clear</Button>
				</span>
			{/if}
		</div>
	{/if}
	<ul class="list" role="tree" aria-label="Chats" aria-multiselectable={ondelete ? true : undefined} bind:this={listEl}>
		{#each rows as { chat, depth }, i (chat.id)}
			{@const state = isTicked(tree, picked, chat.id)}
			<li role="treeitem" aria-selected={chat.id === active} aria-level={depth + 1} style:--depth={depth} data-chat={chat.id}>
				{#if asking === chat.id}
					{@const n = branchesUnder(i)}
					<!-- svelte-ignore a11y_no_static_element_interactions, a11y_no_noninteractive_element_interactions -->
					<div
						class="confirm"
						role="group"
						aria-label={`Delete ${chat.title}`}
						aria-describedby={`ask-${chat.id}`}
						onkeydown={(e) => {
							if (e.key !== 'Escape') return;
							e.stopPropagation();
							void keep();
						}}
					>
						<span class="q" id={`ask-${chat.id}`}>Delete this chat{n ? ` and its ${n} ${n === 1 ? 'branch' : 'branches'}` : ''}?</span>
						<span class="acts">
							<Button variant="secondary" busy={deleting} disabled={deleting} onclick={() => void remove(chat.id)}>{deleting ? 'Deleting…' : 'Delete'}</Button>
							<Button variant="quiet" data-keep disabled={deleting} onclick={() => void keep()}>Keep</Button>
						</span>
					</div>
				{:else}
					{#if ondelete}
						<button
							type="button"
							role="checkbox"
							class="tick"
							aria-checked={state !== 'no'}
							aria-disabled={state === 'covered' || undefined}
							aria-label={`Tick ${chat.title}`}
							title={state === 'covered' ? 'Goes with the chat it branched from' : 'Tick to delete several (shift-click for a range)'}
							disabled={deleting}
							onclick={(e) => state !== 'covered' && toggle(chat.id, e.shiftKey)}>{@render box(state !== 'no')}</button
						>
					{/if}
					<button
						type="button"
						class="row dx-dith"
						class:on={chat.id === active}
						onclick={(e) => (ondelete && e.shiftKey && picked.size ? toggle(chat.id, true) : onpick(chat.id))}
					>
						<span class="role">{ROLE_LABEL[chat.role]}</span>
						<span class="title">{chat.title}</span>
						<span class="end">
							{#if chat.status === 'working'}<Orbit size={14} label="Working" />
							{:else if chat.status === 'asking'}<span class="ask">your turn</span>
							{:else if chat.status === 'error'}<span class="when">stopped</span>
							{:else}<span class="when">{ago(chat.updatedAt)}</span>{/if}
							{#if open.includes(chat.id)}<span class="tabbed" title="Open in a tab" aria-label="open in a tab"></span>{/if}
						</span>
					</button>
					{#if ondelete}
						<button type="button" class="del dx-icon" aria-label={`Delete ${chat.title}`} title="Delete this chat" disabled={deleting} onclick={() => void ask(chat.id)}><Trash2 aria-hidden="true" /></button>
					{/if}
				{/if}
			</li>
		{:else}
			<li class="none dx-hint">No chats yet. Start one, or press Learn on a unit.</li>
		{/each}
	</ul>
</div>

<style>
	/* the bar over the list while chats are ticked: tick all, how many, Delete N; it asks in place */
	.bar {
		position: sticky;
		inset-block-start: 0;
		z-index: 1;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px 10px;
		min-block-size: 40px;
		padding: 4px 6px 4px 8px;
		border-block-end: 1px solid var(--dx-line);
		background: var(--dx-pane-solid);
		font-size: 13px;
	}
	.count {
		font-family: var(--dx-mono);
		font-size: 12px;
		color: var(--dx-ink-2);
	}
	.bar .q {
		flex: 1 1 18ch;
		min-inline-size: 0;
	}
	/* a row's tick box: shows on the row's hover or focus, and on every row once one is ticked (always on touch) */
	.tick {
		flex: none;
		display: grid;
		place-items: center;
		inline-size: 26px;
		block-size: 34px;
		padding: 0;
		border: 0;
		background: none;
		cursor: pointer;
		opacity: 0;
	}
	li:hover .tick,
	li:focus-within .tick,
	.picking .tick,
	.tick.all {
		opacity: 1;
	}
	.tick[aria-disabled='true'] {
		cursor: not-allowed;
		opacity: 0.5;
	}
	.tick:focus-visible {
		outline: none;
	}
	.tick:focus-visible .box {
		outline: 1px solid var(--dx-accent-ink);
		outline-offset: 1px;
	}
	.box {
		position: relative;
		inline-size: 14px;
		block-size: 14px;
		border: 1px solid var(--dx-line-3);
		border-radius: var(--dx-r-sm);
		background: var(--dx-sunk);
		overflow: hidden;
	}
	.box.on {
		border-color: var(--dx-accent);
	}
	.list {
		list-style: none;
		margin: 0;
		padding: 4px;
		display: grid;
		/* one column no wider than the panel, so long titles ellipsize and the delete buttons stay in view */
		grid-template-columns: minmax(0, 1fr);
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
	/* the delete button (a dx-icon, dither on hover): shows on the row's hover or focus (always on touch) */
	.del {
		opacity: 0;
	}
	li:hover .del,
	li:focus-within .del {
		opacity: 1;
	}
	.del:hover,
	.del:focus-visible {
		color: var(--dx-a2);
	}
	.del :global(svg) {
		inline-size: 14px;
		block-size: 14px;
	}
	.confirm {
		flex: 1;
		min-inline-size: 0;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px 8px;
		min-block-size: 34px;
		padding: 4px 4px 4px 8px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		font-size: 13px;
		color: var(--dx-ink);
	}
	/* the question wraps rather than hiding the branch count */
	.q {
		flex: 1 1 12ch;
		min-inline-size: 0;
		overflow-wrap: anywhere;
	}
	.acts {
		display: flex;
		gap: 4px;
		margin-inline-start: auto;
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
		.tick {
			inline-size: 40px;
			block-size: 44px;
		}
		.del,
		.tick {
			opacity: 1;
		}
	}
</style>
