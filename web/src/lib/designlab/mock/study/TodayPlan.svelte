<script lang="ts">
	import GraduationCap from '@lucide/svelte/icons/graduation-cap';
	import Layers from '@lucide/svelte/icons/layers';
	import Flag from '@lucide/svelte/icons/flag';
	import FileQuestion from '@lucide/svelte/icons/file-question';
	import Repeat from '@lucide/svelte/icons/repeat';
	import Moon from '@lucide/svelte/icons/moon';
	import Check from '@lucide/svelte/icons/check';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import { minutes } from '#lib/format.ts';
	import { PLAN_KIND_LABEL } from '#lib/model.ts';
	import { EXAM, FIT, PLAN, used, type PlanKind } from './study.ts';

	/**
	 * The Plan screen today (routes/c/[id]/(shell)/plan/+page.svelte), static: the fit note, the days from today to
	 * the exam as columns (today first, wider, with the dither glow; the exam day dashed), each with its minutes and
	 * items, then the kind legend. The row scrolls sideways, so only the first days show at 1440.
	 */
	const ICON = { learn: GraduationCap, review: Layers, checkpoint: Flag, mock: FileQuestion, consolidate: Repeat, rest: Moon } satisfies Record<PlanKind, unknown>;
</script>

<section class="page dx-pane">
	<header class="head">
		<h1 class="dx-title">Plan</h1>
		<div class="fit tight">
			<p><strong>{FIT.head}.</strong> {FIT.body}</p>
			{#each FIT.notes as n, i (i)}<p class="dx-hint">{n}</p>{/each}
		</div>
	</header>

	<div class="days" role="list" aria-label="Days until the exam">
		{#each PLAN as d, i (d.date)}
			<article class="day" class:today={i === 0} class:exam={d.exam} role="listitem">
				{#if i === 0}<div class="glow" aria-hidden="true"><DitherFill ramp="down" from={-0.2} to={0.35} cell={2} colors={ink.sweep} opacity={0.6} /></div>{/if}
				<header>
					<span class="wd">{i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : d.wd}</span>
					<span class="dx-label">Dec {d.date}</span>
				</header>
				{#if d.exam}
					<div class="examday">
						<span class="dx-pixel">{EXAM.label}</span>
						<span class="dx-label">{EXAM.time}</span>
						<p class="dx-hint">Nothing planned. Sleep counts as studying.</p>
					</div>
				{:else}
					<div class="avail">
						<span class="num">{minutes(d.available)}</span>
						<span class="dx-label num">{minutes(used(d))} planned</span>
					</div>
					<ul>
						{#each d.items as it, j (j)}
							{@const Icon = ICON[it.kind]}
							<li class:done={it.done} class={it.kind}>
								<div class="item">
									{#if it.done}<Check aria-label="Done" />{:else}<Icon aria-hidden="true" />{/if}
									<span class="t">{it.title}</span>
									<span class="m dx-label num">{it.minutes ? minutes(it.minutes) : ''}</span>
								</div>
							</li>
						{/each}
					</ul>
				{/if}
			</article>
		{/each}
	</div>
	<p class="legend dx-label">
		{#each Object.entries(PLAN_KIND_LABEL) as [k, label] (k)}
			{@const Icon = ICON[k as PlanKind]}
			<span><Icon size={12} aria-hidden="true" /> {label}</span>
		{/each}
	</p>
</section>

<style>
	.page {
		position: absolute;
		inset: 0;
		display: grid;
		grid-template-rows: auto minmax(0, 1fr) auto;
		gap: 14px;
		padding: 20px 0 12px;
		overflow: hidden;
	}
	.head {
		display: grid;
		gap: 10px;
		padding-inline: 22px;
	}
	h1,
	p {
		margin: 0;
	}
	.fit {
		display: grid;
		gap: 4px;
		padding: 10px 14px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-sunk);
		max-inline-size: 90ch;
		font-size: 14px;
		color: var(--dx-ink-2);
	}
	.fit strong {
		color: var(--dx-a2);
	}
	.days {
		display: flex;
		gap: var(--dx-gap);
		overflow: hidden;
		padding: 0 22px 8px;
		min-block-size: 0;
	}
	.day {
		position: relative;
		isolation: isolate;
		flex: 0 0 210px;
		display: grid;
		grid-template-rows: auto auto minmax(0, 1fr);
		gap: 10px;
		padding: 12px;
		border: 1px solid var(--dx-line);
		background: var(--dx-pane-solid);
		min-block-size: 0;
		overflow: hidden;
	}
	.day.today {
		flex-basis: 250px;
		border-color: var(--dx-line-3);
	}
	.glow {
		position: absolute;
		inset: 0 0 auto;
		block-size: 60px;
		z-index: -1;
	}
	.day.exam {
		border-style: dashed;
		background: var(--dx-sunk);
	}
	.day header {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
	}
	.wd {
		font-weight: 600;
		font-size: 15px;
	}
	.today .wd {
		color: var(--dx-accent-ink);
	}
	.avail {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 8px;
		padding: 4px 6px;
		margin-inline: -6px;
		min-block-size: var(--dx-tap);
		border: 1px solid transparent;
		font-size: 13px;
		color: var(--dx-ink-2);
	}
	ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 4px;
		align-content: start;
		overflow: hidden;
	}
	.item {
		display: grid;
		grid-template-columns: 16px minmax(0, 1fr) auto;
		align-items: start;
		gap: 8px;
		inline-size: 100%;
		padding: 7px 8px;
		border: 1px solid var(--dx-line);
		background: var(--dx-sunk);
		font-size: 13px;
		line-height: 1.35;
		color: var(--dx-ink);
	}
	.item :global(svg) {
		inline-size: 14px;
		block-size: 14px;
		margin-block-start: 2px;
		color: var(--dx-ink-3);
	}
	.learn .item :global(svg),
	.checkpoint .item :global(svg) {
		color: var(--dx-accent-ink);
	}
	.mock .item :global(svg),
	.consolidate .item :global(svg) {
		color: var(--dx-a3);
	}
	.done .item {
		color: var(--dx-ink-3);
		background: none;
	}
	.done .item :global(svg) {
		color: var(--dx-accent-ink);
	}
	.examday {
		display: grid;
		gap: 6px;
		align-content: start;
	}
	.examday .dx-pixel {
		font-size: 22px;
		color: var(--dx-a2);
	}
	.legend {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 16px;
		padding-inline: 22px;
	}
	.legend span {
		display: inline-flex;
		align-items: center;
		gap: 5px;
	}
</style>
