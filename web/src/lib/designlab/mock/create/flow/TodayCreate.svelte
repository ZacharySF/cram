<script lang="ts">
	import Plus from '@lucide/svelte/icons/plus';
	import Command from '@lucide/svelte/icons/command';
	import Import from '@lucide/svelte/icons/import';
	import X from '@lucide/svelte/icons/x';
	import Button from '#lib/dx/Button.svelte';
	import DotField from '#lib/dx/DotField.svelte';
	import { levelTile } from '#lib/dx/dither.ts';
	import { cssVars, ink } from '#lib/dx/theme.svelte.ts';
	import FieldFill from '../../FieldFill.svelte';
	import { COURSES } from '../../data.ts';
	import TodayCoursePane from '../../home/TodayCoursePane.svelte';
	import TodayNewCourse from './TodayNewCourse.svelte';

	/**
	 * Where New course lives today (routes/+page.svelte, routes/+layout.svelte): `first` is Home with no courses,
	 * the intro on the left over its dot band and the form embedded in a pane; `sheet` is Home with courses and the
	 * 720px "New course" sheet over the dithered scrim (dx/Sheet.svelte, redrawn: the real one grabs focus).
	 */
	type File = { name: string; size: string; kind: string };
	let {
		where,
		byWeekday = false,
		files = [],
		instructions = ''
	}: { where: 'first' | 'sheet'; byWeekday?: boolean; files?: File[]; instructions?: string } = $props();
	const scrim = $derived(levelTile(20, 2, ink.scrim));
</script>

<div class="dx today" style={cssVars()}>
	<FieldFill />
	<main class="home">
		<header class="top">
			<h1 class="mark dx-pixel">CRAM</h1>
			<span class="grow"></span>
			<span class="dx-icon"><Command /></span>
			<Button variant={where === 'sheet' ? 'quiet' : 'secondary'}>
				{#snippet icon()}<Import />{/snippet}
				Import
			</Button>
			{#if where === 'sheet'}
				<Button variant="secondary">
					{#snippet icon()}<Plus />{/snippet}
					New course
				</Button>
			{/if}
		</header>

		{#if where === 'first'}
			<section class="first">
				<div class="intro">
					<div class="band" aria-hidden="true"><DotField energy={0.2} /></div>
					<h2 class="dx-title">What are you studying for?</h2>
					<p class="dx-soft">
						Drop in the syllabus and the textbook, set the exam date, and CRAM builds a map of units, teaches each one, and only asks about something when you’re about to forget it.
					</p>
				</div>
				<div class="dx-pane form"><TodayNewCourse {byWeekday} {files} {instructions} /></div>
			</section>
		{:else}
			<section class="grid" aria-label="Your courses">
				{#each COURSES.slice(1) as c (c.id)}
					<TodayCoursePane course={c} marks={c.id === 'e214' ? ['from Priya'] : []} />
				{/each}
			</section>
		{/if}
	</main>

	{#if where === 'sheet'}
		<div class="scrim dx-scrim" style:--scrim-tile={`url(${scrim.url})`} style:--scrim-size={`${scrim.css}px`}></div>
		<div class="sheet dx-pane dx-raised" role="dialog" aria-label="New course">
			<header class="sheet-head">
				<div>
					<h2 class="dx-title">New course</h2>
					<p class="dx-hint">One screen. The map builds itself while you watch.</p>
				</div>
				<span class="dx-icon"><X /></span>
			</header>
			<div class="body"><TodayNewCourse sheet {byWeekday} {files} {instructions} /></div>
		</div>
	{/if}
</div>

<style>
	.today {
		position: relative;
		overflow: hidden;
		background: var(--dx-ground);
		font-family: var(--dx-sans);
		color: var(--dx-ink);
	}
	.home {
		position: relative;
		z-index: 1;
		max-inline-size: 1200px;
		margin-inline: auto;
		padding: 18px 24px 64px;
		display: grid;
		align-content: start;
		gap: 22px;
	}
	.top {
		display: flex;
		align-items: center;
		gap: 10px;
		min-block-size: 44px;
	}
	.mark {
		margin: 0;
		font-size: 30px;
		line-height: 1;
		letter-spacing: 0.02em;
	}
	.grow {
		flex: 1;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
		gap: var(--dx-gap);
	}
	.first {
		display: grid;
		grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr);
		gap: 32px;
		align-items: start;
		padding-block-start: 36px;
	}
	.intro {
		position: relative;
		display: grid;
		gap: 14px;
		padding-block-start: 40px;
	}
	.intro .dx-title {
		margin: 0;
		font-size: 34px;
	}
	.intro p {
		margin: 0;
		max-inline-size: 44ch;
		font-size: 15px;
	}
	.band {
		position: absolute;
		inset: -30px -20px auto;
		block-size: 70px;
	}
	.form {
		padding: 22px;
	}
	.scrim {
		position: absolute;
		inset: 0;
		z-index: 2;
	}
	.sheet {
		position: absolute;
		z-index: 3;
		inset-block-start: 54px;
		inset-inline: 0;
		margin-inline: auto;
		max-block-size: 792px;
		inline-size: 720px;
		display: grid;
		grid-template-rows: auto minmax(0, 1fr);
		overflow: hidden;
	}
	.sheet-head {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 12px;
		padding: 18px 18px 14px 22px;
		border-block-end: 1px solid var(--dx-line);
	}
	.sheet-head .dx-title {
		margin: 0;
	}
	.sheet-head p {
		margin: 6px 0 0;
	}
	.body {
		overflow: hidden;
		padding: 18px 22px 22px;
		min-block-size: 0;
	}
</style>
