<script lang="ts">
	import type { Snippet } from 'svelte';
	import MapIcon from '@lucide/svelte/icons/map';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import Layers from '@lucide/svelte/icons/layers';
	import ListChecks from '@lucide/svelte/icons/list-checks';
	import ChartLine from '@lucide/svelte/icons/chart-line';
	import FileStack from '@lucide/svelte/icons/file-stack';
	import Settings from '@lucide/svelte/icons/settings';
	import MessagesSquare from '@lucide/svelte/icons/messages-square';
	import Search from '@lucide/svelte/icons/search';
	import Share2 from '@lucide/svelte/icons/share-2';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import PkFrame from '../../picked/PkFrame.svelte';
	import PkButton from '../../picked/PkButton.svelte';
	import { COURSE, EDGES, UNITS, type MockCourse } from '../../data.ts';
	import PkUnitMap from './PkUnitMap.svelte';

	/**
	 * Today's course shell (top pane, 168px nav, the screen) redrawn in the round-1 picks: Inter, the Fredoka
	 * wordmark, pill controls, today's square panes on the field. `children` is the screen (MATH 251's map in a pane
	 * by default); `overlay` draws over the whole stage (a sheet on its scrim).
	 */
	let {
		course = COURSE,
		active = 'map',
		children,
		overlay
	}: { course?: MockCourse; active?: string; children?: Snippet; overlay?: Snippet } = $props();

	const NAV = [
		{ id: 'map', label: 'Map', icon: MapIcon },
		{ id: 'plan', label: 'Plan', icon: CalendarDays },
		{ id: 'review', label: 'Review', icon: Layers },
		{ id: 'quizzes', label: 'Quizzes', icon: ListChecks },
		{ id: 'insights', label: 'Insights', icon: ChartLine },
		{ id: 'sources', label: 'Sources', icon: FileStack },
		{ id: 'settings', label: 'Settings', icon: Settings }
	] as const;
	const exam = $derived(course.daysLeft === null ? 'No exam set' : `${course.exam} · ${course.daysLeft} days`);
</script>

<PkFrame>
	<div class="shell">
		<header class="top pk-pane">
			<span class="pk-word">cram<span class="bang">!</span></span>
			<span class="course">{course.code}<ChevronDown /></span>
			<span class="meta"><span class="pk-label">Exam</span><span>{exam}</span></span>
			<span class="meta"><span class="pk-label">Today</span><span>{course.todayMin} min</span></span>
			<span class="grow"></span>
			<span class="icon"><Search /></span>
			<span class="icon"><Share2 /></span>
			<span class="icon"><MessagesSquare /></span>
			<PkButton variant="primary">{course.due ? `Begin review · ${course.due} due` : 'Start learning'}</PkButton>
		</header>
		<nav class="nav pk-pane">
			{#each NAV as n (n.id)}
				<span class="link" class:on={n.id === active}><n.icon />{n.label}</span>
			{/each}
		</nav>
		<main class="main">
			{#if children}{@render children()}{:else}<section class="screen pk-pane"><PkUnitMap units={UNITS} edges={EDGES} /></section>{/if}
		</main>
	</div>
	{#if overlay}{@render overlay()}{/if}
</PkFrame>

<style>
	.shell {
		block-size: 100%;
		display: grid;
		grid-template-columns: 168px minmax(0, 1fr);
		grid-template-rows: 56px minmax(0, 1fr);
		gap: 6px;
		padding: 6px;
	}
	.top {
		grid-column: 1 / -1;
		display: flex;
		align-items: center;
		gap: 20px;
		padding: 0 10px 0 16px;
	}
	.course {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding-inline-start: 18px;
		border-inline-start: 1px solid var(--dx-line);
		font: 600 17px / 1 var(--pk-ui);
	}
	.course :global(svg) {
		inline-size: 15px;
		block-size: 15px;
		color: var(--dx-ink-3);
	}
	.meta {
		display: grid;
		gap: 1px;
		font-size: 13.5px;
		line-height: 1.25;
	}
	.grow {
		flex: 1;
	}
	.icon {
		display: inline-grid;
		place-items: center;
		inline-size: 32px;
		block-size: 32px;
		border-radius: 999px;
		color: var(--dx-ink-2);
	}
	.icon :global(svg) {
		inline-size: 17px;
		block-size: 17px;
	}
	.nav {
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: 8px;
	}
	.link {
		display: flex;
		align-items: center;
		gap: 10px;
		min-block-size: 36px;
		padding: 0 12px;
		border-radius: 999px;
		color: var(--dx-ink-2);
		font-size: 14px;
	}
	.link :global(svg) {
		inline-size: 16px;
		block-size: 16px;
	}
	.link.on {
		background: color-mix(in oklch, var(--dx-accent) 16%, transparent);
		color: var(--dx-ink);
		font-weight: 600;
	}
	.main {
		position: relative;
		min-inline-size: 0;
		min-block-size: 0;
	}
	.screen {
		position: absolute;
		inset: 0;
	}
</style>
