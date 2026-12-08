<script lang="ts">
	import MapIcon from '@lucide/svelte/icons/map';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import Layers from '@lucide/svelte/icons/layers';
	import ListChecks from '@lucide/svelte/icons/list-checks';
	import ChartLine from '@lucide/svelte/icons/chart-line';
	import FileStack from '@lucide/svelte/icons/file-stack';
	import Settings from '@lucide/svelte/icons/settings';
	import MessagesSquare from '@lucide/svelte/icons/messages-square';
	import ChevronUp from '@lucide/svelte/icons/chevron-up';
	import ChevronsUpDown from '@lucide/svelte/icons/chevrons-up-down';
	import PkButton from '../picked/PkButton.svelte';
	import { COURSE } from '../data.ts';
	import DueList from './DueList.svelte';
	import Sheet from './Sheet.svelte';
	import Top from './Top.svelte';

	/**
	 * q40 A: one thing. What is due today as a short list under the day's minutes, one huge Begin at the bottom in
	 * thumb reach, and a quiet More under it. `more` pulls the More sheet up: the tutor, every other screen and the
	 * course switch, nothing else on the main screen.
	 */
	let { more = false }: { more?: boolean } = $props();

	const REST = [
		{ label: 'Tutor', icon: MessagesSquare },
		{ label: 'Map', icon: MapIcon },
		{ label: 'Plan', icon: CalendarDays },
		{ label: 'Review', icon: Layers },
		{ label: 'Quizzes', icon: ListChecks },
		{ label: 'Insights', icon: ChartLine },
		{ label: 'Sources', icon: FileStack },
		{ label: 'Settings', icon: Settings }
	];
</script>

<div class="screen">
	<Top title={COURSE.code} sub={`${COURSE.exam} · ${COURSE.daysLeft} days`} />

	<section class="day">
		<p class="pk-label">Due today</p>
		<p class="pk-figure">{COURSE.todayMin}<span class="unit">min</span></p>
		<DueList />
	</section>

	<footer class="go">
		<span class="huge"><PkButton variant="primary" size="lg" wide>Begin</PkButton></span>
		<span class="hint pk-faint">Starts with the review, then the rest in order</span>
		<PkButton variant="quiet" icon={ChevronUp}>More</PkButton>
	</footer>
	{#if more}
		<Sheet height="340px">
			<div class="more">
				<div class="grid">
					{#each REST as r (r.label)}
						{@const Icon = r.icon}
						<span class="tile"><span class="ic"><Icon /></span>{r.label}</span>
					{/each}
				</div>
				<span class="switch pk-sunk"><span class="pk-soft">Course</span><b>{COURSE.code}</b><ChevronsUpDown /></span>
			</div>
		</Sheet>
	{/if}
</div>

<style>
	.screen {
		position: absolute;
		inset: 0;
		display: grid;
		grid-template-rows: auto minmax(0, 1fr) auto;
	}
	.day {
		display: grid;
		align-content: start;
		gap: 10px;
		padding: 28px 16px 0;
	}
	.day p {
		margin: 0;
	}
	.day .pk-figure {
		margin-block-end: 18px;
	}
	.unit {
		margin-inline-start: 8px;
		color: var(--dx-ink-3);
		font-size: 22px;
		letter-spacing: 0;
	}
	.go {
		display: grid;
		justify-items: center;
		gap: 10px;
		padding: 0 16px 34px;
	}
	.huge {
		inline-size: 100%;
	}
	.huge :global(.btn) {
		block-size: 68px;
		font-size: 20px;
	}
	.hint {
		font-size: 13px;
	}
	.more {
		display: grid;
		align-content: start;
		gap: 18px;
		padding: 14px 16px 0;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 18px 8px;
	}
	.tile {
		display: grid;
		justify-items: center;
		gap: 8px;
		color: var(--dx-ink-2);
		font-size: 13px;
	}
	.ic {
		display: inline-grid;
		place-items: center;
		inline-size: 56px;
		block-size: 56px;
		border-radius: 999px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-sunk);
		color: var(--dx-ink);
	}
	.ic :global(svg) {
		inline-size: 22px;
		block-size: 22px;
	}
	.switch {
		display: flex;
		align-items: center;
		gap: 10px;
		min-block-size: 52px;
		padding: 0 16px;
		border-radius: 8px;
	}
	.switch b {
		flex: 1;
		font-weight: 600;
	}
	.switch :global(svg) {
		inline-size: 16px;
		block-size: 16px;
		color: var(--dx-ink-3);
	}
</style>
