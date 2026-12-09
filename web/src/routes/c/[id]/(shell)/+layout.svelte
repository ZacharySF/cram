<script lang="ts">
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import MapIcon from '@lucide/svelte/icons/map';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import MessagesSquare from '@lucide/svelte/icons/messages-square';
	import Layers from '@lucide/svelte/icons/layers';
	import ListChecks from '@lucide/svelte/icons/list-checks';
	import ChartLine from '@lucide/svelte/icons/chart-line';
	import FileStack from '@lucide/svelte/icons/file-stack';
	import Settings from '@lucide/svelte/icons/settings';
	import Timer from '@lucide/svelte/icons/timer';
	import Search from '@lucide/svelte/icons/search';
	import Share2 from '@lucide/svelte/icons/share-2';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import Button from '#lib/dx/Button.svelte';
	import { dissolve } from '#lib/dx/dither.ts';
	import AgentBanner from '#lib/components/AgentBanner.svelte';
	import CourseSwitcher from '#lib/components/CourseSwitcher.svelte';
	import QuizSheet from '#lib/components/QuizSheet.svelte';
	import NewChatSheet from '#lib/components/dock/NewChatSheet.svelte';
	import HowLong from '#lib/components/crunch/HowLong.svelte';
	import { live } from '#lib/api/events.svelte.ts';
	import { nextStep, startPriming } from '#lib/actions.ts';
	import { PRIME_KEY } from '#lib/priming.ts';
	import { countdown, minutes } from '#lib/format.ts';
	import { ui } from '#lib/ui.svelte.ts';

	/**
	 * The course shell: a slim top bar (the wordmark and the course on the left; the palette, Share and Begin on the
	 * right), the sections as a grouped rail down the left with counts, and the screen beside it. The rail folds to
	 * icons on narrower screens; on phones the sections move to a tab bar at the bottom, the rest of them behind More.
	 */
	let { children }: { children: Snippet } = $props();

	const id = $derived(page.params.id ?? '');
	const store = $derived(live.course(id));
	const g = $derived(store.graph.value!);
	const when = $derived(countdown(g.course.examAt));
	const today = $derived(store.plan.value?.days[0]);
	const todayMin = $derived(today?.items.reduce((s, i) => s + (i.done ? 0 : i.minutes), 0));
	const step = $derived(nextStep(store));
	const sub = $derived(
		[
			g.course.examAt === null ? 'Open-ended' : when.days !== null && when.days >= 0 ? `${g.course.examLabel || 'Exam'} ${when.days === 0 ? 'today' : `in ${when.days} ${when.days === 1 ? 'day' : 'days'}`}` : when.words,
			todayMin === undefined ? '' : todayMin === 0 ? 'today done' : `${minutes(todayMin)} today`
		]
			.filter(Boolean)
			.join(' · ')
	);

	const NAV = [
		{ href: '', label: 'Map', icon: MapIcon, phone: true, group: 'Study' },
		{ href: '/plan', label: 'Plan', icon: CalendarDays, phone: true, group: 'Study' },
		{ href: '/tutor', label: 'Tutor', icon: MessagesSquare, phone: true, group: 'Study' },
		{ href: '/cram', label: 'Cram', icon: Timer, phone: false, group: 'Study' },
		{ href: '/review', label: 'Review', icon: Layers, phone: true, group: 'Study' },
		{ href: '/quizzes', label: 'Quizzes', icon: ListChecks, phone: false, group: 'Study' },
		{ href: '/insights', label: 'Insights', icon: ChartLine, phone: false, group: 'Course' },
		{ href: '/sources', label: 'Sources', icon: FileStack, phone: false, group: 'Course' },
		{ href: '/settings', label: 'Settings', icon: Settings, phone: false, group: 'Course' }
	] as const;
	const GROUPS = ['Study', 'Course'] as const;
	/** The number beside a section in the rail: units, cards due, quizzes, sources; nothing where a count means nothing. */
	const counts = $derived<Record<string, number | undefined>>({
		'': g.units.length,
		'/review': g.states.reduce((s, x) => s + x.cardsDue, 0),
		'/quizzes': store.quizzes.value?.length,
		'/sources': g.sources.length
	});
	const here = $derived(page.url.pathname.replace(`/c/${id}`, ''));
	const isOn = (href: string) => (href === '' ? here === '' || here === '/' : here.startsWith(href));
	const tutorHere = $derived(here.startsWith('/tutor'));
	const rest = NAV.filter((n) => !n.phone);
	const restOn = $derived(rest.some((n) => isOn(n.href)));

	// phone: the sections that don't fit the tab bar, plus Share and the palette
	let more = $state(false);
	let moreEl = $state<HTMLElement>();
	$effect(() => {
		if (!more) return;
		const away = (e: PointerEvent) => {
			const t = e.target as HTMLElement;
			if (!moreEl?.contains(t) && !t.closest('.more-btn')) more = false;
		};
		addEventListener('pointerdown', away);
		return () => removeEventListener('pointerdown', away);
	});
	$effect(() => {
		void page.url.pathname;
		more = false;
	});

	function key(e: KeyboardEvent) {
		const t = e.target as HTMLElement | null;
		const typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
		if (typing || e.ctrlKey || e.metaKey) return;
		if (e.key === '/') {
			e.preventDefault();
			ui.focusComposer++;
			ui.goTutor(id);
		} else if (e.key === 'Escape' && more) {
			more = false;
		} else if (e.key.toUpperCase() === PRIME_KEY && !e.shiftKey && !e.altKey && !e.defaultPrevented && g.units.length && !document.querySelector('[aria-modal="true"]')) {
			// find what you know (or resume it, or check again) from any screen of the course, unless a sheet is open
			e.preventDefault();
			void startPriming(store);
		}
	}
</script>

<svelte:window onkeydown={key} />

<div class="shell" class:tutor={tutorHere}>
	<header class="top dx-pane">
		<div class="start">
			<a href="/" class="brand dx-word" aria-label="cram! All courses" title="All courses">cram<span class="bang">!</span></a>
			<CourseSwitcher current={g.course} {sub} />
		</div>
		<div class="end">
			<button type="button" class="dx-icon wide-only" title="Go to or do (Ctrl K)" aria-label="Open the command palette" onclick={() => (ui.palette = true)}><Search /></button>
			<button
				type="button"
				class="share wide-only"
				title={g.course.share ? (g.course.share.stale ? 'Share: changed since the last publish' : 'Share: published') : 'Share this course'}
				aria-label={g.course.share?.stale ? 'Share this course (changed since the last publish)' : 'Share this course'}
				onclick={() => (ui.share = id)}
				><Share2 aria-hidden="true" /><span class="share-label">Share</span>{#if g.course.share?.stale}<span class="pending" aria-hidden="true"></span>{/if}</button
			>
			{#if step}
				<Button variant="primary" onclick={step.run} title={`${step.label}: ${step.detail}`}>
					<span class="begin">Begin</span><span class="step">{step.label}<span class="detail">&nbsp;·&nbsp;{step.detail}</span></span>
				</Button>
			{/if}
		</div>
	</header>

	<nav class="rail dx-pane" aria-label="Course">
		{#each GROUPS as group (group)}
			<div class="group">
				<span class="group-label dx-label">{group}</span>
				{#each NAV.filter((n) => n.group === group) as n (n.label)}
					{@const on = isOn(n.href)}
					{@const count = counts[n.href]}
					<a href={`/c/${id}${n.href}`} class="place" class:on aria-current={on ? 'page' : undefined} title={n.label}>
						<n.icon aria-hidden="true" />
						<span class="label">{n.label}</span>
						{#if count}<span class="count num">{count}</span>{/if}
					</a>
				{/each}
			</div>
		{/each}
	</nav>

	<main class="main">
		<div class="banner"><AgentBanner /></div>
		<div class="screen">{@render children()}</div>
	</main>

	<nav class="tabbar dx-pane" aria-label="Course">
		{#each NAV.filter((n) => n.phone) as n (n.label)}
			{@const on = isOn(n.href)}
			<a href={`/c/${id}${n.href}`} class:on aria-current={on ? 'page' : undefined}>
				<n.icon aria-hidden="true" />
				<span>{n.label}</span>
			</a>
		{/each}
		<button type="button" class="more-btn" class:on={restOn} aria-haspopup="menu" aria-expanded={more} onclick={() => (more = !more)}>
			<Ellipsis aria-hidden="true" />
			<span>More</span>
		</button>
		{#if more}
			<div class="more dx-pane dx-raised" role="menu" aria-label="More" bind:this={moreEl} transition:dissolve={{ duration: 120 }}>
				{#each rest as n (n.label)}
					<a role="menuitem" href={`/c/${id}${n.href}`} class:on={isOn(n.href)} aria-current={isOn(n.href) ? 'page' : undefined}><n.icon aria-hidden="true" />{n.label}</a>
				{/each}
				<hr />
				<button
					type="button"
					role="menuitem"
					onclick={() => {
						more = false;
						ui.share = id;
					}}><Share2 aria-hidden="true" />Share{#if g.course.share?.stale}<span class="dx-hint">changed since the last publish</span>{/if}</button
				>
				<button
					type="button"
					role="menuitem"
					onclick={() => {
						more = false;
						ui.palette = true;
					}}><Search aria-hidden="true" />Go to or do</button
				>
			</div>
		{/if}
	</nav>
</div>

{#if ui.quizSheet && ui.quizSheet.courseId === id}<QuizSheet {store} />{/if}
{#if ui.newChat && ui.newChat.courseId === id}<NewChatSheet {store} />{/if}
{#if ui.howLong === id}<HowLong {store} />{/if}

<style>
	.shell {
		block-size: 100dvh;
		display: grid;
		--rail: 200px;
		grid-template-columns: var(--rail) minmax(0, 1fr);
		grid-template-rows: auto minmax(0, 1fr);
		grid-template-areas:
			'top top'
			'rail main';
		gap: var(--dx-gap);
		padding: var(--dx-gap);
	}
	.top {
		grid-area: top;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		min-block-size: 52px;
		padding: 0 8px 0 16px;
		min-inline-size: 0;
	}
	.start,
	.end {
		display: flex;
		align-items: center;
		gap: 6px;
		min-inline-size: 0;
	}
	.end {
		justify-content: flex-end;
	}
	.brand {
		flex: none;
		font-size: 22px;
		color: var(--dx-ink);
		text-decoration: none;
		padding-block-end: 2px;
		margin-inline-end: 4px;
	}
	.brand:hover {
		text-decoration: none;
	}
	.rail {
		grid-area: rail;
		display: flex;
		flex-direction: column;
		gap: 14px;
		padding: 10px 8px;
		overflow-y: auto;
	}
	.group {
		display: grid;
		gap: 2px;
	}
	.group-label {
		padding: 0 10px 4px;
	}
	.place {
		display: flex;
		align-items: center;
		gap: 10px;
		min-block-size: 36px;
		padding: 0 10px;
		border-radius: 8px;
		color: var(--dx-ink-2);
		font-size: 14px;
		text-decoration: none;
		white-space: nowrap;
	}
	.place :global(svg) {
		inline-size: 16px;
		block-size: 16px;
		flex: none;
	}
	.place:hover {
		color: var(--dx-ink);
		background: var(--dx-line);
		text-decoration: none;
	}
	.place.on {
		color: var(--dx-ink);
		background: color-mix(in oklch, var(--dx-accent) 12%, var(--dx-pane-solid));
		box-shadow: inset 2px 0 var(--dx-accent);
		font-weight: 600;
	}
	.count {
		margin-inline-start: auto;
		color: var(--dx-ink-3);
		font-size: 12px;
		font-weight: 500;
	}
	.share {
		position: relative;
		display: inline-flex;
		align-items: center;
		gap: 7px;
		min-block-size: var(--dx-tap);
		padding: 0 14px 0 12px;
		background: none;
		border: 1px solid var(--dx-line-2);
		border-radius: 999px;
		font: inherit;
		font-size: 13.5px;
		color: var(--dx-ink-2);
		cursor: pointer;
		white-space: nowrap;
	}
	.share:hover {
		color: var(--dx-ink);
		background: var(--dx-line);
	}
	.share :global(svg) {
		inline-size: 15px;
		block-size: 15px;
	}
	.pending {
		position: absolute;
		inset-block-start: 4px;
		inset-inline-end: 4px;
		inline-size: 7px;
		block-size: 7px;
		border-radius: 999px;
		background: var(--dx-accent-ink);
	}
	.begin {
		font-weight: 700;
	}
	.step {
		font-weight: 400;
		opacity: 0.72;
		margin-inline-start: 4px;
	}
	.main {
		grid-area: main;
		min-inline-size: 0;
		min-block-size: 0;
		display: flex;
		flex-direction: column;
		gap: var(--dx-gap);
	}
	.banner:empty {
		display: none;
	}
	.screen {
		flex: 1;
		min-block-size: 0;
		position: relative;
	}
	.tabbar {
		display: none;
	}
	@media (max-width: 1440px) {
		.detail {
			display: none;
		}
	}
	@media (max-width: 1280px) {
		.share {
			padding: 0;
			inline-size: var(--dx-tap);
			justify-content: center;
		}
		.share-label {
			display: none;
		}
		.detail {
			display: none;
		}
	}
	@media (max-width: 1140px) {
		/* the rail folds to an icon strip; names stay as tooltips */
		.shell {
			--rail: 52px;
		}
		.rail {
			padding: 8px 6px;
		}
		.group-label,
		.count {
			display: none;
		}
		.place {
			justify-content: center;
			padding: 0;
		}
		.place .label {
			position: absolute;
			inline-size: 1px;
			block-size: 1px;
			overflow: hidden;
			clip: rect(0 0 0 0);
		}
	}
	@media (max-width: 900px) {
		.step {
			display: none;
		}
	}
	@media (max-width: 760px) {
		.shell {
			grid-template-columns: minmax(0, 1fr);
			grid-template-rows: auto minmax(0, 1fr) auto;
			grid-template-areas:
				'top'
				'main'
				'nav';
			padding: 0;
			gap: 0;
		}
		.top {
			display: flex;
			gap: 6px;
			border-inline: 0;
			border-block-start: 0;
			padding: 0 6px 0 10px;
			min-block-size: 52px;
		}
		.start {
			flex: 1;
		}
		.brand {
			display: inline;
			font-size: 20px;
		}
		.rail,
		.wide-only {
			display: none;
		}
		.step {
			display: inline;
		}
		.main {
			padding: 6px;
		}
		.shell.tutor .main {
			padding: 0;
		}
		.tabbar {
			grid-area: nav;
			position: relative;
			display: flex;
			padding: 0 2px env(safe-area-inset-bottom);
			border-inline: 0;
			border-block-end: 0;
		}
		.tabbar > a,
		.more-btn {
			flex: 1;
			display: grid;
			justify-items: center;
			align-content: center;
			gap: 3px;
			min-block-size: 56px;
			padding: 0;
			background: none;
			border: 0;
			font: inherit;
			font-size: 11px;
			color: var(--dx-ink-3);
			text-decoration: none;
			cursor: pointer;
		}
		.tabbar > a :global(svg),
		.more-btn :global(svg) {
			inline-size: 20px;
			block-size: 20px;
			padding: 2px 12px;
			box-sizing: content-box;
			border-radius: 999px;
		}
		.tabbar > a.on,
		.more-btn.on {
			color: var(--dx-ink);
			font-weight: 600;
		}
		.tabbar > a.on :global(svg),
		.more-btn.on :global(svg) {
			background: var(--dx-ink);
			color: var(--dx-ground);
		}
		.more {
			position: absolute;
			z-index: 40;
			inset-block-end: calc(100% + 6px);
			inset-inline-end: 6px;
			min-inline-size: 220px;
			padding: 6px;
			display: grid;
			gap: 2px;
			border-radius: 12px;
		}
		.more a,
		.more button {
			display: flex;
			align-items: center;
			gap: 10px;
			min-block-size: 44px;
			padding: 0 12px;
			background: none;
			border: 0;
			border-radius: 8px;
			font: inherit;
			font-size: 14px;
			color: var(--dx-ink-2);
			text-decoration: none;
			text-align: start;
			cursor: pointer;
		}
		.more a.on {
			color: var(--dx-ink);
			background: var(--dx-line);
		}
		.more :global(svg) {
			inline-size: 18px;
			block-size: 18px;
			flex: none;
		}
		.more .dx-hint {
			margin-inline-start: auto;
		}
		.more hr {
			border: 0;
			border-block-start: 1px solid var(--dx-line);
			margin: 4px 0;
		}
	}
	@media (max-width: 430px) {
		/* a long step ("Find what you know") must not push the course name off */
		.step {
			display: inline-block;
			max-inline-size: 9ch;
			overflow: hidden;
			text-overflow: ellipsis;
			white-space: nowrap;
			vertical-align: bottom;
		}
		.brand {
			display: none;
		}
	}
</style>
