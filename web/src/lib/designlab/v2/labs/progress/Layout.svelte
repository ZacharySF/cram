<script lang="ts">
	import Root from './Root.svelte';
	import Top from './Top.svelte';
	import Status from './Status.svelte';
	import Lanes from './Lanes.svelte';
	import Agenda from './Agenda.svelte';
	import Road from './Road.svelte';
	import Cal from './Cal.svelte';
	import Ladder from './Ladder.svelte';
	import Heat from './Heat.svelte';
	import Range from './Range.svelte';
	import Gauge from './Gauge.svelte';
	import Raise from './Raise.svelte';
	import Trend from './Trend.svelte';
	import { CHAPTERS, COUNT, EXAM, READY, TODAY_D, addDays, gradeOf, md, plan } from './data.ts';

	/** Question 1: the whole merged Plan & progress page for MATH 152, in one of six arrangements. */
	let { variant }: { variant: 'hero' | 'side' | 'story' | 'grid' | 'path' | 'tabs' } = $props();
	let tab = $state<'plan' | 'ready'>('ready');
	const p = plan('behind');
	/** the weeks after the next few days, for the story's Later row */
	const weeks = Array.from({ length: 6 }, (_, w) => {
		const days = p.days.filter((d) => d.d >= TODAY_D + 1 + w * 7 && d.d < TODAY_D + 1 + (w + 1) * 7);
		const names = days.flatMap((d) => d.steps.filter((s) => s.kind !== 'practice').map((s) => s.name));
		const ch = [...new Set(names.map((n) => CHAPTERS.find((c) => c.units.some((x) => x.name === n) || c.short === n)?.short))].filter(Boolean);
		return { from: addDays(p.days[TODAY_D].date, 1 + w * 7), n: names.length, ch: ch.length ? ch.join(', ') : 'Practice exams' };
	});
</script>

{#snippet counts()}
	<div class="counts">
		<span><b class="px">{COUNT.strong}</b><span class="lbl">strong</span></span>
		<span><b class="px">{COUNT.shaky}</b><span class="lbl">shaky</span></span>
		<span><b class="px">{COUNT.new}</b><span class="lbl">not started</span></span>
	</div>
{/snippet}

<Root>
	<div class="page">
		{#if variant === 'tabs'}
			<div class="tabsbar">
				<Top title="Plan & progress" />
				<span class="seg"><button class:on={tab === 'plan'} onclick={() => (tab = 'plan')}>Plan</button><button class:on={tab === 'ready'} onclick={() => (tab = 'ready')}>Readiness</button></span>
			</div>
		{:else}
			<Top title="Plan & progress" />
		{/if}

		{#if variant === 'hero'}
			<section class="pane hero">
				<div class="big">
					<span class="lbl">Ready now</span>
					<span class="px n">{READY.now.mid}<small>%</small></span>
					<span class="soft">{gradeOf(READY.now.mid)} today · {gradeOf(READY.onPlan.mid)} by {md(EXAM)} on plan</span>
				</div>
				<Range compact />
				{@render counts()}
			</section>
			<Status />
			<div class="fill"><Lanes /></div>
		{:else if variant === 'side'}
			<div class="cols">
				<section class="pane stack"><span class="lbl">Plan</span><Status /><div class="fill"><Agenda show={6} /></div></section>
				<div class="rcol">
					<section class="pane"><Ladder tabs={false} /></section>
					<section class="pane"><Heat legend={false} /></section>
				</div>
			</div>
		{:else if variant === 'story'}
			<div class="story">
				<section>
					<p class="h"><span class="px">Where you stand</span><span class="soft">{gradeOf(READY.now.mid)} today, {gradeOf(READY.onPlan.mid)} by {md(EXAM)} if you keep to the plan</span></p>
					<div class="where"><Range compact />{@render counts()}</div>
				</section>
				<section class="next">
					<p class="h"><span class="px">Next</span></p>
					<div class="pane"><Agenda show={3} /></div>
				</section>
				<section>
					<p class="h"><span class="px">Later</span><span class="soft">done by {md(p.end)}</span></p>
					<div class="weeks">
						{#each weeks as w (w.from.getTime())}
							<div class="wk"><span class="mono soft">{md(w.from)}</span><b class="px">{w.n || '·'}</b><span class="soft">{w.ch}</span></div>
						{/each}
					</div>
				</section>
			</div>
		{:else if variant === 'grid'}
			<div class="dash">
				<section class="pane"><Gauge /></section>
				<section class="pane"><span class="lbl">Readiness to the exam</span><Trend /></section>
				<section class="pane"><Raise top={4} /></section>
				<section class="pane"><Heat legend={false} /></section>
				<section class="pane wide2"><Cal /></section>
			</div>
		{:else if variant === 'path'}
			<div class="cols path-cols">
				<section class="pane stack"><Status /><div class="fill"><Road rows={3} per={7} /></div></section>
				<section class="pane"><Ladder tabs={false} /></section>
			</div>
		{:else}
			<div class="fill">
				{#if tab === 'plan'}
					<div class="stack"><Status /><div class="fill"><Lanes /></div></div>
				{:else}
					<div class="tabready">
						<section class="pane"><Ladder tabs={false} /></section>
						<section class="pane"><Heat /></section>
						<section class="pane wide2"><Raise top={3} /></section>
					</div>
				{/if}
			</div>
		{/if}
	</div>
</Root>

<style>
	.page {
		display: flex;
		flex-direction: column;
		gap: 16px;
		block-size: 100%;
	}
	.fill {
		flex: 1;
		min-block-size: 0;
	}
	.stack {
		display: flex;
		flex-direction: column;
		gap: 12px;
		block-size: 100%;
		min-block-size: 0;
	}
	.counts {
		display: flex;
		gap: 28px;
	}
	.counts > span {
		display: grid;
		gap: 4px;
	}
	.counts b {
		font-size: 36px;
		font-weight: 400;
	}
	.hero {
		display: grid;
		grid-template-columns: auto 1fr auto;
		align-items: center;
		gap: 48px;
		padding: 24px 28px;
	}
	.big {
		display: grid;
		gap: 6px;
	}
	.n {
		font-size: 72px;
	}
	.n small {
		font-size: 30px;
	}
	.cols {
		flex: 1;
		display: grid;
		grid-template-columns: 1.1fr 1fr;
		gap: 16px;
		min-block-size: 0;
	}
	.rcol {
		display: grid;
		grid-template-rows: 1.2fr 1fr;
		gap: 16px;
		min-block-size: 0;
	}
	.path-cols {
		grid-template-columns: 2.3fr 1fr;
	}
	.story {
		flex: 1;
		display: grid;
		grid-template-rows: auto 1fr auto;
		gap: 26px;
		inline-size: min(100%, 1040px);
		margin-inline: auto;
		min-block-size: 0;
	}
	.story section {
		display: grid;
		gap: 12px;
		align-content: start;
		min-block-size: 0;
	}
	.story .next {
		grid-template-rows: auto 1fr;
	}
	.h {
		display: flex;
		align-items: baseline;
		gap: 16px;
	}
	.h .px {
		font-size: 22px;
	}
	.where {
		display: grid;
		grid-template-columns: 1fr auto;
		align-items: center;
		gap: 40px;
	}
	.weeks {
		display: grid;
		grid-template-columns: repeat(6, 1fr);
		border: 1px solid var(--dx-line-2);
	}
	.wk {
		display: grid;
		gap: 6px;
		padding: 12px;
		border-inline-end: 1px solid var(--dx-line);
	}
	.wk b {
		font-size: 26px;
		font-weight: 400;
	}
	.wk .soft {
		font-size: 12px;
	}
	.dash {
		flex: 1;
		display: grid;
		grid-template-columns: 1fr 1fr 1.2fr;
		grid-template-rows: 1fr 1fr;
		gap: 16px;
		min-block-size: 0;
	}
	.dash .pane,
	.tabready .pane {
		display: flex;
		flex-direction: column;
		gap: 10px;
		overflow: hidden;
	}
	.wide2 {
		grid-column: span 2;
	}
	.tabsbar {
		display: grid;
		grid-template-columns: 1fr;
		gap: 12px;
	}
	.tabsbar .seg {
		justify-self: start;
	}
	.tabready {
		display: grid;
		grid-template-columns: 1fr 1fr;
		grid-template-rows: 1.4fr 1fr;
		gap: 16px;
		block-size: 100%;
	}
</style>
