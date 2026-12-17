<script lang="ts">
	import Plus from '@lucide/svelte/icons/plus';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Button from '#lib/dx/Button.svelte';
	import Loader from '#lib/dx/Loader.svelte';
	import Markdown from '#lib/components/Markdown.svelte';
	import CardEditor from '#lib/components/CardEditor.svelte';
	import { api } from '#lib/api/client.ts';
	import { message, type CourseStore } from '#lib/api/events.svelte.ts';
	import type { Card, Unit } from '#lib/api/bindings.ts';
	import { clozeHide } from '#lib/model.ts';
	import { ui } from '#lib/ui.svelte.ts';
	import { cardState, oneLine } from './unit.ts';
	import { comfort } from '#lib/comfort/comfort.svelte.ts';

	/**
	 * A unit's cards, folded under one line (Cards · N) until opened: `open` is the page's, so its Cards pill opens them
	 * too. Open, one row each with where it stands (ready to review, new, back in 2 days, keeps slipping); a row opens
	 * to the whole front and its tools: edit, pause or resume, delete. Add a card opens the editor at the top; `adding`
	 * lets the page's More menu open it too.
	 */
	let {
		store,
		unit,
		adding = $bindable(false),
		open = $bindable(false)
	}: { store: CourseStore; unit: Unit; adding?: boolean; open?: boolean } = $props();
	const uid = $props.id();

	const cards = $derived(store.cardsOf(unit.id));
	let opened = $state<string | null>(null);
	let editing = $state<string | null>(null);
	let confirmDelete = $state<string | null>(null);
	// the states are read against a clock that moves, so "ready to review" turns up without a reload
	let now = $state(Date.now());
	$effect(() => {
		const t = setInterval(() => (now = Date.now()), 60_000);
		return () => clearInterval(t);
	});

	let addBox = $state<HTMLElement>();
	$effect(() => {
		if (adding) addBox?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
	});

	function toggle(id: string) {
		opened = opened === id ? null : id;
		editing = null;
		confirmDelete = null;
	}
	async function suspend(c: Card) {
		const before = c.suspended;
		c.suspended = !before;
		try {
			await api.patchCard(c.id, { suspended: !before });
		} catch (err) {
			c.suspended = before;
			ui.say(`Couldn’t change it: ${message(err)}`);
		}
	}
	async function remove(c: Card) {
		const list = cards.value;
		if (!list) return;
		const i = list.findIndex((x) => x.id === c.id);
		list.splice(i, 1);
		confirmDelete = null;
		opened = null;
		try {
			await api.deleteCard(c.id);
		} catch (err) {
			list.splice(i, 0, c);
			ui.say(`Couldn’t delete it: ${message(err)}`);
		}
	}
	const front = (c: Card) => (c.kind === 'cloze' ? clozeHide(c.front) : c.front);
</script>

{#snippet list()}
	{#if cards.error && !cards.value}
		<div class="dx-error" role="alert"><span>Couldn’t load the cards: {cards.error}</span><button type="button" class="dx-link" onclick={() => cards.load()}>Try again</button></div>
	{:else if !cards.value}
		<Loader kind="breathe" size={14} label="Loading cards" />
	{:else if !cards.value.length}
		<p class="none dx-hint">No cards yet. The tutor writes them as you learn, or add your own.</p>
	{:else}
		<ul class="cards dx-pane" id={`${uid}-list`}>
			{#each cards.value as c (c.id)}
				{@const state = cardState(c, now, comfort.calm)}
				<li class:off={c.suspended} class:open={opened === c.id}>
					{#if editing === c.id}
						<div class="editing"><CardEditor {store} card={c} onsaved={() => (editing = null)} oncancel={() => (editing = null)} /></div>
					{:else}
						<button type="button" class="row dx-dith" aria-expanded={opened === c.id} aria-controls={`${uid}-${c.id}`} onclick={() => toggle(c.id)}>
							<ChevronRight class="chev" aria-hidden="true" />
							<span class="front"><Markdown text={oneLine(front(c))} inline /></span>
							<span class="state" class:due={state === 'ready to review'} class:slip={c.leech && !c.suspended}>{state}</span>
						</button>
						{#if opened === c.id}
							<div class="more" id={`${uid}-${c.id}`}>
								<div class="whole"><Markdown text={front(c)} /></div>
								<div class="tools">
									<span class="dx-chip">{c.kind}</span>
									{#if c.sourceLocator}<span class="dx-label from">{c.sourceLocator}</span>{/if}
									<span class="grow"></span>
									<button type="button" class="dx-link" onclick={() => (editing = c.id)}>Edit</button>
									<button type="button" class="dx-link" onclick={() => suspend(c)}>{c.suspended ? 'Resume' : 'Pause'}</button>
									{#if confirmDelete === c.id}
										<button type="button" class="dx-link warn" onclick={() => remove(c)}>Delete it</button>
									{:else}
										<button type="button" class="dx-link" onclick={() => (confirmDelete = c.id)}>Delete</button>
									{/if}
								</div>
							</div>
						{/if}
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
{/snippet}

<section class="block" aria-labelledby={`${uid}-h`}>
	<div class="head">
		<h2 id={`${uid}-h`} class="dx-label">
			<button type="button" class="fold" aria-expanded={open} aria-controls={`${uid}-list`} onclick={() => (open = !open)}
				><ChevronRight class={open ? 'down' : ''} aria-hidden="true" />Cards{cards.value ? ` · ${cards.value.length}` : ''}</button
			>
		</h2>
		{#if !adding}<Button variant="quiet" onclick={() => (adding = true)}>{#snippet icon()}<Plus />{/snippet}Add a card</Button>{/if}
	</div>
	{#if adding}
		<div class="editor dx-pane" bind:this={addBox}>
			<CardEditor {store} unitId={unit.id} sourceLocator={unit.sourceRefs[0]?.locator ?? ''} onsaved={() => (adding = false)} oncancel={() => (adding = false)} />
		</div>
	{/if}
	{#if open}{@render list()}{/if}
</section>

<style>
	.block {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 10px;
	}
	.head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		min-block-size: var(--dx-tap);
		margin-block: -6px -4px;
	}
	.head h2 {
		margin: 0;
	}
	.fold {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 4px 0;
		border: 0;
		background: none;
		color: inherit;
		font: inherit;
		cursor: pointer;
	}
	.fold:hover {
		color: var(--dx-ink);
	}
	.fold :global(svg) {
		inline-size: 14px;
		block-size: 14px;
		transition: transform 0.15s;
	}
	.fold :global(svg.down) {
		transform: rotate(90deg);
	}
	.editor {
		padding: 14px;
	}
	.none {
		margin: 0;
		padding: 14px 16px;
		border: 1px dashed var(--dx-line-2);
	}
	.cards {
		list-style: none;
		margin: 0;
		padding: 0;
		background-color: var(--dx-pane-solid);
	}
	.cards li + li {
		border-block-start: 1px solid var(--dx-line);
	}
	.row {
		inline-size: 100%;
		display: flex;
		align-items: center;
		gap: 12px;
		min-block-size: 46px;
		padding: 8px 16px 8px 10px;
		border: 0;
		background: none;
		font-size: 14px;
		text-align: start;
		cursor: pointer;
	}
	.row > :global(.chev) {
		flex: none;
		inline-size: 13px;
		block-size: 13px;
		color: var(--dx-ink-3);
		transition: transform 0.15s var(--dx-ease);
	}
	.open .row > :global(.chev) {
		transform: rotate(90deg);
	}
	.front {
		flex: 1;
		min-inline-size: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.state {
		flex: none;
		font-size: 12.5px;
		color: var(--dx-ink-3);
	}
	.state.due {
		color: var(--dx-a2);
	}
	.state.slip {
		color: var(--dx-a3);
	}
	.off .front,
	.off .whole {
		opacity: 0.55;
	}
	.more {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 10px;
		padding: 2px 16px 14px 35px;
	}
	.whole {
		min-inline-size: 0;
		font-size: 14.5px;
		line-height: 1.55;
		overflow-wrap: anywhere;
	}
	/* long code scrolls inside its block, never past the list */
	.whole :global(pre) {
		max-inline-size: 100%;
		overflow-x: auto;
	}
	.tools {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 8px 14px;
	}
	.from {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		max-inline-size: 40ch;
	}
	.grow {
		flex: 1;
	}
	.warn {
		color: var(--dx-a2);
	}
	.editing {
		padding: 14px 16px;
	}
	@media (max-width: 760px) {
		.more {
			padding-inline-start: 16px;
		}
	}
</style>
