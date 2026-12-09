<script lang="ts">
	import Plus from '@lucide/svelte/icons/plus';
	import X from '@lucide/svelte/icons/x';
	import GitBranch from '@lucide/svelte/icons/git-branch';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import PanelRightClose from '@lucide/svelte/icons/panel-right-close';
	import { untrack } from 'svelte';
	import { page } from '$app/state';
	import Button from '#lib/dx/Button.svelte';
	import Braille from '#lib/dx/Braille.svelte';
	import { dissolve } from '#lib/dx/dither.ts';
	import ChatList from '#lib/components/dock/ChatList.svelte';
	import ChatView from '#lib/components/dock/ChatView.svelte';
	import { live } from '#lib/api/events.svelte.ts';
	import type { Chat } from '#lib/api/bindings.ts';
	import { ROLE_ABOUT, ROLE_LABEL } from '#lib/model.ts';
	import { ui, type TutorPane } from '#lib/ui.svelte.ts';

	/**
	 * The Tutor section: one chat fills the page under the top bar, its tabs on top, a centred reading column and the
	 * input at the foot. "New chat from this" on a selection opens a second chat beside it: two equal halves, each with
	 * its own tabs and input, until the split is closed. Every chat of the course (tutor, guide, builder, branches)
	 * opens here; the chat tree is one click away.
	 */
	const store = $derived(live.course(page.params.id ?? ''));
	const chats = $derived(store.chats);
	const byId = $derived(new Map(chats.map((c) => [c.id, c])));
	// nothing chosen yet: the chat that needs you (working or asking), else the newest
	const fallback = $derived(
		[...chats].sort((a, b) => Number(b.status === 'working' || b.status === 'asking') - Number(a.status === 'working' || a.status === 'asking') || b.updatedAt - a.updatedAt)[0]
	);

	type View = { index: number; tabs: Chat[]; shown: Chat | undefined };
	// tabs of chats that are gone (deleted, or not loaded yet) stay stored but don't show; a half with none left hides
	const views = $derived.by((): View[] => {
		const panes: TutorPane[] = ui.tutor[store.id] ?? [{ tabs: [], active: null }];
		const out: View[] = [];
		panes.forEach((p, index) => {
			const tabs = p.tabs.map((t) => byId.get(t)).filter((c) => c !== undefined);
			const shown = (p.active ? byId.get(p.active) : undefined) ?? tabs.at(-1) ?? (index === 0 ? fallback : undefined);
			if (shown && !tabs.includes(shown)) tabs.push(shown);
			if (index === 0 || shown) out.push({ index, tabs, shown });
		});
		return out;
	});
	const split = $derived(views.length > 1);

	// the first time here (nothing chosen yet), the fallback becomes a real tab, so it stays when another opens
	$effect(() => {
		const id = store.id;
		const first = ui.tutor[id]?.[0];
		if (fallback && !first?.active) untrack(() => ui.showChat(id, fallback.id, 0));
	});
	// a chat link (`?chat=`) opens it here
	$effect(() => {
		const q = page.url.searchParams.get('chat');
		const id = store.id;
		if (q) untrack(() => ui.showChat(id, q));
	});

	let listFor = $state<number | null>(null);
	let listEl = $state<HTMLElement>();
	$effect(() => {
		if (listFor === null) return;
		listEl?.querySelector<HTMLElement>('[role=treeitem] button')?.focus();
		const away = (e: PointerEvent) => {
			const t = e.target as HTMLElement;
			if (!t.closest('.pick')) listFor = null;
		};
		addEventListener('pointerdown', away);
		return () => removeEventListener('pointerdown', away);
	});

	function newChat(pane: number) {
		ui.tutorFocus[store.id] = pane;
		ui.newChat = { courseId: store.id, unitIds: [...ui.selected], role: ui.selected.length === 1 ? 'tutor' : 'guide' };
	}
</script>

{#snippet tabRow(v: View)}
	<div class="tabs">
		<div class="strip" role="tablist" aria-label={split ? (v.index === 0 ? 'Left chats' : 'Right chats') : 'Chats'}>
			{#each v.tabs as c (c.id)}
				{@const on = c.id === v.shown?.id}
				<div class="tab" class:on {@attach (el) => void (on && el.scrollIntoView({ block: 'nearest', inline: 'nearest' }))}>
					<button type="button" role="tab" aria-selected={on} title={`${ROLE_LABEL[c.role]}: ${c.title}`} onclick={() => ui.showChat(store.id, c.id, v.index)}>
						{#if c.parentId}<GitBranch size={13} aria-hidden="true" />{/if}
						<span class="name">{c.title}</span>
						{#if c.status === 'working'}<Braille label="Working" />{:else if c.status === 'asking'}<span class="dot" title="Your turn" aria-label="Your turn"></span>{/if}
					</button>
					{#if v.tabs.length > 1 || split}
						<button type="button" class="x" aria-label={`Close ${c.title}`} title="Close tab" onclick={() => ui.closeTab(store.id, v.index, c.id)}><X /></button>
					{/if}
				</div>
			{/each}
		</div>
		<button type="button" class="dx-icon add" aria-label="New chat" title="New chat" onclick={() => newChat(v.index)}><Plus /></button>
		<span class="grow"></span>
		<div class="pick">
			<button type="button" class="list-btn" aria-haspopup="true" aria-expanded={listFor === v.index} onclick={() => (listFor = listFor === v.index ? null : v.index)}>
				All chats <span class="count num">{chats.length}</span>
				<ChevronDown size={14} aria-hidden="true" />
			</button>
			{#if listFor === v.index}
				<!-- svelte-ignore a11y_no_static_element_interactions -->
				<div class="list dx-pane dx-raised" bind:this={listEl} transition:dissolve={{ duration: 120 }} onkeydown={(e) => e.key === 'Escape' && (listFor = null)}>
					<ChatList
						{chats}
						active={v.shown?.id ?? null}
						onpick={(id) => {
							ui.showChat(store.id, id, v.index);
							listFor = null;
						}}
					/>
				</div>
			{/if}
		</div>
		{#if split && v.index === views.at(-1)?.index}
			<button type="button" class="list-btn unsplit" title="Close split: back to one chat, its tabs kept" onclick={() => ui.closeSplit(store.id, v.index)}><PanelRightClose size={15} aria-hidden="true" /><span>Close split</span></button>
		{/if}
	</div>
{/snippet}

<div class="tutor" class:split>
	{#each views as v (v.index)}
		<section class="half dx-pane" aria-label={split ? (v.index === 0 ? 'Left chat' : 'Right chat') : 'Tutor'}>
			{@render tabRow(v)}
			{#if v.shown}
				{#key v.shown.id}<ChatView {store} chat={v.shown} pane={v.index} focused={!split || v.index === (ui.tutorFocus[store.id] ?? 0)} />{/key}
			{:else}
				<div class="empty">
					<h2 class="dx-title">Learn with the tutor</h2>
					<p class="dx-soft">Agents teach, build the map and answer questions here. Select any part of an answer to start a new chat from it beside this one.</p>
					<ul class="dx-hint">
						<li><strong>Tutor</strong>: {ROLE_ABOUT.tutor}</li>
						<li><strong>Guide</strong>: {ROLE_ABOUT.guide}</li>
						<li><strong>Builder</strong>: {ROLE_ABOUT.builder}</li>
					</ul>
					<Button variant="primary" onclick={() => newChat(v.index)}>Start a chat</Button>
				</div>
			{/if}
		</section>
	{/each}
</div>

<style>
	.tutor {
		position: absolute;
		inset: 0;
		display: flex;
		gap: var(--dx-gap);
	}
	.half {
		flex: 1 1 0;
		min-inline-size: 0;
		min-block-size: 0;
		display: grid;
		grid-template-rows: auto minmax(0, 1fr);
	}
	.tabs {
		display: flex;
		align-items: center;
		gap: 4px;
		padding: 6px 8px;
		border-block-end: 1px solid var(--dx-line);
		min-inline-size: 0;
	}
	.strip {
		display: flex;
		gap: 4px;
		min-inline-size: 0;
		overflow-x: auto;
		scrollbar-width: none;
	}
	.tab {
		flex: none;
		display: inline-flex;
		align-items: center;
		max-inline-size: 240px;
		border: 1px solid transparent;
		border-radius: 999px;
		color: var(--dx-ink-3);
	}
	.tab:hover {
		color: var(--dx-ink);
		background: var(--dx-line);
	}
	.tab.on {
		background: var(--dx-sunk);
		border-color: var(--dx-line-2);
		color: var(--dx-ink);
	}
	.tab > button:first-child {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		min-inline-size: 0;
		min-block-size: 32px;
		padding: 0 6px 0 12px;
		background: none;
		border: 0;
		font: inherit;
		font-size: 13px;
		color: inherit;
		cursor: pointer;
	}
	.tab.on > button:first-child {
		font-weight: 500;
	}
	.tab:not(:has(.x)) > button:first-child {
		padding-inline-end: 12px;
	}
	.tab :global(svg) {
		flex: none;
	}
	.name {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.dot {
		flex: none;
		inline-size: 7px;
		block-size: 7px;
		border-radius: 999px;
		background: var(--dx-accent);
	}
	.x {
		display: inline-grid;
		place-items: center;
		flex: none;
		inline-size: 20px;
		block-size: 20px;
		margin-inline-end: 6px;
		padding: 0;
		border: 0;
		border-radius: 999px;
		background: var(--dx-line);
		color: var(--dx-ink-2);
		cursor: pointer;
	}
	.x:hover {
		color: var(--dx-ink);
		background: var(--dx-line-2);
	}
	.x :global(svg) {
		inline-size: 12px;
		block-size: 12px;
	}
	.add {
		flex: none;
	}
	.grow {
		flex: 1;
	}
	.pick {
		position: relative;
		flex: none;
	}
	.list-btn {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-block-size: 32px;
		padding: 0 10px 0 12px;
		background: none;
		border: 1px solid transparent;
		border-radius: 999px;
		font: inherit;
		font-size: 13px;
		color: var(--dx-ink-2);
		cursor: pointer;
		white-space: nowrap;
	}
	.list-btn:hover,
	.list-btn[aria-expanded='true'] {
		color: var(--dx-ink);
		background: var(--dx-line);
	}
	.count {
		color: var(--dx-ink-3);
	}
	.list {
		position: absolute;
		z-index: 30;
		inset-block-start: calc(100% + 6px);
		inset-inline-end: 0;
		inline-size: min(380px, 86vw);
		max-block-size: min(420px, 60dvh);
		overflow: auto;
		border-radius: 8px;
	}
	.empty {
		align-self: center;
		justify-self: center;
		max-inline-size: 560px;
		display: grid;
		gap: 14px;
		justify-items: start;
		padding: 24px;
	}
	.empty h2 {
		margin: 0;
		font-size: 22px;
	}
	.empty p {
		margin: 0;
	}
	.empty ul {
		margin: 0;
		padding-inline-start: 1.1em;
		display: grid;
		gap: 4px;
	}
	.empty strong {
		color: var(--dx-ink-2);
		font-weight: 600;
	}
	@media (pointer: coarse) {
		.tab > button:first-child,
		.list-btn {
			min-block-size: 40px;
		}
	}
	@media (max-width: 760px) {
		/* two chats stack: each half keeps its tabs and input */
		.tutor.split {
			flex-direction: column;
		}
		.half {
			border-inline: 0;
		}
		.list-btn {
			padding-inline: 8px;
		}
		.unsplit span {
			display: none;
		}
	}
</style>
