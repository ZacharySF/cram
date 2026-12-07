<script lang="ts">
	import Plus from '@lucide/svelte/icons/plus';
	import PanelRightClose from '@lucide/svelte/icons/panel-right-close';
	import X from '@lucide/svelte/icons/x';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import { page } from '$app/state';
	import Button from '#lib/dx/Button.svelte';
	import ChatList from './ChatList.svelte';
	import ChatView from './ChatView.svelte';
	import type { CourseStore } from '#lib/api/events.svelte.ts';
	import { ROLE_ABOUT } from '#lib/model.ts';
	import { ui } from '#lib/ui.svelte.ts';

	/**
	 * The agent dock: the course's chats as a small tree over the open chat. A column on wide screens (drag its edge,
	 * or arrow keys on the edge, to resize; collapse from its header); a full-screen layer on phones.
	 */
	let { store }: { store: CourseStore } = $props();

	const chats = $derived(store.chats);
	const fallback = $derived(
		[...chats].sort((a, b) => Number(b.status === 'working' || b.status === 'asking') - Number(a.status === 'working' || a.status === 'asking') || b.updatedAt - a.updatedAt)[0]
	);
	const activeId = $derived(ui.chatFor[store.id] ?? fallback?.id ?? null);
	const active = $derived(chats.find((c) => c.id === activeId));
	let listOpen = $state(true);

	// a chat link (`?chat=`) opens it here
	$effect(() => {
		const q = page.url.searchParams.get('chat');
		if (q) ui.openChat(store.id, q);
	});

	let dragging = false;
	function grab(e: PointerEvent) {
		dragging = true;
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
	}
	function move(e: PointerEvent) {
		if (!dragging) return;
		ui.dockWidth = Math.min(Math.min(760, innerWidth * 0.6), Math.max(300, innerWidth - e.clientX - 6));
	}
	function drop() {
		if (!dragging) return;
		dragging = false;
		ui.saveDock();
	}
	function resizeKey(e: KeyboardEvent) {
		const d = e.key === 'ArrowLeft' ? 24 : e.key === 'ArrowRight' ? -24 : 0;
		if (!d) return;
		e.preventDefault();
		ui.dockWidth = Math.min(760, Math.max(300, ui.dockWidth + d));
		ui.saveDock();
	}
</script>

<aside class="dock dx-pane" class:open={ui.dockOpen} class:layer={ui.dockLayer} aria-label="Agents">
	<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
	<div
		class="edge"
		role="separator"
		aria-orientation="vertical"
		aria-label="Resize the dock"
		aria-valuenow={ui.dockWidth}
		aria-valuemin={300}
		aria-valuemax={760}
		tabindex="0"
		onpointerdown={grab}
		onpointermove={move}
		onpointerup={drop}
		onpointercancel={drop}
		onkeydown={resizeKey}
	></div>
	<header class="bar">
		<button type="button" class="list-toggle" aria-expanded={listOpen} onclick={() => (listOpen = !listOpen)}>
			<span class="dx-label">Chats</span>
			<span class="count dx-label num">{chats.length}</span>
			<ChevronDown size={14} aria-hidden="true" style={listOpen ? '' : 'rotate: -90deg'} />
		</button>
		<span class="grow"></span>
		<Button variant="quiet" onclick={() => (ui.newChat = { courseId: store.id, unitIds: [...ui.selected], role: ui.selected.length === 1 ? 'tutor' : 'guide' })} title="New chat">
			{#snippet icon()}<Plus />{/snippet}
			New chat
		</Button>
		<button
			type="button"
			class="dx-icon collapse"
			aria-label="Hide the dock"
			title="Hide the dock"
			onclick={() => {
				ui.dockOpen = false;
				ui.saveDock();
			}}><PanelRightClose /></button
		>
		<button type="button" class="dx-icon close" aria-label="Close chats" onclick={() => (ui.dockLayer = false)}><X /></button>
	</header>
	{#if listOpen}
		<div class="tree">
			<ChatList {chats} active={activeId} onpick={(id) => ui.openChat(store.id, id)} />
		</div>
	{/if}
	<div class="view">
		{#if active}
			{#key active.id}<ChatView {store} chat={active} />{/key}
		{:else}
			<div class="empty">
				<p class="dx-soft">Agents teach, build the map and answer questions here. Everything they do shows up as a quiet line.</p>
				<ul class="dx-hint">
					<li><strong>Tutor</strong>: {ROLE_ABOUT.tutor}</li>
					<li><strong>Guide</strong>: {ROLE_ABOUT.guide}</li>
					<li><strong>Builder</strong>: {ROLE_ABOUT.builder}</li>
				</ul>
				<Button variant="secondary" onclick={() => (ui.newChat = { courseId: store.id, unitIds: [...ui.selected], role: 'guide' })}>Start a chat</Button>
			</div>
		{/if}
	</div>
</aside>

<style>
	.dock {
		grid-area: dock;
		position: relative;
		display: none;
		grid-template-rows: auto auto minmax(0, 1fr);
		min-block-size: 0;
		min-inline-size: 0;
	}
	.dock.open {
		display: grid;
	}
	.edge {
		position: absolute;
		inset-block: 0;
		inset-inline-start: -5px;
		inline-size: 8px;
		cursor: col-resize;
		z-index: 2;
		touch-action: none;
	}
	.edge:hover,
	.edge:focus-visible {
		background: linear-gradient(to right, transparent 3px, var(--dx-accent) 3px, var(--dx-accent) 4px, transparent 4px);
		outline: none;
	}
	.bar {
		display: flex;
		align-items: center;
		gap: 4px;
		padding: 4px 4px 4px 6px;
		border-block-end: 1px solid var(--dx-line);
	}
	.list-toggle {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		min-block-size: var(--dx-tap);
		padding: 0 8px;
		background: none;
		border: 0;
		color: var(--dx-ink-3);
		cursor: pointer;
	}
	.list-toggle :global(svg) {
		transition: rotate 160ms var(--dx-ease);
	}
	.count {
		color: var(--dx-ink-2);
	}
	.grow {
		flex: 1;
	}
	.close {
		display: none;
	}
	.tree {
		max-block-size: 30%;
		max-block-size: 30cqb;
		overflow: auto;
		border-block-end: 1px solid var(--dx-line);
		max-block-size: 200px;
	}
	.view {
		min-block-size: 0;
		display: grid;
	}
	.empty {
		align-self: center;
		display: grid;
		gap: 14px;
		justify-items: start;
		padding: 24px;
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
	@media (max-width: 760px) {
		.dock,
		.dock.open {
			display: none;
		}
		.dock.layer {
			display: grid;
			position: fixed;
			inset: 0;
			z-index: 40;
			border: 0;
			background: var(--dx-pane-solid);
			padding-block-end: env(safe-area-inset-bottom);
		}
		.edge,
		.collapse {
			display: none;
		}
		.close {
			display: inline-grid;
		}
	}
</style>
