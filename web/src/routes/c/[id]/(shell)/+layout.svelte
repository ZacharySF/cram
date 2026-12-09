<script lang="ts">
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import MapIcon from '@lucide/svelte/icons/map';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import Layers from '@lucide/svelte/icons/layers';
	import ListChecks from '@lucide/svelte/icons/list-checks';
	import ChartLine from '@lucide/svelte/icons/chart-line';
	import FileStack from '@lucide/svelte/icons/file-stack';
	import Settings from '@lucide/svelte/icons/settings';
	import MessagesSquare from '@lucide/svelte/icons/messages-square';
	import Command from '@lucide/svelte/icons/command';
	import Share2 from '@lucide/svelte/icons/share-2';
	import Button from '#lib/dx/Button.svelte';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import AgentBanner from '#lib/components/AgentBanner.svelte';
	import CourseSwitcher from '#lib/components/CourseSwitcher.svelte';
	import Dock from '#lib/components/dock/Dock.svelte';
	import QuizSheet from '#lib/components/QuizSheet.svelte';
	import NewChatSheet from '#lib/components/dock/NewChatSheet.svelte';
	import HowLong from '#lib/components/crunch/HowLong.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import { live } from '#lib/api/events.svelte.ts';
	import { nextStep, startPriming } from '#lib/actions.ts';
	import { PRIME_KEY } from '#lib/priming.ts';
	import { countdown, minutes } from '#lib/format.ts';
	import { ui } from '#lib/ui.svelte.ts';

	/** The course shell: top bar with the one Begin, the section nav, the screen, and the agent dock. */
	let { children }: { children: Snippet } = $props();

	const id = $derived(page.params.id ?? '');
	const store = $derived(live.course(id));
	const g = $derived(store.graph.value!);
	const when = $derived(countdown(g.course.examAt));
	const today = $derived(store.plan.value?.days[0]);
	const todayMin = $derived(today?.items.reduce((s, i) => s + (i.done ? 0 : i.minutes), 0));
	const step = $derived(nextStep(store));

	const NAV = [
		{ href: '', label: 'Map', icon: MapIcon },
		{ href: '/plan', label: 'Plan', icon: CalendarDays },
		{ href: '/review', label: 'Review', icon: Layers },
		{ href: '/quizzes', label: 'Quizzes', icon: ListChecks },
		{ href: '/insights', label: 'Insights', icon: ChartLine },
		{ href: '/sources', label: 'Sources', icon: FileStack },
		{ href: '/settings', label: 'Settings', icon: Settings }
	] as const;
	const here = $derived(page.url.pathname.replace(`/c/${id}`, ''));

	function key(e: KeyboardEvent) {
		const t = e.target as HTMLElement | null;
		const typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
		if (typing || e.ctrlKey || e.metaKey) return;
		if (e.key === '/') {
			e.preventDefault();
			ui.dockOpen = true;
			ui.dockLayer = true;
			ui.focusComposer++;
		} else if (e.key.toUpperCase() === PRIME_KEY && !e.shiftKey && !e.altKey && !e.defaultPrevented && g.units.length && !document.querySelector('[aria-modal="true"]')) {
			// find what you know (or resume it, or check again) from any screen of the course, unless a sheet is open
			e.preventDefault();
			void startPriming(store);
		}
	}
</script>

<svelte:window onkeydown={key} />

<div class="shell" class:docked={ui.dockOpen} style:--dock={`${ui.dockWidth}px`}>
	<header class="top dx-pane">
		<CourseSwitcher current={g.course} />
		<div class="exam">
			<span class="dx-label">{g.course.examAt === null ? 'Open-ended' : g.course.examLabel}</span>
			<span class="when">
				<span class="words">{g.course.examAt === null ? 'keeping it fresh' : when.words}</span>
				{#if when.days !== null && when.days >= 0}<strong class="phone num">{when.days === 0 ? 'Today' : `${when.days} ${when.days === 1 ? 'day' : 'days'}`}</strong>{/if}
			</span>
		</div>
		<div class="today">
			<span class="dx-label">Today</span>
			<span class="num">{todayMin === undefined ? '…' : todayMin === 0 ? 'done' : minutes(todayMin)}</span>
		</div>
		<span class="grow"></span>
		<button type="button" class="dx-icon wide-only" title="Go to or do (Ctrl K)" aria-label="Open the command palette" onclick={() => (ui.palette = true)}><Command /></button>
		<button
			type="button"
			class="dx-icon share wide-only"
			title={g.course.share ? (g.course.share.stale ? 'Share: changed since the last publish' : 'Share: published') : 'Share this course'}
			aria-label={g.course.share?.stale ? 'Share this course (changed since the last publish)' : 'Share this course'}
			onclick={() => (ui.share = id)}
			><Share2 />{#if g.course.share?.stale}<span class="pending" aria-hidden="true"></span>{/if}</button
		>
		{#if step}
			<Button variant="primary" onclick={step.run} title={`${step.label}: ${step.detail}`}>
				<span class="begin">Begin</span><span class="step">{step.label}<span class="detail">&nbsp;·&nbsp;{step.detail}</span></span>
			</Button>
		{/if}
		<button
			type="button"
			class="dx-icon"
			aria-label={ui.dockOpen ? 'Hide the agent dock' : 'Show the agent dock'}
			aria-pressed={ui.dockOpen}
			title="Agent dock (/ to type)"
			onclick={() => {
				const phone = matchMedia('(max-width: 760px)').matches;
				if (phone) {
					ui.dockOpen = true;
					ui.dockLayer = true;
				} else ui.dockOpen = !ui.dockOpen;
				ui.saveDock();
			}}><MessagesSquare /></button
		>
	</header>

	<nav class="nav dx-pane" aria-label="Course">
		{#each NAV as n (n.label)}
			{@const on = n.href === '' ? here === '' || here === '/' : here.startsWith(n.href)}
			<a href={`/c/${id}${n.href}`} class:on aria-current={on ? 'page' : undefined} title={n.label}>
				{#if on}<DitherFill ramp="left" from={-0.3} to={0.45} cell={2} colors={[ink.accent]} />{/if}
				<n.icon aria-hidden="true" />
				<span>{n.label}</span>
			</a>
		{/each}
	</nav>

	<main class="main">
		<div class="banner"><AgentBanner /></div>
		<div class="screen">{@render children()}</div>
	</main>

	<Dock {store} />
</div>

{#if ui.quizSheet && ui.quizSheet.courseId === id}<QuizSheet {store} />{/if}
{#if ui.newChat && ui.newChat.courseId === id}<NewChatSheet {store} />{/if}
{#if ui.howLong === id}<HowLong {store} />{/if}

<style>
	.shell {
		--nav: 168px;
		block-size: 100dvh;
		display: grid;
		grid-template-columns: var(--nav) minmax(0, 1fr) 0;
		grid-template-rows: auto minmax(0, 1fr);
		grid-template-areas:
			'top top top'
			'nav main dock';
		gap: var(--dx-gap);
		padding: var(--dx-gap);
	}
	.shell.docked {
		grid-template-columns: var(--nav) minmax(0, 1fr) var(--dock);
	}
	.top {
		grid-area: top;
		display: flex;
		align-items: center;
		gap: 18px;
		min-block-size: 52px;
		padding: 0 8px 0 6px;
		min-inline-size: 0;
	}
	.exam,
	.today {
		display: grid;
		line-height: 1.25;
		min-inline-size: 0;
	}
	.when {
		display: flex;
		align-items: baseline;
		gap: 8px;
		font-size: 13.5px;
		white-space: nowrap;
		overflow: hidden;
	}
	.phone {
		display: none;
		font-weight: 600;
		color: var(--dx-accent-ink);
	}
	.words {
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.today .num {
		font-size: 13.5px;
	}
	.share {
		position: relative;
	}
	.pending {
		position: absolute;
		inset-block-start: 8px;
		inset-inline-end: 8px;
		inline-size: 5px;
		block-size: 5px;
		background: var(--dx-accent-ink);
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
	.nav {
		grid-area: nav;
		display: flex;
		flex-direction: column;
		padding: 6px;
		gap: 2px;
	}
	.nav a {
		position: relative;
		isolation: isolate;
		display: flex;
		align-items: center;
		gap: 10px;
		min-block-size: 36px;
		padding: 0 10px;
		color: var(--dx-ink-2);
		font-size: 13.5px;
		text-decoration: none;
	}
	.nav a > :not(:global(canvas)) {
		position: relative;
	}
	.nav a:hover {
		color: var(--dx-ink);
		background: var(--dx-line);
		text-decoration: none;
	}
	.nav a.on {
		color: var(--dx-ink);
	}
	.nav :global(svg) {
		inline-size: 16px;
		block-size: 16px;
		flex: none;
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
	@media (max-width: 1280px) {
		.shell {
			--nav: 52px;
		}
		.nav a span {
			position: absolute;
			inline-size: 1px;
			block-size: 1px;
			overflow: hidden;
			clip: rect(0 0 0 0);
		}
		.nav a {
			justify-content: center;
			padding: 0;
		}
		.detail {
			display: none;
		}
	}
	@media (max-width: 430px) {
		/* a long step ("Find what you know") must not push the course name into the countdown */
		.step {
			display: inline-block;
			max-inline-size: 11ch;
			overflow: hidden;
			text-overflow: ellipsis;
			white-space: nowrap;
			vertical-align: bottom;
		}
	}
	@media (max-width: 1000px) {
		.today {
			display: none;
		}
	}
	@media (max-width: 760px) {
		.shell,
		.shell.docked {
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
			gap: 10px;
			border-inline: 0;
			border-block-start: 0;
			padding: 0 4px 0 2px;
			min-block-size: 52px;
		}
		.exam .dx-label,
		.words,
		.wide-only {
			display: none;
		}
		.phone {
			display: inline;
		}
		.nav {
			flex-direction: row;
			justify-content: space-between;
			padding: 0 2px env(safe-area-inset-bottom);
			border-inline: 0;
			border-block-end: 0;
		}
		.nav a {
			flex: 1;
			min-block-size: 52px;
		}
		.main {
			padding: 6px;
		}
	}
</style>
