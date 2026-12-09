<script lang="ts">
	import { COURSES } from '../data.ts';
	import { examLine } from './examLine.ts';

	/**
	 * Rika's StandBy tile board for Home (home/looks/tiles standby-glass): one toned 26px tile per course in its tile
	 * colour, the code as the tile title with the course name muted under it, a big mono due count, recall as a thin
	 * ring and the exam line. `today` adds a neutral tile summing today across courses. `size` scales the tiles:
	 * 'lg' a board of its own, 'md' beside the tutor, 'sm' a row under something else. `columns` is the grid's tracks.
	 */
	let {
		today = false,
		size = 'lg',
		columns = 'repeat(auto-fit, minmax(320px, 1fr))'
	}: { today?: boolean; size?: 'lg' | 'md' | 'sm'; columns?: string } = $props();

	const totalMin = COURSES.reduce((s, c) => s + c.todayMin, 0);
	const totalDue = COURSES.reduce((s, c) => s + c.due, 0);
</script>

<div class="board {size}" style:grid-template-columns={columns}>
	{#each COURSES as c (c.id)}
		<article class="rk-tile toned" style:--tone={`var(--rk-tile-${c.tile})`}>
			<header>
				<div class="name">
					<h3 class="rk-h3">{c.code}</h3>
					<span class="rk-mute sub">{c.title}</span>
				</div>
				<div class="recall" aria-label={`Recall ${Math.round(c.recall * 100)}%`}>
					<span class="rk-ring" style:--p={c.recall}></span>
					<span class="pct">{Math.round(c.recall * 100)}%</span>
				</div>
			</header>
			<div class="due">
				<span class="rk-number">{c.due}</span>
				<span class="rk-label">due today</span>
			</div>
			<p class="exam"><span class="rk-dot"></span>{examLine(c)}</p>
		</article>
	{/each}
	{#if today}
		<article class="rk-tile">
			<header>
				<div class="name">
					<h3 class="rk-h3">Today across courses</h3>
					<span class="rk-mute sub">{COURSES.length} courses</span>
				</div>
			</header>
			<div class="pair">
				<div class="due">
					<span class="rk-number">{totalMin}</span>
					<span class="rk-label">minutes</span>
				</div>
				<div class="due">
					<span class="rk-number">{totalDue}</span>
					<span class="rk-label">due</span>
				</div>
			</div>
			<ul class="rows rk-well">
				{#each COURSES as c (c.id)}
					<li>
						<span class="rk-dot" style:--tone={`var(--rk-tile-${c.tile})`}></span>
						<span class="code">{c.code}</span>
						<span class="rk-mute">{c.todayMin} min · {c.due} due</span>
					</li>
				{/each}
			</ul>
		</article>
	{/if}
</div>

<style>
	.board {
		--num: 72px;
		--ring: 44px;
		display: grid;
		align-content: start;
		gap: 14px;
	}
	.board.lg .rk-tile {
		min-block-size: 320px;
	}
	.board.md {
		--num: 60px;
	}
	.board.md .rk-tile {
		min-block-size: 250px;
	}
	.board.sm {
		--num: 40px;
		--ring: 34px;
	}
	.board.sm .rk-tile {
		gap: 8px;
		padding: 16px;
		border-radius: 22px;
	}
	header {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 12px;
	}
	.name {
		display: grid;
		gap: 2px;
		min-inline-size: 0;
	}
	.sub {
		font-size: 13px;
		line-height: 1.3;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.recall {
		position: relative;
		display: grid;
		place-items: center;
		flex: none;
	}
	.recall .rk-ring {
		inline-size: var(--ring);
		block-size: var(--ring);
	}
	.pct {
		position: absolute;
		font: 600 11px / 1 var(--rk-font-ui);
		font-variant-numeric: tabular-nums;
	}
	.board.sm .pct {
		font-size: 10px;
	}
	.due {
		display: grid;
		gap: 4px;
		margin-block-start: auto;
	}
	.due .rk-number {
		font-size: var(--num);
	}
	.pair {
		display: flex;
		gap: 28px;
		margin-block-start: auto;
	}
	.pair .due {
		margin: 0;
	}
	.exam {
		display: flex;
		align-items: center;
		gap: 8px;
		margin: 0;
		color: var(--rk-mute);
		font-size: 13px;
	}
	.board.sm .exam {
		font-size: 12.5px;
	}
	.rows {
		display: grid;
		gap: 2px;
		margin: 0;
		padding: 8px 12px;
		list-style: none;
	}
	.rows li {
		display: flex;
		align-items: center;
		gap: 8px;
		block-size: 26px;
		font-size: 13px;
	}
	.rows .code {
		font-weight: 600;
	}
	.rows .rk-mute {
		margin-inline-start: auto;
		font-variant-numeric: tabular-nums;
	}
</style>
