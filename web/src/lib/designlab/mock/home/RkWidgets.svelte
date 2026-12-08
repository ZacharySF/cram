<script lang="ts">
	import { COURSES } from '../data.ts';
	import { examLine } from './examLine.ts';

	/**
	 * Home as Rika's hairline widgets (HomeWidget, hairline look), three across: each course a section under a top
	 * hairline, a 22px heading (code, then the course name), the exam line as the eyebrow on the right, the due count as
	 * a big light figure and one quiet line under it.
	 */
</script>

<div class="widgets">
	{#each COURSES as c (c.id)}
		<section class="widget rk-hairline-top">
			<header>
				<h2 class="rk-h2">{c.code} <span class="rk-mute">{c.title}</span></h2>
				<span class="rk-eyebrow">{examLine(c)}</span>
			</header>
			<p class="figure"><span class="rk-figure">{c.due}</span><span class="rk-mute unit">due today</span></p>
			<p class="quiet rk-mute">Recall {Math.round(c.recall * 100)}% · {c.todayMin} min today</p>
		</section>
	{/each}
</div>

<style>
	.widgets {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		align-content: start;
		gap: 44px;
		block-size: 100%;
		padding: 56px 48px;
	}
	.widget {
		display: grid;
		align-content: start;
		gap: 22px;
		padding-block-start: 16px;
	}
	header {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 16px;
	}
	.rk-h2 {
		min-inline-size: 0;
	}
	.rk-h2 .rk-mute {
		font-weight: 400;
	}
	.rk-eyebrow {
		flex: none;
		white-space: nowrap;
	}
	.figure {
		display: flex;
		align-items: baseline;
		gap: 12px;
		margin: 8px 0 0;
	}
	.rk-figure {
		font-size: 76px;
	}
	.unit {
		font-size: 15px;
	}
	.quiet {
		margin: 0;
		font-size: 14px;
		font-variant-numeric: tabular-nums;
	}
</style>
