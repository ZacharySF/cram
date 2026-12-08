<script lang="ts">
	import MapIcon from '@lucide/svelte/icons/map';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import Layers from '@lucide/svelte/icons/layers';
	import ListChecks from '@lucide/svelte/icons/list-checks';
	import ChartLine from '@lucide/svelte/icons/chart-line';
	import FileStack from '@lucide/svelte/icons/file-stack';
	import Settings from '@lucide/svelte/icons/settings';
	import MessagesSquare from '@lucide/svelte/icons/messages-square';
	import ChevronsUpDown from '@lucide/svelte/icons/chevrons-up-down';
	import Button from '#lib/dx/Button.svelte';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import TodayMap from '../TodayMap.svelte';
	import { COURSE } from '../data.ts';

	/**
	 * The course shell today at 390px (routes/c/[id]/(shell)/+layout.svelte's ≤1280, ≤1000 and ≤760px rules), static:
	 * the top pane edge to edge with the switcher, the exam as just "12 days", Begin with the step but not its detail
	 * and the dock icon; the Map in a 6px-padded main; the seven sections as an icon-only bottom tab bar over the
	 * safe area. `tap` rings the dock icon (the tap that opens the dock layer).
	 */
	let { tap = false }: { tap?: boolean } = $props();

	const NAV = [
		{ id: 'map', label: 'Map', icon: MapIcon },
		{ id: 'plan', label: 'Plan', icon: CalendarDays },
		{ id: 'review', label: 'Review', icon: Layers },
		{ id: 'quizzes', label: 'Quizzes', icon: ListChecks },
		{ id: 'insights', label: 'Insights', icon: ChartLine },
		{ id: 'sources', label: 'Sources', icon: FileStack },
		{ id: 'settings', label: 'Settings', icon: Settings }
	] as const;
</script>

<div class="shell">
	<header class="top dx-pane">
		<span class="trigger"><span class="dx-pixel title">{COURSE.code}</span><ChevronsUpDown size={14} aria-hidden="true" /></span>
		<span class="when"><strong class="num">{COURSE.daysLeft} days</strong></span>
		<span class="grow"></span>
		<Button variant="primary"><span class="begin">Begin</span><span class="step">Review</span></Button>
		<span class="dx-icon" class:tap><MessagesSquare /></span>
	</header>

	<main class="main">
		<div class="screen"><TodayMap /></div>
	</main>

	<nav class="nav dx-pane" aria-label="Course">
		{#each NAV as n (n.id)}
			<span class="link" class:on={n.id === 'map'} title={n.label}>
				{#if n.id === 'map'}<DitherFill ramp="left" from={-0.3} to={0.45} cell={2} colors={[ink.accent]} />{/if}
				<n.icon aria-hidden="true" />
			</span>
		{/each}
	</nav>
</div>

<style>
	.shell {
		position: absolute;
		inset: 0;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		grid-template-rows: auto minmax(0, 1fr) auto;
	}
	.top {
		display: flex;
		align-items: center;
		gap: 10px;
		min-block-size: 52px;
		padding: 0 4px 0 2px;
		border-inline: 0;
		border-block-start: 0;
		min-inline-size: 0;
	}
	/* CourseSwitcher's closed trigger, 17px under 760px */
	.trigger {
		display: flex;
		align-items: center;
		gap: 8px;
		min-block-size: 40px;
		padding: 0 10px;
		color: var(--dx-ink);
	}
	.trigger :global(svg) {
		color: var(--dx-ink-3);
		flex: none;
	}
	.title {
		font-size: 17px;
		white-space: nowrap;
	}
	.when {
		font-size: 13.5px;
		white-space: nowrap;
	}
	.when strong {
		font-weight: 600;
		color: var(--dx-accent-ink);
	}
	.grow {
		flex: 1;
	}
	.begin {
		font-weight: 700;
	}
	.step {
		font-weight: 400;
		opacity: 0.72;
		margin-inline-start: 4px;
	}
	.tap {
		color: var(--dx-ink);
		background: var(--dx-line);
		box-shadow: 0 0 0 6px color-mix(in oklab, var(--dx-ink) 14%, transparent);
		border-radius: 999px;
	}
	.main {
		min-block-size: 0;
		display: flex;
		flex-direction: column;
		padding: 6px;
	}
	.screen {
		flex: 1;
		min-block-size: 0;
		position: relative;
	}
	.nav {
		display: flex;
		justify-content: space-between;
		padding: 0 2px 34px;
		border-inline: 0;
		border-block-end: 0;
	}
	.link {
		position: relative;
		isolation: isolate;
		flex: 1;
		display: flex;
		align-items: center;
		justify-content: center;
		min-block-size: 52px;
		color: var(--dx-ink-2);
	}
	.link.on {
		color: var(--dx-ink);
	}
	.link :global(svg) {
		position: relative;
		inline-size: 16px;
		block-size: 16px;
		flex: none;
	}
</style>
