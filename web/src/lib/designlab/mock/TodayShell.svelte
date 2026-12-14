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
	import Command from '@lucide/svelte/icons/command';
	import Share2 from '@lucide/svelte/icons/share-2';
	import ChevronsUpDown from '@lucide/svelte/icons/chevrons-up-down';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import Plus from '@lucide/svelte/icons/plus';
	import PanelRightClose from '@lucide/svelte/icons/panel-right-close';
	import Send from '@lucide/svelte/icons/send-horizontal';
	import Button from '#lib/dx/Button.svelte';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { cssVars, ink } from '#lib/dx/theme.svelte.ts';
	import ChatList from '#lib/components/dock/ChatList.svelte';
	import type { Chat } from '#lib/api/bindings.ts';
	import FieldFill from './FieldFill.svelte';
	import TodayMap from './TodayMap.svelte';
	import { CHAT, CHATS, COURSE } from './data.ts';

	/**
	 * CRAM's course shell today, static (routes/c/[id]/(shell)/+layout.svelte at 1440 wide): the top pane, the 168px
	 * nav pane with the dithered current row, the screen, and the agent dock (dock/Dock.svelte: chat tree over the
	 * open ChatView) at its default 420px, on the dithered field. `children` is the screen; the Map by default. `log`
	 * replaces the open chat's messages (default: CHAT); `thread` replaces the chat tree and the open chat's head
	 * (e.g. a working Builder chat); `headEnd` sits at the far end of the open chat's head (e.g. a mode chip). `code`
	 * replaces the course code in the switcher (default: COURSE.code).
	 */
	let {
		dock = true,
		active = 'map',
		children,
		log,
		headEnd,
		thread,
		code = COURSE.code
	}: {
		dock?: boolean;
		active?: string;
		children?: Snippet;
		log?: Snippet;
		headEnd?: Snippet;
		thread?: { chats: Chat[]; open: string; role: string; title: string; unit?: string | null; placeholder?: string };
		code?: string;
	} = $props();

	const NAV = [
		{ id: 'map', label: 'Map', icon: MapIcon },
		{ id: 'plan', label: 'Plan', icon: CalendarDays },
		{ id: 'review', label: 'Review', icon: Layers },
		{ id: 'quizzes', label: 'Quizzes', icon: ListChecks },
		{ id: 'insights', label: 'Insights', icon: ChartLine },
		{ id: 'sources', label: 'Sources', icon: FileStack },
		{ id: 'settings', label: 'Settings', icon: Settings }
	] as const;
	const [examLabel, examDate] = COURSE.exam.split(' · ');
	const chats: Chat[] = CHATS.map((c, i) => ({
		id: c.id,
		courseId: COURSE.id,
		title: c.title,
		role: c.unit ? 'tutor' : 'guide',
		unitIds: [],
		parentId: null,
		excerpt: '',
		branchMessageId: null,
		effort: 'normal',
		status: 'idle',
		error: '',
		createdAt: CHATS.length - i,
		updatedAt: CHATS.length - i
	}));
	const open = CHATS.find((c) => c.active)!;
	const tree = $derived(thread?.chats ?? chats);
	const head = $derived(thread ?? { open: open.id, role: 'Tutor', title: open.title, unit: open.unit, placeholder: 'Message the tutor' });
</script>

<div class="dx today" style={cssVars()}>
	<FieldFill />
	<div class="shell" class:docked={dock}>
		<header class="top dx-pane">
			<div class="switch">
				<span class="trigger"><span class="dx-pixel title">{code}</span><ChevronsUpDown size={14} aria-hidden="true" /></span>
			</div>
			<div class="exam">
				<span class="dx-label">{examLabel}</span>
				<span class="when"><span class="words">{examDate} · {COURSE.daysLeft} days</span></span>
			</div>
			<div class="today-min">
				<span class="dx-label">Today</span>
				<span class="num">{COURSE.todayMin} min</span>
			</div>
			<span class="grow"></span>
			<span class="dx-icon"><Command /></span>
			<span class="dx-icon"><Share2 /></span>
			<Button variant="primary"><span class="begin">Begin</span><span class="step">Review<span>&nbsp;·&nbsp;{COURSE.due} due</span></span></Button>
			<span class="dx-icon" aria-pressed={dock}><MessagesSquare /></span>
		</header>

		<nav class="nav dx-pane" aria-label="Course">
			{#each NAV as n (n.id)}
				<span class="link" class:on={n.id === active}>
					{#if n.id === active}<DitherFill ramp="left" from={-0.3} to={0.45} cell={2} colors={[ink.accent]} />{/if}
					<n.icon aria-hidden="true" />
					<span>{n.label}</span>
				</span>
			{/each}
		</nav>

		<main class="main">
			<div class="screen">
				{#if children}{@render children()}{:else}<TodayMap />{/if}
			</div>
		</main>

		{#if dock}
			<aside class="dock dx-pane" aria-label="Agents">
				<header class="bar">
					<span class="list-toggle"><span class="dx-label">Chats</span><span class="count dx-label num">{tree.length}</span><ChevronDown size={14} aria-hidden="true" /></span>
					<span class="grow"></span>
					<Button variant="quiet">{#snippet icon()}<Plus />{/snippet}New chat</Button>
					<span class="dx-icon"><PanelRightClose /></span>
				</header>
				<div class="tree"><ChatList chats={tree} active={head.open} onpick={() => {}} /></div>
				<section class="chat">
					<header class="head">
						<div class="meta">
							<span class="dx-chip">{head.role}</span>
							<h3 class="chat-title">{head.title}</h3>
							{#if headEnd}<span class="head-end">{@render headEnd()}</span>{/if}
						</div>
						{#if head.unit}<p class="units dx-label"><a href="#map">{head.unit}</a></p>{/if}
					</header>
					<div class="log">
						{#if log}
							{@render log()}
						{:else}
							{#each CHAT as m, i (i)}
								<article class="msg">
									{#if m.who === 'you'}<div class="you dx-pane"><p>{m.text}</p></div>{:else}<div class="agent"><p>{m.text}</p></div>{/if}
								</article>
							{/each}
						{/if}
					</div>
					<div class="compose">
						<div class="field">
							<span class="placeholder">{head.placeholder ?? `Message the ${head.role.toLowerCase()}`}</span>
							<span class="dx-icon"><Send /></span>
						</div>
						<p class="dx-label keys"><kbd>enter</kbd> send · <kbd>shift enter</kbd> new line · select text to branch</p>
					</div>
				</section>
			</aside>
		{/if}
	</div>
</div>

<style>
	.today {
		position: relative;
		overflow: hidden;
		background: var(--dx-ground);
	}
	.shell {
		--nav: 168px;
		position: relative;
		z-index: 1;
		block-size: 100%;
		display: grid;
		grid-template-columns: var(--nav) minmax(0, 1fr);
		grid-template-rows: auto minmax(0, 1fr);
		grid-template-areas:
			'top top'
			'nav main';
		gap: var(--dx-gap);
		padding: var(--dx-gap);
	}
	.shell.docked {
		grid-template-columns: var(--nav) minmax(0, 1fr) 420px;
		grid-template-areas:
			'top top top'
			'nav main dock';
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
	/* CourseSwitcher's closed trigger */
	.trigger {
		display: flex;
		align-items: center;
		gap: 8px;
		min-block-size: 40px;
		padding: 0 10px;
		border: 1px solid transparent;
		color: var(--dx-ink);
	}
	.trigger :global(svg) {
		color: var(--dx-ink-3);
		flex: none;
	}
	.title {
		font-size: 20px;
		white-space: nowrap;
	}
	.exam,
	.today-min {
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
	.today-min .num {
		font-size: 13.5px;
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
	.link {
		position: relative;
		isolation: isolate;
		display: flex;
		align-items: center;
		gap: 10px;
		min-block-size: 36px;
		padding: 0 10px;
		color: var(--dx-ink-2);
		font-size: 13.5px;
	}
	.link > :not(:global(canvas)) {
		position: relative;
	}
	.link.on {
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
	.screen {
		flex: 1;
		min-block-size: 0;
		position: relative;
	}

	/* dock/Dock.svelte */
	.dock {
		grid-area: dock;
		display: grid;
		grid-template-rows: auto auto minmax(0, 1fr);
		min-block-size: 0;
		min-inline-size: 0;
	}
	.bar {
		display: flex;
		align-items: center;
		gap: 4px;
		padding: 4px 4px 4px 6px;
		border-block-end: 1px solid var(--dx-line);
	}
	.list-toggle {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		min-block-size: var(--dx-tap);
		padding: 0 8px;
		color: var(--dx-ink-3);
	}
	.count {
		color: var(--dx-ink-2);
	}
	.tree {
		max-block-size: 200px;
		overflow: hidden;
		border-block-end: 1px solid var(--dx-line);
	}

	/* dock/ChatView.svelte */
	.chat {
		display: grid;
		grid-template-rows: auto minmax(0, 1fr) auto;
		min-block-size: 0;
	}
	.head {
		display: grid;
		gap: 6px;
		padding: 10px 14px;
		border-block-end: 1px solid var(--dx-line);
	}
	.meta {
		display: flex;
		align-items: center;
		gap: 10px;
		min-inline-size: 0;
	}
	.chat-title {
		font-size: 14px;
		font-weight: 600;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.head-end {
		position: relative;
		z-index: 2;
		flex: none;
		margin-inline-start: auto;
	}
	.log {
		overflow: hidden;
		padding: 14px 14px 8px;
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		gap: 12px;
		font-size: 14.5px;
		line-height: 1.55;
	}
	.msg {
		display: grid;
		gap: 6px;
	}
	.you {
		padding: 8px 12px;
		background: var(--dx-sunk);
		color: var(--dx-ink-2);
		margin-inline-start: 12%;
	}
	.agent {
		color: var(--dx-ink);
	}
	.compose {
		display: grid;
		gap: 6px;
		padding: 10px;
		border-block-start: 1px solid var(--dx-line);
	}
	.field {
		display: flex;
		align-items: flex-end;
		gap: 4px;
		padding: 4px 4px 4px 12px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-sunk);
	}
	.placeholder {
		flex: 1;
		min-block-size: 32px;
		padding: 6px 0;
		color: var(--dx-ink-3);
	}
	.keys {
		padding-inline: 2px;
	}
</style>
