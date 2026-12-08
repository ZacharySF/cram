<script lang="ts">
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import Thumb from './Thumb.svelte';
	import { NEW_COURSE, VIDEOS } from './material.ts';

	/**
	 * q11 A's short settings list, each row a name, a one-line hint and its control: Videos (on, short ones, with
	 * example YouTube thumbnails), Minutes a day (pill slider), Exam date, Quiz mix (chips).
	 */
	const MIN = 10;
	const MAX = 120;
	const t = (NEW_COURSE.minutes - MIN) / (MAX - MIN);
	const MIX = [
		{ label: 'Quick questions', on: true },
		{ label: 'Worked problems', on: true },
		{ label: 'Explain why', on: true },
		{ label: 'Fill the blank', on: false }
	];
</script>

<ul class="list pk-pane">
	<li>
		<span class="what">
			<span class="pk-h3">Videos</span>
			<span class="pk-faint">omp adds a few short videos from YouTube to each unit.</span>
		</span>
		<span class="ctl">
			<span class="chips"><span class="pk-chip on">Short ones</span><span class="pk-chip">Any length</span></span>
			<span class="pk-toggle on"></span>
		</span>
		<div class="vids">
			<span class="pk-label">Short videos from YouTube</span>
			<span class="thumbs">
				{#each VIDEOS as v (v.title)}
					<span class="vid">
						<Thumb kind="video" w={176} h={99} ramp={v.ramp} length={v.length} />
						<span class="vt">{v.title}</span>
					</span>
				{/each}
			</span>
		</div>
	</li>
	<li>
		<span class="what">
			<span class="pk-h3">Minutes a day</span>
			<span class="pk-faint">Each day’s plan fits in this. Change it any day.</span>
		</span>
		<span class="ctl slider">
			<span class="track">
				<span class="fill" style:inline-size={`${t * 100}%`}><DitherFill ramp="right" from={0.1} to={0.9} cell={2} colors={[ink.accent]} /></span>
				<span class="knob" style:inset-inline-start={`calc(${t * 100}% - 9px)`}></span>
			</span>
			<span class="val">{NEW_COURSE.minutes} min</span>
		</span>
	</li>
	<li>
		<span class="what">
			<span class="pk-h3">Exam date</span>
			<span class="pk-faint">12 days away. omp plans back from it.</span>
		</span>
		<span class="ctl"><span class="pk-input filled date"><CalendarDays />Sun, Dec 20</span></span>
	</li>
	<li>
		<span class="what">
			<span class="pk-h3">Quiz mix</span>
			<span class="pk-faint">The kinds of questions you’ll get.</span>
		</span>
		<span class="ctl chips">
			{#each MIX as c (c.label)}<span class="pk-chip" class:on={c.on}>{c.label}</span>{/each}
		</span>
	</li>
</ul>

<style>
	.list {
		list-style: none;
		margin: 0;
		padding: 0 24px;
	}
	li {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
		gap: 12px 24px;
		padding: 20px 0;
		border-block-start: 1px solid var(--dx-line);
	}
	li:first-child {
		border-block-start: 0;
	}
	.what {
		display: grid;
		gap: 3px;
		font-size: 14px;
	}
	.what .pk-h3 {
		font-size: 16px;
	}
	.ctl {
		display: flex;
		align-items: center;
		gap: 14px;
		justify-self: end;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.chips .pk-chip {
		padding: 4px 12px;
		font-size: 13px;
	}
	.vids {
		grid-column: 1 / -1;
		display: grid;
		gap: 8px;
	}
	.thumbs {
		display: flex;
		gap: 12px;
	}
	.vid {
		display: grid;
		gap: 6px;
	}
	.vt {
		color: var(--dx-ink-2);
		font-size: 12.5px;
	}
	.slider {
		gap: 16px;
	}
	.track {
		position: relative;
		inline-size: 260px;
		block-size: 8px;
		border-radius: 999px;
		background: var(--dx-line-2);
	}
	.fill {
		position: absolute;
		inset-block: 0;
		inset-inline-start: 0;
		overflow: hidden;
		border-radius: 999px;
		isolation: isolate;
	}
	.knob {
		position: absolute;
		inset-block-start: -5px;
		inline-size: 18px;
		block-size: 18px;
		border-radius: 999px;
		background: var(--dx-ink);
		box-shadow: 0 1px 4px oklch(0 0 0 / 0.5);
	}
	.val {
		min-inline-size: 64px;
		font: 300 22px / 1 var(--pk-ui);
		font-variant-numeric: tabular-nums;
		text-align: end;
	}
	.date {
		min-inline-size: 200px;
	}
</style>
