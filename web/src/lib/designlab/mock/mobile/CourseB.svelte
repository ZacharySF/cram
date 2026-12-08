<script lang="ts">
	import ChevronsUpDown from '@lucide/svelte/icons/chevrons-up-down';
	import PkButton from '../picked/PkButton.svelte';
	import { COURSE } from '../data.ts';
	import DueList from './DueList.svelte';
	import Tabs from './Tabs.svelte';

	/**
	 * q40 B: the course behind a four-tab bar (Today · Map · Tutor · Me). The first tab is today's list: the day's
	 * minutes and exam, the three things due as rows, and Begin under them.
	 */
</script>

<div class="screen">
	<div class="body">
		<span class="course">{COURSE.code}<ChevronsUpDown /></span>
		<h1 class="pk-title">Today</h1>
		<p class="pk-soft sub">{COURSE.todayMin} min · {COURSE.exam.split(' · ')[0]} in {COURSE.daysLeft} days</p>
		<DueList />
		<PkButton variant="primary" size="lg" wide>Begin</PkButton>
		<section class="later">
			<p class="pk-label">Coming up</p>
			<p class="row"><span>Tomorrow</span><span class="pk-faint">40 min · 31 cards</span></p>
			<p class="row"><span>{COURSE.exam.split(' · ')[0]}</span><span class="pk-faint">{COURSE.exam.split(' · ')[1]} · in {COURSE.daysLeft} days</span></p>
		</section>
	</div>
	<Tabs on="today" />
</div>

<style>
	.screen {
		position: absolute;
		inset: 0;
		display: grid;
		grid-template-rows: minmax(0, 1fr) auto;
	}
	.body {
		display: grid;
		align-content: start;
		gap: 14px;
		padding: 14px 16px 0;
	}
	.course {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		justify-self: start;
		color: var(--dx-ink-2);
		font: 600 14px / 1 var(--pk-ui);
	}
	.course :global(svg) {
		inline-size: 14px;
		block-size: 14px;
		color: var(--dx-ink-3);
	}
	.pk-title {
		margin-block-start: 14px;
	}
	.sub {
		margin: -8px 0 10px;
	}
	.later {
		display: grid;
		gap: 4px;
		margin-block-start: 22px;
	}
	.later p {
		margin: 0;
	}
	.row {
		display: flex;
		justify-content: space-between;
		min-block-size: 40px;
		align-items: center;
		border-block-end: 1px solid var(--dx-line);
		font-size: 14.5px;
	}
</style>
