<script lang="ts">
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import PkCourseShell from '../people/sharing/PkCourseShell.svelte';
	import PkSegment from '../people/sharing/PkSegment.svelte';
	import Stepper from './Stepper.svelte';
	import { COURSE } from '../data.ts';
	import { S, VISIBLE, WHO, WHO_SAYS } from './settings.ts';

	/**
	 * q32 C: settings as a sheet that drops from the course name in the top bar, the three most used first (exam day,
	 * time each day, who can see it), then the rest as rows. The map stays dimmed behind.
	 */
	const MORE = ['Pace and memory', 'Look on this device', 'Tutor model'];
</script>

<PkCourseShell active="map">
	{#snippet overlay()}
		<div class="dim"></div>
		<span class="anchor"></span>
		<div class="sheet pk-raised">
			<span class="arrow"></span>
			<header class="head">
				<h2 class="pk-h2">{COURSE.code}</h2>
				<span class="pk-faint">{COURSE.title}</span>
			</header>

			<div class="top3">
				<div class="item">
					<span class="name">Exam day</span>
					<span class="pk-input filled"><CalendarDays />{S.examShort}, 9:00<span class="pk-faint left">{COURSE.daysLeft} days</span></span>
				</div>
				<div class="item">
					<span class="name">Time each day</span>
					<div class="line"><Stepper value={45} unit="min" /><span class="pk-faint small">{S.dailyDays}</span></div>
				</div>
				<div class="item">
					<span class="name">Who can see it</span>
					<PkSegment options={WHO} value={VISIBLE} />
					<span class="pk-faint small">{WHO_SAYS[VISIBLE]}</span>
				</div>
			</div>

			<ul class="more">
				{#each MORE as m (m)}<li><span>{m}</span><ChevronRight /></li>{/each}
				<li class="delete"><span>Delete this course…</span></li>
			</ul>
		</div>
	{/snippet}
</PkCourseShell>

<style>
	.dim {
		position: absolute;
		inset: 68px 0 0;
		z-index: 4;
		background: oklch(0 0 0 / 0.42);
	}
	/* the course name in the top bar, pressed */
	.anchor {
		position: absolute;
		z-index: 5;
		left: 112px;
		top: 14px;
		inline-size: 132px;
		block-size: 40px;
		border: 1px solid var(--dx-accent);
		border-radius: 999px;
		background: color-mix(in oklch, var(--dx-accent) 10%, transparent);
	}
	.sheet {
		position: absolute;
		z-index: 6;
		left: 100px;
		top: 66px;
		inline-size: 440px;
		display: grid;
		gap: 22px;
		padding: 22px 24px 14px;
		background: var(--dx-pane-solid, var(--dx-pane-2));
	}
	.arrow {
		position: absolute;
		inset-block-start: -7px;
		inset-inline-start: 72px;
		inline-size: 12px;
		block-size: 12px;
		background: inherit;
		border-block-start: 1px solid var(--dx-line-2);
		border-inline-start: 1px solid var(--dx-line-2);
		transform: rotate(45deg);
	}
	.head {
		display: grid;
		gap: 2px;
	}
	.top3 {
		display: grid;
		gap: 20px;
	}
	.item {
		display: grid;
		justify-items: start;
		gap: 8px;
	}
	.name {
		font: 600 14px / 1.3 var(--pk-ui);
	}
	.item .pk-input {
		inline-size: 100%;
	}
	.item .pk-input :global(svg) {
		color: var(--dx-ink-3);
	}
	.left {
		margin-inline-start: auto;
		font-size: 13px;
	}
	.line {
		display: flex;
		align-items: center;
		gap: 14px;
	}
	.small {
		font-size: 12.5px;
		line-height: 1.4;
	}
	.more {
		list-style: none;
		margin: 0 -24px;
		padding: 4px 0 0;
		border-block-start: 1px solid var(--dx-line);
	}
	.more li {
		display: flex;
		align-items: center;
		justify-content: space-between;
		min-block-size: 42px;
		padding: 0 18px 0 24px;
		color: var(--dx-ink-2);
		font-size: 14px;
	}
	.more :global(svg) {
		inline-size: 16px;
		block-size: 16px;
		color: var(--dx-ink-3);
	}
	.more .delete {
		color: var(--dx-a2);
	}
</style>
