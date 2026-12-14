<script lang="ts">
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Timer from '@lucide/svelte/icons/timer';
	import Layers from '@lucide/svelte/icons/layers';
	import FlaskConical from '@lucide/svelte/icons/flask-conical';
	import Button from '#lib/dx/Button.svelte';
	import DotField from '#lib/dx/DotField.svelte';
	import type { Course, LearningCatalog } from '#lib/api/bindings.ts';

	/**
	 * The lab's first screen: what it is (eight would-you-rathers told with the learner's own course, about three
	 * minutes), that it is not "learning styles" (each dial picks between methods that work, and the tutor keeps
	 * measuring what sticks), the six dials it sets, and which course the pairs are drawn from.
	 */
	let {
		catalog,
		courses,
		course,
		retake,
		busy,
		error,
		onpick,
		onstart
	}: {
		catalog: LearningCatalog;
		courses: Course[];
		course: string;
		retake: boolean;
		busy: boolean;
		error: string;
		onpick: (id: string) => void;
		onstart: () => void;
	} = $props();
</script>

<div class="intro">
	<section class="lede dx-pane">
		<span class="band" aria-hidden="true"><DotField energy={0.5} /></span>
		<span class="dx-label">{retake ? 'Retake the lab' : 'Before your first lesson'}</span>
		<h1 class="dx-title">Find how you learn</h1>
		<p class="say">
			Eight quick would-you-rathers, each told with your own course. Your picks set six dials: how your tutor starts a new idea, what leads, how hard it
			pushes. Your type is just where they land.
		</p>
		<ul class="facts">
			<li><Timer size={16} aria-hidden="true" /><span><b>About 3 minutes</b><span class="dx-faint">eight pairs, one key each</span></span></li>
			<li><Layers size={16} aria-hidden="true" /><span><b>From your course</b><span class="dx-faint">your units, cards and pictures</span></span></li>
			<li>
				<FlaskConical size={16} aria-hidden="true" /><span><b>We measure what sticks</b><span class="dx-faint">your tutor keeps checking, and moves a dial when it should</span></span>
			</li>
		</ul>
	</section>

	<section class="dials dx-pane" aria-labelledby="dials-title">
		<h2 class="dx-label" id="dials-title">The six dials</h2>
		<ul>
			{#each catalog.dials as d (d.id)}
				<li>
					<span class="name">{d.name}</span>
					<span class="poles"><span>{d.low.label}</span><i aria-hidden="true"></i><span>{d.high.label}</span></span>
				</li>
			{/each}
		</ul>
		<p class="dx-hint">Not visual or auditory “styles”: those have no evidence behind them. Each dial picks between two methods that both work.</p>
	</section>

	<section class="pick dx-pane" aria-labelledby="pick-title">
		<h2 class="dx-label" id="pick-title">Tell it with</h2>
		{#if courses.length}
			<div class="courses" role="radiogroup" aria-labelledby="pick-title">
				{#each courses as c (c.id)}
					<button type="button" class="course dx-dith" role="radio" aria-checked={c.id === course} class:on={c.id === course} onclick={() => onpick(c.id)}>
						<span class="radio" aria-hidden="true"></span>
						<span class="ct">{c.title}</span>
						{#if c.subject}<span class="cs dx-faint">{c.subject}</span>{/if}
					</button>
				{/each}
			</div>
		{:else}
			<p class="dx-hint">Make a course first: the pairs are told with its units and cards.</p>
		{/if}
		{#if error}<p class="dx-error" role="alert">{error}</p>{/if}
		<div class="go">
			<Button variant="primary" size="lg" disabled={!course || busy} {busy} onclick={onstart}>
				{retake ? 'Start again' : 'Start'}
				{#snippet icon()}<ArrowRight size={16} aria-hidden="true" />{/snippet}
			</Button>
		</div>
	</section>
</div>

<style>
	.intro {
		display: grid;
		grid-template-columns: minmax(0, 1.2fr) minmax(300px, 1fr);
		grid-template-rows: auto 1fr;
		gap: var(--dx-gap);
		inline-size: min(1120px, 100%);
		margin: auto;
	}
	.lede {
		position: relative;
		display: grid;
		align-content: start;
		gap: 14px;
		padding: 34px 36px 30px;
		overflow: hidden;
	}
	.band {
		position: absolute;
		inset: 0 0 auto;
		block-size: 120px;
		opacity: 0.35;
		pointer-events: none;
	}
	.lede > :not(.band) {
		position: relative;
	}
	.dx-title {
		font-size: 40px;
	}
	.say {
		max-inline-size: 560px;
		color: var(--dx-ink-2);
		font-size: 16px;
		line-height: 1.55;
	}
	.facts {
		display: grid;
		gap: 12px;
		margin: 8px 0 0;
		padding: 16px 0 0;
		border-block-start: 1px solid var(--dx-line);
		list-style: none;
	}
	.facts li {
		display: flex;
		align-items: flex-start;
		gap: 12px;
	}
	.facts :global(svg) {
		flex: none;
		margin-block-start: 3px;
		color: var(--dx-accent-ink);
	}
	.facts li > span {
		display: grid;
		gap: 1px;
		font-size: 13px;
	}
	.facts b {
		font-weight: 600;
		font-size: 14px;
	}
	.dials {
		grid-row: span 2;
		display: grid;
		align-content: start;
		gap: 14px;
		padding: 24px 26px;
	}
	.dials ul {
		display: grid;
		gap: 12px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.dials li {
		display: grid;
		gap: 4px;
		padding-block-end: 12px;
		border-block-end: 1px solid var(--dx-line);
	}
	.name {
		font-weight: 500;
	}
	.poles {
		display: grid;
		grid-template-columns: auto 1fr auto;
		align-items: center;
		gap: 10px;
		color: var(--dx-ink-3);
		font-size: 12.5px;
	}
	.poles i {
		block-size: 1px;
		background: linear-gradient(90deg, var(--dx-line-2), var(--dx-line-3) 50%, var(--dx-line-2));
	}
	.pick {
		display: grid;
		align-content: start;
		gap: 12px;
		padding: 22px 26px 24px;
	}
	.courses {
		display: grid;
		gap: 2px;
		max-block-size: 220px;
		overflow: auto;
	}
	.course {
		display: grid;
		grid-template-columns: auto 1fr auto;
		align-items: center;
		gap: 12px;
		padding: 9px 10px;
		border: 1px solid transparent;
		border-radius: var(--dx-r);
		background: none;
		text-align: start;
		cursor: pointer;
	}
	.course.on {
		border-color: var(--dx-line-2);
	}
	.radio {
		inline-size: 14px;
		block-size: 14px;
		border: 1px solid var(--dx-line-3);
		border-radius: 999px;
	}
	.on .radio {
		border-color: var(--dx-accent);
		box-shadow: inset 0 0 0 3px var(--dx-pane-solid);
		background: var(--dx-accent);
	}
	.ct {
		font-weight: 500;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.cs {
		font-size: 12.5px;
		white-space: nowrap;
	}
	.go {
		display: flex;
		justify-content: flex-end;
		padding-block-start: 6px;
	}
	@media (max-width: 860px) {
		.intro {
			grid-template-columns: 1fr;
		}
		.dials {
			grid-row: auto;
		}
	}
</style>
