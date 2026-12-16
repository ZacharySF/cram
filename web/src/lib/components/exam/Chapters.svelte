<script lang="ts">
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import ArrowUpRight from '@lucide/svelte/icons/arrow-up-right';
	import Meter from '#lib/dx/Meter.svelte';
	import Markdown from '#lib/components/Markdown.svelte';
	import { unitHref } from '#lib/components/unit/unit.ts';
	import type { CourseStore } from '#lib/api/events.svelte.ts';
	import { chapters } from '#lib/exam.ts';
	import { pct } from '#lib/format.ts';
	import { BAND_LABEL, bandMask } from './band.ts';

	/**
	 * How proficient, chapter by chapter: a row per chapter (the units' module) with its exam-weighted standing; open
	 * one for its units, open a unit for its objectives. An objective shows its quiz answers when it has some and no
	 * state when nothing has asked it yet.
	 */
	let { store }: { store: CourseStore } = $props();
	const g = $derived(store.graph.value!);
	const ins = $derived(store.insights);
	$effect(() => {
		void store.id;
		void ins.load();
	});
	const list = $derived(chapters(g.units, g.readiness, ins.value?.weakObjectives ?? []));
	let open = $state<string | null>(null);
	let unit = $state<string | null>(null);
</script>

{#snippet swatch(band: 'strong' | 'shaky' | 'notStarted' | null)}
	<i class="swatch" class:none={band === null} class:hollow={band === 'notStarted'} style:mask={bandMask(band)}></i>
{/snippet}

{#if !list.length}
	<p class="dx-hint">No units on the exam yet.</p>
{:else}
	<ul class="chapters">
		{#each list as c (c.name)}
			{@const isOpen = open === c.name}
			<li>
				<button type="button" class="row dx-dith" aria-expanded={isOpen} onclick={() => (open = isOpen ? null : c.name)}>
					<span class="chev" class:open={isOpen}><ChevronRight aria-hidden="true" /></span>
					<span class="name">{c.name || 'Other units'}</span>
					<span class="dx-label n">{c.units.length} {c.units.length === 1 ? 'unit' : 'units'}</span>
					<Meter value={c.score} label={`${c.name || 'Other units'}: ${pct(c.score)}`} />
					<span class="word {c.band}">{BAND_LABEL[c.band]}</span>
				</button>
				{#if isOpen}
					<ul class="units">
						{#each c.units as u (u.unit.id)}
							{@const uOpen = unit === u.unit.id}
							<li>
								<div class="urow">
									<button type="button" class="ubtn dx-dith" aria-expanded={uOpen} onclick={() => (unit = uOpen ? null : u.unit.id)}>
										<span class="chev small" class:open={uOpen}><ChevronRight aria-hidden="true" /></span>
										{@render swatch(u.band)}
										<span class="t">{u.unit.title}</span>
										<span class="word {u.band}">{BAND_LABEL[u.band]}</span>
									</button>
									<a class="go dx-icon" href={unitHref(g.course.id, u.unit.id)} title={`Open ${u.unit.title}`} aria-label={`Open ${u.unit.title}`}><ArrowUpRight aria-hidden="true" /></a>
								</div>
								{#if uOpen}
									{#if u.objectives.length}
										<ul class="objs">
											{#each u.objectives as o, k (k)}
												<li title={o.band === null ? 'Not asked in a quiz yet' : `${o.attempts} quiz ${o.attempts === 1 ? 'answer' : 'answers'}, ${pct(o.score ?? 0)} right`}>
													{@render swatch(o.band)}
													<span class="t"><Markdown text={o.text} inline /></span>
													{#if o.score !== null}<span class="dx-label num">{pct(o.score)} · {o.attempts}×</span>{/if}
												</li>
											{/each}
										</ul>
									{:else}
										<p class="dx-hint objs">No objectives listed.</p>
									{/if}
								{/if}
							</li>
						{/each}
					</ul>
				{/if}
			</li>
		{/each}
	</ul>
{/if}

<style>
	ul {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.chapters > li {
		border-block-end: 1px solid var(--dx-line);
	}
	.row {
		display: grid;
		grid-template-columns: 18px minmax(0, 1fr) 7ch minmax(120px, 30%) 11ch;
		align-items: center;
		gap: 14px;
		inline-size: 100%;
		padding: 10px 6px;
		border: 0;
		background: none;
		color: var(--dx-ink);
		text-align: start;
		cursor: pointer;
	}
	.name {
		font-size: 15px;
	}
	.n {
		text-align: end;
	}
	.chev {
		display: grid;
		color: var(--dx-ink-3);
		transition: transform 160ms var(--dx-ease);
	}
	.chev :global(svg) {
		inline-size: 15px;
		block-size: 15px;
	}
	.chev.small :global(svg) {
		inline-size: 13px;
		block-size: 13px;
	}
	.chev.open {
		transform: rotate(90deg);
	}
	.word {
		font-family: var(--dx-mono);
		font-size: 11px;
		text-align: end;
		color: var(--dx-ink-3);
	}
	.word.strong {
		color: var(--dx-accent-ink);
	}
	.word.shaky {
		color: var(--dx-ink);
	}
	.units {
		display: grid;
		gap: 2px;
		padding: 0 6px 10px 38px;
	}
	.urow {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
		gap: 6px;
	}
	.ubtn {
		display: grid;
		grid-template-columns: 14px 11px minmax(0, 1fr) 11ch;
		align-items: center;
		gap: 9px;
		padding: 5px 4px;
		border: 0;
		border-radius: var(--dx-r);
		background: none;
		color: var(--dx-ink-2);
		font-size: 13.5px;
		text-align: start;
		cursor: pointer;
	}
	.ubtn[aria-expanded='true'] .t {
		color: var(--dx-ink);
		font-weight: 600;
	}
	.go :global(svg) {
		inline-size: 14px;
		block-size: 14px;
	}
	.swatch {
		inline-size: 11px;
		block-size: 11px;
		background: var(--dx-accent);
	}
	.swatch.hollow {
		background: none;
		box-shadow: inset 0 0 0 1px var(--dx-line-3);
	}
	/* nothing asked yet: no state, only a dashed place */
	.swatch.none {
		background: none;
		outline: 1px dashed var(--dx-line-3);
		outline-offset: -1px;
	}
	.objs {
		display: grid;
		gap: 4px;
		margin: 2px 0 8px 11px;
		padding: 2px 0 2px 26px;
		border-inline-start: 1px solid var(--dx-line-2);
	}
	.objs li {
		display: grid;
		grid-template-columns: 11px minmax(0, 1fr) auto;
		align-items: baseline;
		gap: 9px;
		font-size: 13px;
		color: var(--dx-ink-2);
	}
	.objs .swatch {
		transform: translateY(1px);
	}
	@media (max-width: 760px) {
		.row {
			grid-template-columns: 18px minmax(0, 1fr) 11ch;
		}
		.row .n,
		.row :global(.meter) {
			display: none;
		}
		.units {
			padding-inline-start: 12px;
		}
	}
</style>
