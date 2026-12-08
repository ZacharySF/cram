<script lang="ts">
	import MapIcon from '@lucide/svelte/icons/map';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import Layers from '@lucide/svelte/icons/layers';
	import ListChecks from '@lucide/svelte/icons/list-checks';
	import ChartLine from '@lucide/svelte/icons/chart-line';
	import FileStack from '@lucide/svelte/icons/file-stack';
	import Settings from '@lucide/svelte/icons/settings';
	import Command from '@lucide/svelte/icons/command';
	import MessagesSquare from '@lucide/svelte/icons/messages-square';
	import ChevronsUpDown from '@lucide/svelte/icons/chevrons-up-down';
	import Share2 from '@lucide/svelte/icons/share-2';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import Meter from '#lib/dx/Meter.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import PkFrame from '../../picked/PkFrame.svelte';
	import PkButton from '../../picked/PkButton.svelte';
	import TodayMap from '../../TodayMap.svelte';
	import { COURSE } from '../../data.ts';
	import { ME } from '../people.ts';
	import { ALSO_STUDYING, firstName } from './accounts.ts';
	import Face from './Face.svelte';

	/**
	 * q16 C: the course page (today's shell layout, top pane, nav, Map, drawn in the picked look) with an "Also
	 * studying MATH 251" panel where the dock sits: you, then each friend's mastered units on a bar, and "Share with
	 * a friend" under them.
	 */
	const NAV = [
		{ id: 'map', label: 'Map', icon: MapIcon },
		{ id: 'plan', label: 'Plan', icon: CalendarDays },
		{ id: 'review', label: 'Review', icon: Layers },
		{ id: 'quizzes', label: 'Quizzes', icon: ListChecks },
		{ id: 'insights', label: 'Insights', icon: ChartLine },
		{ id: 'sources', label: 'Sources', icon: FileStack },
		{ id: 'settings', label: 'Settings', icon: Settings }
	];
	const [examLabel, examDate] = COURSE.exam.split(' · ');
	const people = [{ person: ME, course: 'Your course', mastered: COURSE.mastered, units: COURSE.units, when: 'You' }, ...ALSO_STUDYING];
</script>

<PkFrame>
	<div class="shell">
		<header class="top pk-pane">
			<span class="code">{COURSE.code}<ChevronsUpDown size={14} aria-hidden="true" /></span>
			<span class="fact"><span class="pk-label">{examLabel}</span><span>{examDate} · {COURSE.daysLeft} days</span></span>
			<span class="fact"><span class="pk-label">Today</span><span>{COURSE.todayMin} min</span></span>
			<span class="grow"></span>
			<span class="dx-icon"><Command /></span>
			<span class="dx-icon"><Share2 /></span>
			<PkButton variant="primary">Begin review · {COURSE.due} due</PkButton>
			<span class="dx-icon"><MessagesSquare /></span>
		</header>

		<nav class="nav pk-pane" aria-label="Course">
			{#each NAV as n (n.id)}
				<span class="link" class:on={n.id === 'map'}>
					{#if n.id === 'map'}<DitherFill ramp="left" from={-0.3} to={0.45} cell={2} colors={[ink.accent]} />{/if}
					<n.icon aria-hidden="true" />
					<span>{n.label}</span>
				</span>
			{/each}
		</nav>

		<main class="main"><TodayMap /></main>

		<aside class="also pk-pane" aria-label={`Also studying ${COURSE.code}`}>
			<header class="also-head">
				<h2 class="pk-h2">Also studying {COURSE.code}</h2>
				<p class="pk-faint">Friends with a course for the same class</p>
			</header>
			<div class="people">
				{#each people as s (s.person.id)}
					<div class="who" class:me={s.person.id === ME.id}>
						<div class="line">
							<Face p={s.person} size={36} />
							<div class="names">
								<span class="name">{s.person.id === ME.id ? 'You' : firstName(s.person)}</span>
								<span class="pk-faint sub">{s.person.id === ME.id ? s.course : `${s.course} · ${s.when}`}</span>
							</div>
						</div>
						<Meter value={s.mastered / s.units} color={s.person.tone} height={8} label={`${s.mastered} of ${s.units} units mastered`} />
						<span class="pk-label">{s.mastered} of {s.units} units mastered</span>
					</div>
				{/each}
			</div>
			<div class="share"><PkButton icon={Share2} wide size="lg">Share with a friend</PkButton></div>
		</aside>
	</div>
</PkFrame>

<style>
	.shell {
		display: grid;
		grid-template-columns: 168px minmax(0, 1fr) 380px;
		grid-template-rows: auto minmax(0, 1fr);
		grid-template-areas:
			'top top top'
			'nav main also';
		gap: var(--dx-gap);
		padding: var(--dx-gap);
		block-size: 100%;
	}
	.top {
		grid-area: top;
		display: flex;
		align-items: center;
		gap: 22px;
		min-block-size: 52px;
		padding: 0 8px 0 16px;
	}
	.code {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		font: 600 19px / 1 var(--pk-ui);
	}
	.code :global(svg) {
		color: var(--dx-ink-3);
	}
	.fact {
		display: grid;
		line-height: 1.25;
		font-size: 13.5px;
	}
	.grow {
		flex: 1;
	}
	.nav {
		grid-area: nav;
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: 6px;
	}
	.link {
		position: relative;
		isolation: isolate;
		overflow: hidden;
		display: flex;
		align-items: center;
		gap: 10px;
		min-block-size: 36px;
		padding: 0 12px;
		border-radius: 999px;
		color: var(--dx-ink-2);
		font: 500 14px / 1 var(--pk-ui);
	}
	.link > :not(:global(canvas)) {
		position: relative;
	}
	.link.on {
		color: var(--dx-ink);
	}
	.link :global(svg) {
		inline-size: 16px;
		block-size: 16px;
		flex: none;
	}
	.main {
		grid-area: main;
		position: relative;
		min-inline-size: 0;
		min-block-size: 0;
	}
	.also {
		grid-area: also;
		display: grid;
		align-content: start;
		gap: 22px;
		padding: 24px 22px;
		min-block-size: 0;
	}
	.also-head p {
		margin: 6px 0 0;
		font-size: 13.5px;
	}
	.people {
		display: grid;
		gap: 22px;
	}
	.who {
		display: grid;
		gap: 8px;
	}
	.who.me {
		padding-block-end: 20px;
		border-block-end: 1px solid var(--dx-line);
	}
	.line {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.names {
		display: grid;
		gap: 1px;
	}
	.name {
		font: 600 15px / 1.3 var(--pk-ui);
	}
	.sub {
		font-size: 12.5px;
	}
	.share {
		margin-block-start: 6px;
	}
</style>
