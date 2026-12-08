<script lang="ts">
	import type { Snippet } from 'svelte';
	import MapIcon from '@lucide/svelte/icons/map';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import Layers from '@lucide/svelte/icons/layers';
	import ListChecks from '@lucide/svelte/icons/list-checks';
	import ChartLine from '@lucide/svelte/icons/chart-line';
	import FileStack from '@lucide/svelte/icons/file-stack';
	import Settings from '@lucide/svelte/icons/settings';
	import Search from '@lucide/svelte/icons/search';
	import Share2 from '@lucide/svelte/icons/share-2';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import Check from '@lucide/svelte/icons/check';
	import Plus from '@lucide/svelte/icons/plus';
	import Download from '@lucide/svelte/icons/download';
	import { rkVars, type Look } from '../looks.ts';
	import RkMap from './RkMap.svelte';
	import RkTutor from './RkTutor.svelte';
	import { COURSE, COURSES, SECTIONS_NAV } from './data.ts';

	/**
	 * The course shell in Rika's look. `nav`: 'bar' is Rika's 52px system bar with the sections centred; 'rail' a thin
	 * bar plus the 214px section rail; 'switcher' the bar with the course as a pill that opens the course menu
	 * (`switcherOpen` draws it open). `tutor`: 'left' Rika's home column (400px), 'dock' a raised panel floating under
	 * the bar that narrows the page, 'foot' one 720px field pinned to the page foot. `children` is the screen; the Map
	 * by default.
	 */
	let {
		look,
		extra = {},
		nav = 'bar',
		tutor = 'none',
		active = 'map',
		switcherOpen = false,
		children
	}: {
		look: Look;
		extra?: Record<string, string>;
		nav?: 'bar' | 'rail' | 'switcher';
		tutor?: 'none' | 'left' | 'dock' | 'foot';
		active?: string;
		switcherOpen?: boolean;
		children?: Snippet;
	} = $props();

	const ICON = { map: MapIcon, plan: CalendarDays, review: Layers, quizzes: ListChecks, insights: ChartLine, sources: FileStack, settings: Settings };
	const GROUPS = [
		{ label: 'Study', ids: ['map', 'plan', 'review', 'quizzes'] },
		{ label: 'Course', ids: ['insights', 'sources', 'settings'] }
	].map((g) => ({ label: g.label, items: SECTIONS_NAV.filter((s) => g.ids.includes(s.id)) }));
</script>

<div class="rk shell nav-{nav} tutor-{tutor}" style={rkVars(look, extra)}>
	<header class="rk-bar" class:thin={nav === 'rail'}>
		<div class="rk-bar-start">
			<span class="rk-brand">c</span>
			<span class="rk-word">cram<span class="bang">!</span></span>
			{#if nav === 'switcher'}
				<div class="switch">
					<span class="rk-btn trigger" class:hover={switcherOpen}><span class="rk-dot" style:--tone={`var(--rk-tile-${COURSE.tile})`}></span>{COURSE.code}<ChevronDown /></span>
					{#if switcherOpen}
						<div class="menu rk-raised" role="menu" aria-label="Courses">
							<span class="rk-label head">Courses</span>
							{#each COURSES as c (c.id)}
								<span class="row" class:on={c.id === COURSE.id} role="menuitem">
									<span class="rk-dot" style:--tone={`var(--rk-tile-${c.tile})`}></span>
									<span class="name"><span class="code">{c.code}</span><span class="rk-mute sub">{c.title}</span></span>
									{#if c.id === COURSE.id}<Check />{/if}
								</span>
							{/each}
							<span class="rule rk-hairline-top"></span>
							<span class="row cmd" role="menuitem"><Plus />New course</span>
							<span class="row cmd" role="menuitem"><Download />Import</span>
						</div>
					{/if}
				</div>
			{:else}
				<span class="course">{COURSE.code}</span>
			{/if}
		</div>
		{#if nav === 'rail'}
			<span></span>
		{:else}
			<nav class="rk-groups" aria-label="Course">
				{#each SECTIONS_NAV as s (s.id)}<span class:on={s.id === active}>{s.label}</span>{/each}
			</nav>
		{/if}
		<div class="rk-bar-end">
			<span class="rk-icon"><Search /></span>
			<span class="rk-btn"><Share2 />Share</span>
			<span class="rk-btn primary">Begin review · {COURSE.due}</span>
		</div>
	</header>

	<div class="body">
		{#if nav === 'rail'}
			<nav class="rk-rail" aria-label="Course">
				{#each GROUPS as g (g.label)}
					<div class="rk-rail-group">
						<span class="rk-label">{g.label}</span>
						{#each g.items as s (s.id)}
							{@const Icon = ICON[s.id]}
							<span class="rk-place" class:on={s.id === active}><Icon />{s.label}{#if s.count !== null}<span class="count">{s.count}</span>{/if}</span>
						{/each}
					</div>
				{/each}
			</nav>
		{/if}
		{#if tutor === 'left'}
			<aside class="home-col"><RkTutor /></aside>
		{/if}
		<main class="main">
			{#if children}{@render children()}{:else}<RkMap />{/if}
			{#if tutor === 'foot'}
				<div class="foot rk-field">
					<span class="rk-mark"></span>
					<span class="grow">Ask the tutor…</span>
					<span class="model">Auto</span>
				</div>
			{/if}
		</main>
	</div>

	{#if tutor === 'dock'}
		<aside class="dock rk-raised"><RkTutor compact /></aside>
	{/if}
</div>

<style>
	.shell {
		--bar-h: 52px;
		display: grid;
		grid-template-rows: auto minmax(0, 1fr);
		block-size: 100%;
		overflow: hidden;
	}
	.shell.nav-rail {
		--bar-h: 44px;
	}
	.rk-bar {
		position: relative;
		z-index: 3;
		min-block-size: var(--bar-h);
	}
	.rk-bar :global(svg) {
		inline-size: 18px;
		block-size: 18px;
	}
	.rk-bar .rk-btn :global(svg) {
		inline-size: 15px;
		block-size: 15px;
	}
	.course {
		color: var(--rk-mute);
		font-size: 15px;
		white-space: nowrap;
	}
	.switch {
		position: relative;
	}
	.trigger {
		font-size: 15px;
	}
	.trigger :global(svg) {
		color: var(--rk-mute);
	}
	.menu {
		position: absolute;
		inset-block-start: calc(100% + 10px);
		inset-inline-start: 0;
		inline-size: 320px;
		display: grid;
		gap: 2px;
		padding: 6px;
	}
	.menu .head {
		padding: 6px 10px 4px;
	}
	.row {
		display: flex;
		align-items: center;
		gap: 10px;
		min-block-size: 44px;
		padding: 0 10px;
		border-radius: var(--rk-r-item);
		color: var(--rk-ink);
	}
	.row.on {
		background: var(--rk-select);
	}
	.row :global(svg) {
		inline-size: 16px;
		block-size: 16px;
		flex: none;
	}
	.name {
		flex: 1;
		display: grid;
		min-inline-size: 0;
	}
	.code {
		font: 500 14px / 1.3 var(--rk-font-ui);
	}
	.sub {
		font-size: 12.5px;
		line-height: 1.3;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.rule {
		margin: 4px 0;
	}
	.row.cmd {
		min-block-size: 34px;
		color: var(--rk-mute);
		font-size: 14px;
	}
	.body {
		display: flex;
		min-block-size: 0;
	}
	.rk-rail {
		flex: none;
		padding: 18px 12px;
	}
	.home-col {
		flex: none;
		inline-size: 400px;
		min-block-size: 0;
		padding: 24px 0 20px 26px;
	}
	.main {
		position: relative;
		flex: 1;
		min-inline-size: 0;
		min-block-size: 0;
		display: grid;
		grid-template-rows: minmax(0, 1fr);
		padding: 24px 26px;
	}
	.tutor-dock .body {
		margin-inline-end: 394px;
	}
	.tutor-foot .main {
		padding-block-end: 92px;
	}
	.dock {
		position: absolute;
		z-index: 2;
		inset-block: calc(var(--bar-h) + 14px) 14px;
		inset-inline-end: 14px;
		inline-size: 380px;
		padding: 14px 16px 12px;
	}
	.foot {
		position: absolute;
		inset-block-end: 24px;
		inset-inline: 0;
		margin-inline: auto;
		inline-size: 720px;
		max-inline-size: calc(100% - 52px);
	}
</style>
