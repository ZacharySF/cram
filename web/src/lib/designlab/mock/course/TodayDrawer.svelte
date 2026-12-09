<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Plus from '@lucide/svelte/icons/plus';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import GraduationCap from '@lucide/svelte/icons/graduation-cap';
	import Button from '#lib/dx/Button.svelte';
	import Meter from '#lib/dx/Meter.svelte';
	import Markdown from '#lib/components/Markdown.svelte';
	import { pct } from '#lib/format.ts';
	import TodayCardEditor from './TodayCardEditor.svelte';
	import { UNIT, UNIT_CARDS } from './data.ts';

	/**
	 * `#lib/components/map/UnitDrawer.svelte`, static, for Chain rule. `editing` opens the first card in the
	 * CardEditor and scrolls the drawer down to it, as after clicking that card's Edit.
	 */
	let { editing = false }: { editing?: boolean } = $props();

	let scroller = $state<HTMLElement>();
	let cardsAt = $state<HTMLElement>();
	$effect(() => {
		if (editing && scroller && cardsAt) scroller.scrollTop = cardsAt.offsetTop - scroller.offsetTop - 16;
	});
</script>

<aside class="drawer dx-pane dx-raised" aria-label={`Unit: ${UNIT.title}`}>
	<header class="head">
		<div class="row">
			<span class="dx-chip status learning">{UNIT.status}</span>
			<span class="dx-label">{UNIT.module} · {UNIT.minutes} · {UNIT.weight} on the exam</span>
			<span class="grow"></span>
			<span class="dx-icon"><Pencil /></span>
			<span class="dx-icon"><X /></span>
		</div>
		<h2 class="dx-title">{UNIT.title}</h2>
	</header>

	<div class="scroll" bind:this={scroller}>
		<div class="summary"><Markdown text={UNIT.summary} /></div>
		<section>
			<h3 class="dx-label">By the end you can</h3>
			<ul class="objectives">
				{#each UNIT.objectives as o, i (i)}<li><Markdown text={o} inline /></li>{/each}
			</ul>
		</section>

		<section class="stats">
			<div class="stat">
				<span class="dx-label">Mastery</span>
				<Meter value={UNIT.mastery} label={`Mastery ${pct(UNIT.mastery)}`} />
				<span class="dx-soft small">{pct(UNIT.mastery)} · no checkpoint yet</span>
			</div>
			<div class="stat">
				<span class="dx-label">Recall now</span>
				<span>{UNIT.recallWords} ({pct(UNIT.recall)})</span>
			</div>
			<div class="stat">
				<span class="dx-label">On exam day, without review</span>
				<span>{UNIT.atExamWords} ({pct(UNIT.atExam)})</span>
			</div>
		</section>

		<section class="actions">
			<Button variant="secondary">{#snippet icon()}<GraduationCap />{/snippet}Learn with tutor</Button>
			<Button variant="secondary">Checkpoint quiz</Button>
			<Button variant="quiet">Pretest</Button>
			<Button variant="quiet">I already know this</Button>
			<Button variant="quiet">Review this branch</Button>
			<Button variant="quiet">Practice</Button>
		</section>

		<section>
			<h3 class="dx-label">Needs first</h3>
			<ul class="links">
				{#each UNIT.needs as n (n)}
					<li><span class="dx-link">{n}</span><span class="dx-icon small"><X /></span></li>
				{/each}
			</ul>
			<select class="dx-select" aria-label="Add a prerequisite" tabindex="-1"><option>Add a prerequisite…</option></select>
			<p class="dx-hint">Unlocks {UNIT.unlocks.join(', ')}.</p>
		</section>

		<section>
			<h3 class="dx-label">Where it’s taught</h3>
			<ul class="links">
				{#each UNIT.refs as r (r.source)}
					<li><a href="#sources">{r.source} <ExternalLink size={11} aria-hidden="true" /></a><span class="dx-soft small">{r.where}</span></li>
				{/each}
			</ul>
		</section>

		<section bind:this={cardsAt}>
			<div class="row">
				<h3 class="dx-label">Cards · {UNIT_CARDS.length}</h3>
				<span class="grow"></span>
				<Button variant="quiet">{#snippet icon()}<Plus />{/snippet}Add a card</Button>
			</div>
			<ul class="cards">
				{#each UNIT_CARDS as c, i (c.id)}
					<li>
						{#if editing && i === 0}
							<TodayCardEditor />
						{:else}
							<div class="front"><Markdown text={c.front} /></div>
							<div class="meta">
								<span class="dx-chip">{c.kind}</span>
								<span class="dx-label">{c.state}</span>
								<span class="grow"></span>
								<span class="dx-link">Edit</span>
								<span class="dx-link">Suspend</span>
								<span class="dx-link">Delete</span>
							</div>
						{/if}
					</li>
				{/each}
			</ul>
		</section>

		<section class="danger">
			<span class="dx-link">Delete this unit…</span>
		</section>
	</div>
</aside>

<style>
	.drawer {
		position: absolute;
		inset-block: 8px;
		inset-inline-end: 8px;
		inline-size: min(440px, calc(100% - 16px));
		display: grid;
		grid-template-rows: auto minmax(0, 1fr);
		z-index: 5;
	}
	.head {
		display: grid;
		gap: 8px;
		padding: 10px 10px 14px 18px;
		border-block-end: 1px solid var(--dx-line);
	}
	.row {
		display: flex;
		align-items: center;
		gap: 8px;
		flex-wrap: wrap;
	}
	.grow {
		flex: 1;
	}
	.head .dx-title {
		font-size: 24px;
		padding-inline-end: 12px;
	}
	.status.learning {
		color: var(--dx-a3);
		border-color: var(--dx-a3);
	}
	.scroll {
		overflow: hidden;
		padding: 16px 18px 24px;
		display: grid;
		gap: 22px;
		align-content: start;
	}
	section {
		display: grid;
		gap: 8px;
	}
	h3 {
		font-weight: 400;
	}
	.summary {
		font-size: 14.5px;
		color: var(--dx-ink-2);
	}
	.objectives {
		margin: 0;
		padding-inline-start: 1.1em;
		display: grid;
		gap: 4px;
		font-size: 14px;
	}
	.stats {
		grid-template-columns: 1fr 1fr;
		gap: 14px 18px;
		padding: 12px;
		border: 1px solid var(--dx-line);
		background: var(--dx-sunk);
	}
	.stat {
		display: grid;
		gap: 4px;
		font-size: 13.5px;
	}
	.stat:first-child {
		grid-column: 1 / -1;
	}
	.small {
		font-size: 12.5px;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.links {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 2px;
	}
	.links li {
		display: flex;
		align-items: center;
		gap: 10px;
		flex-wrap: wrap;
		min-block-size: 28px;
	}
	.links a {
		display: inline-flex;
		align-items: center;
		gap: 4px;
	}
	.dx-icon.small {
		inline-size: 24px;
		block-size: 24px;
		margin-inline-start: auto;
	}
	.cards {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 6px;
	}
	.cards li {
		display: grid;
		gap: 6px;
		padding: 10px 12px;
		border: 1px solid var(--dx-line);
		background: var(--dx-pane-solid);
	}
	.front {
		font-size: 14px;
	}
	.meta {
		display: flex;
		align-items: center;
		gap: 10px;
		flex-wrap: wrap;
	}
	.danger {
		padding-block-start: 10px;
		border-block-start: 1px solid var(--dx-line);
	}
</style>
