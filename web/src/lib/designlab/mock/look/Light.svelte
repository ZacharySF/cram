<script lang="ts">
	import Search from '@lucide/svelte/icons/search';
	import MessagesSquare from '@lucide/svelte/icons/messages-square';
	import { cssVars } from '#lib/dx/theme.svelte.ts';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import FieldFill from '../FieldFill.svelte';
	import PkButton from '../picked/PkButton.svelte';
	import PkUnitMap from '../people/sharing/PkUnitMap.svelte';
	import { COURSE, COURSES, EDGES, UNITS } from '../data.ts';
	import { LIGHT } from './palettes.ts';
	import '../picked/pk.css';

	/** q44 A: today's look inverted to paper: the course home beside its map, the dither in the accent. */
</script>

<div class="dx pk light" style="{cssVars()}; {LIGHT}">
	<FieldFill />
	<div class="pk-body">
		<div class="page">
			<header class="top pk-pane">
				<span class="pk-word">cram<span class="bang">!</span></span>
				<span class="course">{COURSE.code}</span>
				<span class="grow"></span>
				<span class="icon"><Search /></span>
				<span class="icon"><MessagesSquare /></span>
				<PkButton variant="primary">Begin review · {COURSE.due} due</PkButton>
			</header>

			<section class="home pk-pane">
				<div class="hero">
					<span class="pk-label">{COURSE.exam} · {COURSE.daysLeft} days</span>
					<h1 class="pk-title">{COURSE.title}</h1>
				</div>
				<div class="stats">
					<div><span class="pk-figure">{Math.round(COURSE.recall * 100)}%</span><span class="pk-label">Recall</span></div>
					<div><span class="pk-figure">{COURSE.due}</span><span class="pk-label">Due today</span></div>
					<div><span class="pk-figure">{COURSE.mastered}/{COURSE.units}</span><span class="pk-label">Units mastered</span></div>
				</div>
				<div class="today">
					<div class="dither"><DitherFill ramp="left" /></div>
					<div class="today-text">
						<span class="pk-h3">Today, {COURSE.todayMin} min</span>
						<span class="pk-soft">Review {COURSE.due} cards, then learn Laplace transforms.</span>
					</div>
				</div>
				<div class="others">
					<span class="pk-label">Your courses</span>
					{#each COURSES as c (c.id)}
						<div class="crow" class:on={c.id === COURSE.id}><b>{c.code}</b><span class="pk-soft">{c.title}</span><span class="grow"></span><span class="pk-faint">{c.due} due</span></div>
					{/each}
				</div>
			</section>

			<section class="map pk-pane"><PkUnitMap units={UNITS} edges={EDGES} /></section>
		</div>
	</div>
</div>

<style>
	.light {
		position: relative;
		inline-size: 100%;
		block-size: 100%;
		overflow: hidden;
		background: var(--dx-ground);
	}
	.light :global(.field canvas) {
		opacity: 0.55;
	}
	.page {
		block-size: 100%;
		display: grid;
		grid-template-columns: 460px minmax(0, 1fr);
		grid-template-rows: 56px minmax(0, 1fr);
		gap: 6px;
		padding: 6px;
	}
	.top {
		grid-column: 1 / -1;
		display: flex;
		align-items: center;
		gap: 18px;
		padding: 0 10px 0 16px;
	}
	.course {
		padding-inline-start: 18px;
		border-inline-start: 1px solid var(--dx-line);
		font: 600 17px / 1 var(--pk-ui);
	}
	.grow {
		flex: 1;
	}
	.icon {
		display: inline-grid;
		place-items: center;
		inline-size: 32px;
		color: var(--dx-ink-2);
	}
	.icon :global(svg) {
		inline-size: 17px;
	}
	.home {
		display: grid;
		align-content: start;
		gap: 32px;
		padding: 32px;
	}
	.hero {
		display: grid;
		gap: 8px;
	}
	.stats {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
	}
	.stats div {
		display: grid;
		gap: 6px;
	}
	.stats .pk-figure {
		font-size: 40px;
	}
	.today {
		position: relative;
		display: flex;
		align-items: center;
		min-block-size: 96px;
		border: 1px solid var(--dx-line);
		background: var(--dx-sunk);
		overflow: hidden;
	}
	.dither {
		position: absolute;
		inset: 0 60% 0 0;
	}
	.today-text {
		position: relative;
		display: grid;
		gap: 4px;
		padding: 0 20px 0 42%;
	}
	.others {
		display: grid;
		gap: 4px;
	}
	.crow {
		display: flex;
		gap: 12px;
		align-items: center;
		padding: 10px 14px;
		border-radius: 999px;
	}
	.crow.on {
		background: color-mix(in oklch, var(--dx-accent) 16%, transparent);
	}
	.map {
		position: relative;
		overflow: hidden;
	}
</style>
