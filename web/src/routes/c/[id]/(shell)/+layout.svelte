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
	import Play from '@lucide/svelte/icons/play';
	import UserRound from '@lucide/svelte/icons/user-round';
	import PanelLeftClose from '@lucide/svelte/icons/panel-left-close';
	import PanelLeftOpen from '@lucide/svelte/icons/panel-left-open';
	import { onMount } from 'svelte';
	import Button from '#lib/dx/Button.svelte';
	import { dissolve } from '#lib/dx/dither.ts';
	import AgentBanner from '#lib/components/AgentBanner.svelte';
	import CourseSwitcher from '#lib/components/CourseSwitcher.svelte';
	import QuizSheet from '#lib/components/QuizSheet.svelte';
	import NewChatSheet from '#lib/components/dock/NewChatSheet.svelte';
	import HowLong from '#lib/components/crunch/HowLong.svelte';
	import WhatsNextSheet from '#lib/components/WhatsNextSheet.svelte';
	import { live } from '#lib/api/events.svelte.ts';
	import { playStep, startPriming } from '#lib/actions.ts';
	import { PRIME_KEY } from '#lib/priming.ts';
	import { countdown, minutes } from '#lib/format.ts';
	import { ui } from '#lib/ui.svelte.ts';
	import { account, initials } from '#lib/account.svelte.ts';

	/**
	 * The course shell: one sidebar down the left (the wordmark, the course, the play button, the sections grouped with
	 * counts, and Search and Share at the foot) and the screen filling the rest. The sidebar folds to an icon strip on
	 * narrower screens; on phones a slim top row holds the course and the play button, and the sections move to a tab
	 * bar at the bottom, the rest of them behind More. The play button Continues what the learner was last on while it
	 * is unfinished, else Begins today's next step.
	 */
	let { children }: { children: Snippet } = $props();

	const id = $derived(page.params.id ?? '');
	const store = $derived(live.course(id));
	const g = $derived(store.graph.value!);
	const when = $derived(countdown(g.course.examAt));
	const today = $derived(store.plan.value?.days[0]);
	const todayMin = $derived(today?.items.reduce((s, i) => s + (i.done ? 0 : i.minutes), 0));
	const sub = $derived(
		[
			g.course.quick && g.course.examAt === null
				? 'Quick cram'
				: g.course.examAt === null
					? 'Open-ended'
					: when.days !== null && when.days >= 0
						? `${g.course.examLabel || 'Exam'} ${when.days === 0 ? 'today' : `in ${when.days} ${when.days === 1 ? 'day' : 'days'}`}`
						: when.words,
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
	// what is on screen now, so Continue never points at it: the Tutor's chat, or the cram session
	const onScreen = $derived(here.startsWith('/tutor') ? ui.activeChat(id) : here.startsWith('/cram') ? 'cram' : null);
	const play = $derived(playStep(store, onScreen));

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

	/**
	 * The profile behind the round button at the top of the sidebar: your face (`account.who`: the photo uploaded here,
	 * else Google's, else initials), opening your profile; with no profile, a person that leads to sign-in.
	 */
	void account.load();
	const profile = $derived.by((): { href: string; name: string; initials: string; picture: string } => {
		const who = account.who;
		if (!who) return { href: '/?signin=1', name: 'Sign in', initials: '', picture: '' };
		return { href: '/profile', name: who.name, initials: initials(who.name), picture: who.picture };
	});

	// the sidebar: full or an icon strip. `auto` folds it under 1140px; the collapse button (or `[`) picks for good.
	const RAIL_KEY = 'cram.rail';
	let railPick = $state<'auto' | 'open' | 'shut'>('auto');
	let narrow = $state(false);
	const strip = $derived(railPick === 'shut' || (railPick === 'auto' && narrow));
	onMount(() => {
		const saved = localStorage.getItem(RAIL_KEY);
		if (saved === 'open' || saved === 'shut') railPick = saved;
		const mq = matchMedia('(max-width: 1140px)');
		narrow = mq.matches;
		const on = () => (narrow = mq.matches);
		mq.addEventListener('change', on);
		return () => mq.removeEventListener('change', on);
	});
	function toggleRail() {
		railPick = strip ? 'open' : 'shut';
		localStorage.setItem(RAIL_KEY, railPick);
	}

	function key(e: KeyboardEvent) {
		const t = e.target as HTMLElement | null;
		const typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
		if (typing || e.ctrlKey || e.metaKey) return;
		if (e.key === '/') {
			e.preventDefault();
			ui.focusComposer++;
			ui.goTutor(id);
		} else if (e.key === '[' && !e.altKey && !matchMedia('(max-width: 760px)').matches) {
			e.preventDefault();
			toggleRail();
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

<div class="shell" class:tutor={tutorHere} class:strip>
	<header class="top dx-pane">
		<div class="start">
			<a href="/" class="brand dx-word" aria-label="cram! All courses" title="All courses">cram<span class="bang">!</span></a>
			<CourseSwitcher current={g.course} {sub} />
		</div>
		{#if play}
			<Button variant="primary" onclick={play.step.run} title={play.title}>
				<span class="begin">{play.verb}</span><span class="step">{play.step.label}</span>
			</Button>
		{/if}
	</header>

	<aside class="rail dx-pane">
		<div class="head">
			<a href="/" class="brand dx-word" aria-label="cram! All courses" title="All courses">cram<span class="bang">!</span></a>
			<div class="tools">
				<button type="button" class="tool" title="Go to or do (Ctrl K)" aria-label="Open the command palette" onclick={() => (ui.palette = true)}><Search aria-hidden="true" /></button>
				<button
					type="button"
					class="tool"
					title={g.course.share ? (g.course.share.stale ? 'Share: changed since the last publish' : 'Share: published') : 'Share this course'}
					aria-label={g.course.share?.stale ? 'Share this course (changed since the last publish)' : 'Share this course'}
					onclick={() => (ui.share = id)}
					><Share2 aria-hidden="true" />{#if g.course.share?.stale}<span class="pending" aria-hidden="true"></span>{/if}</button
				>
				<!-- profile: the signed-in person's round button; opens their profile -->
				<a href={profile.href} class="me" title={profile.name} aria-label={profile.name}
					>{#if profile.picture}<img src={profile.picture} alt="" referrerpolicy="no-referrer" />{:else if profile.initials}{profile.initials}{:else}<UserRound aria-hidden="true" />{/if}</a
				>
			</div>
		</div>
		<CourseSwitcher current={g.course} {sub} side compact={strip} />
		{#if play}
			<div class="go">
				<Button variant="primary" wide onclick={play.step.run} title={play.title} aria-label={`${play.verb}: ${play.step.label}`}>
					{#snippet icon()}<Play aria-hidden="true" />{/snippet}
					<span class="go-text">
						<span class="go-line"><span class="begin">{play.verb}</span>{play.verb === 'Continue' ? ' · ' : ' '}{play.step.label}</span>
						<span class="go-detail">{play.step.detail}</span>
					</span>
				</Button>
			</div>
		{/if}
		<nav class="places" aria-label="Course">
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
		<div class="foot">
			<button type="button" class="place" title={strip ? 'Expand the sidebar ([)' : 'Collapse the sidebar ([)'} aria-label={strip ? 'Expand the sidebar' : 'Collapse the sidebar'} aria-expanded={!strip} onclick={toggleRail}>
				{#if strip}<PanelLeftOpen aria-hidden="true" />{:else}<PanelLeftClose aria-hidden="true" />{/if}<span class="label">Collapse</span>
			</button>
		</div>
	</aside>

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
{#if ui.whatsNext === id}<WhatsNextSheet {store} />{/if}

<style>
	.shell {
		block-size: 100dvh;
		display: grid;
		--rail: 220px;
		grid-template-columns: var(--rail) minmax(0, 1fr);
		grid-template-rows: minmax(0, 1fr);
		grid-template-areas: 'rail main';
		gap: var(--dx-gap);
		padding: var(--dx-gap);
	}
	.top {
		display: none;
	}
	.brand {
		flex: none;
		font-size: 22px;
		color: var(--dx-ink);
		text-decoration: none;
	}
	.brand:hover {
		text-decoration: none;
	}
	.rail {
		grid-area: rail;
		display: flex;
		flex-direction: column;
		gap: 12px;
		padding: 12px 8px 8px;
		min-block-size: 0;
	}
	.head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 4px;
		padding-inline-start: 10px;
	}
	.tools {
		display: flex;
		align-items: center;
		gap: 2px;
	}
	.tool,
	.me {
		position: relative;
		display: grid;
		place-items: center;
		inline-size: 32px;
		block-size: 32px;
		padding: 0;
		background: none;
		border: 0;
		border-radius: 999px;
		color: var(--dx-ink-2);
		cursor: pointer;
		text-decoration: none;
	}
	.tool:hover,
	.me:hover {
		color: var(--dx-ink);
		background: var(--dx-line);
		text-decoration: none;
	}
	.tool :global(svg),
	.me :global(svg) {
		inline-size: 16px;
		block-size: 16px;
	}
	.me {
		background: var(--dx-line);
		font-size: 11px;
		font-weight: 700;
		color: var(--dx-ink);
	}
	.me img {
		inline-size: 100%;
		block-size: 100%;
		border-radius: inherit;
		object-fit: cover;
	}
	.go :global(.btn) {
		min-block-size: 46px;
		justify-content: flex-start;
		padding-block: 6px;
	}
	.go :global(.in) {
		min-inline-size: 0;
		text-align: start;
	}
	.go-text {
		display: grid;
		min-inline-size: 0;
		line-height: 1.25;
	}
	.go-detail {
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	/* "Continue · Tutor: Partial derivatives" may take two lines */
	.go-line {
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		overflow: hidden;
		white-space: normal;
		overflow-wrap: break-word;
		font-size: 13.5px;
	}
	.go-detail {
		font-size: 11.5px;
		opacity: 0.75;
	}
	.places {
		flex: 1 1 auto;
		min-block-size: 0;
		overflow-y: auto;
		display: flex;
		flex-direction: column;
		gap: 14px;
	}
	.foot {
		margin-block-start: auto;
		display: grid;
		gap: 2px;
		padding-block-start: 8px;
		border-block-start: 1px solid var(--dx-line);
	}
	.group {
		display: grid;
		gap: 2px;
	}
	.group-label {
		padding: 0 10px 4px;
	}
	.place {
		position: relative;
		display: flex;
		align-items: center;
		gap: 10px;
		min-block-size: 36px;
		padding: 0 10px;
		background: none;
		border: 0;
		border-radius: 8px;
		color: var(--dx-ink-2);
		font: inherit;
		font-size: 14px;
		text-align: start;
		text-decoration: none;
		white-space: nowrap;
		cursor: pointer;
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
		font: inherit;
		font-size: 12px;
		font-weight: 500;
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
	/* folded (under 1140px unless picked, or by hand): the rail floats over the screen as a rounded icon dock, the
	   screen takes the whole width (left padding keeps it clear of the dock); names stay as tooltips */
	.shell.strip {
		grid-template-columns: minmax(0, 1fr);
		grid-template-areas: 'main';
	}
	.shell.strip .main {
		padding-inline-start: 68px;
	}
	.strip .rail {
		position: fixed;
		z-index: 30;
		inset-block-start: 50%;
		inset-inline-start: 10px;
		translate: 0 -50%;
		inline-size: 52px;
		max-block-size: calc(100dvh - 20px);
		overflow-y: auto;
		padding: 10px 6px;
		gap: 8px;
		align-items: stretch;
		border-radius: 18px;
		background: color-mix(in oklch, var(--dx-pane-solid) 88%, transparent);
		backdrop-filter: blur(14px) saturate(140%);
		box-shadow: 0 18px 48px -12px oklch(0 0 0 / 0.6);
	}
	.strip .head {
		flex-direction: column;
		gap: 6px;
		padding: 0;
	}
	.strip .tools {
		flex-direction: column;
	}
	.strip .rail .brand {
		padding: 0;
		text-align: center;
		font-size: 0;
	}
	.strip .rail .brand .bang {
		font-size: 22px;
	}
	.strip .rail .brand::before {
		content: 'c';
		font-size: 22px;
	}
	.strip .group-label,
	.strip .count,
	.strip .go-text {
		display: none;
	}
	.strip .go :global(.btn) {
		justify-content: center;
		padding: 0;
		min-block-size: 40px;
	}
	.strip .place {
		justify-content: center;
		padding: 0;
	}
	.strip .place .label {
		position: absolute;
		inline-size: 1px;
		block-size: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
	}

	@media (max-width: 760px) {
		/* `.strip` (the folded rail) is on at this width too; the phone layout overrides it */
		.shell,
		.shell.strip {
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
			grid-area: top;
			display: flex;
			align-items: center;
			justify-content: space-between;
			gap: 6px;
			border-inline: 0;
			border-block-start: 0;
			padding: 0 6px 0 10px;
			min-block-size: 52px;
		}
		.start {
			flex: 1;
			display: flex;
			align-items: center;
			gap: 6px;
			min-inline-size: 0;
		}
		.brand {
			display: inline;
			font-size: 20px;
		}
		.rail {
			display: none;
		}
		.main,
		.shell.strip .main {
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
