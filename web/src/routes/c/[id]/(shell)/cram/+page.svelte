<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import SkipForward from '@lucide/svelte/icons/skip-forward';
	import Square from '@lucide/svelte/icons/square';
	import Play from '@lucide/svelte/icons/play';
	import MessagesSquare from '@lucide/svelte/icons/messages-square';
	import ScrollText from '@lucide/svelte/icons/scroll-text';
	import Layers from '@lucide/svelte/icons/layers';
	import FileCheck from '@lucide/svelte/icons/file-check';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import Button from '#lib/dx/Button.svelte';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import Loader from '#lib/dx/Loader.svelte';
	import Meter from '#lib/dx/Meter.svelte';
	import { dissolve } from '#lib/dx/dither.ts';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import { KIND_ICON } from '#lib/components/crunch/kinds.ts';
	import { api } from '#lib/api/client.ts';
	import { live, message } from '#lib/api/events.svelte.ts';
	import type { CramBlock, CramSession } from '#lib/api/bindings.ts';
	import { openBlock, startBlock } from '#lib/actions.ts';
	import { activeIndex, isOpenCram, nextIndex, teaches } from '#lib/crunch.ts';
	import { DEPTH_ABOUT, DEPTH_LABEL, PLAN_KIND_LABEL, isCrunch } from '#lib/model.ts';
	import { MIN, minutes, time } from '#lib/format.ts';
	import { ui } from '#lib/ui.svelte.ts';
	import { untrack } from 'svelte';
	import { comfort } from '#lib/comfort/comfort.svelte.ts';
	import { bursts } from '#lib/comfort/bursts.svelte.ts';
	import { pieceAt, slice } from '#lib/comfort/bursts.ts';

	/**
	 * The cram session (docs/crunch.md § 8): the blocks Begin planned as a timeline, the active one on the stage with
	 * its timer. Done moves on, Skip leaves a block for the plan, breaks count down quietly, the end is a recap. The
	 * server holds the session, so a reload picks up here. Comfort settings: Short bursts show which 10-minute piece
	 * this is and break between pieces; Calm mode drops every clock (the block's timer, the break's countdown, the
	 * times of day); Focus mode leaves only the block on the stage, with Show everything (Esc) the way out.
	 */
	const store = $derived(live.course(page.params.id ?? ''));
	const g = $derived(store.graph.value!);
	const res = $derived(store.cram);
	const s = $derived(res.value ?? null);
	const open = $derived(isOpenCram(s));
	const ai = $derived(s ? activeIndex(s) : -1);
	const ni = $derived(s ? nextIndex(s) : -1);
	// a stopped session keeps its last block marked active; it ends on the recap all the same
	const active = $derived(s && s.finishedAt === null && ai >= 0 ? s.blocks[ai] : null);
	const upcoming = $derived(s && ni >= 0 ? s.blocks[ni] : null);

	let now = $state(Date.now());
	$effect(() => {
		const t = setInterval(() => (now = Date.now()), 1000);
		return () => clearInterval(t);
	});

	const elapsed = $derived(active?.startedAt ? Math.max(0, now - active.startedAt) : 0);
	const budget = $derived((active?.minutes ?? 0) * MIN);
	const over = $derived(active !== null && elapsed > budget);
	const breakLeft = $derived(active?.kind === 'break' ? Math.max(0, budget - elapsed) : 0);
	const plannedMin = $derived(s ? s.blocks.reduce((m, b) => m + (b.status === 'skipped' ? 0 : b.minutes), 0) : 0);
	const endsAbout = $derived(s ? s.startedAt + plannedMin * MIN : 0);
	const chat = $derived(active?.chatId ? g.chats.find((c) => c.id === active.chatId) : undefined);

	// ── comfort ──
	const focusKey = $derived(s ? `cram:${s.id}` : '');
	const focused = $derived(open && comfort.focusing(focusKey));
	const pieces = $derived(comfort.shortBursts && s ? slice(s.blocks) : []);
	const studied = $derived(
		s ? s.blocks.reduce((m, b) => m + (b.status === 'done' && b.kind !== 'break' ? b.minutes : 0), 0) + (active && active.kind !== 'break' ? Math.min(active.minutes, elapsed / MIN) : 0) : 0
	);
	const piece = $derived(pieceAt(pieces, studied));
	// Short bursts: a block counts as study; ten minutes of it is a break, at once (the session is the pacing); a
	// planned break is a break already, so the next piece starts fresh after it
	$effect(() => {
		if (comfort.shortBursts && active && active.kind !== 'break') return bursts.study();
	});
	$effect(() => {
		void now;
		if (comfort.shortBursts && active && active.kind !== 'break') untrack(() => bursts.stop());
	});
	$effect(() => {
		if (comfort.shortBursts && active?.kind === 'break') untrack(() => bursts.back());
	});

	function clockText(ms: number): string {
		const sec = Math.floor(ms / 1000);
		const h = Math.floor(sec / 3600);
		const m = Math.floor((sec % 3600) / 60);
		const r = sec % 60;
		return h ? `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}` : `${m}:${String(r).padStart(2, '0')}`;
	}

	let busy = $state<'done' | 'skip' | 'stop' | 'start' | null>(null);
	async function step(kind: 'done' | 'skip', i: number) {
		if (!s || busy) return;
		busy = kind;
		try {
			const n = kind === 'done' ? await api.doneBlock(s.id, i) : await api.skipBlock(s.id, i);
			store.setCram(n);
			// one obvious next step: the next block starts on its own; the session ends when nothing is left
			const j = nextIndex(n);
			if (j >= 0 && n.finishedAt === null) await startBlock(store, n, j);
			void store.plan.load();
		} catch (e) {
			ui.say(`Couldn’t ${kind === 'done' ? 'mark it done' : 'skip it'}: ${message(e)}`);
		} finally {
			busy = null;
		}
	}
	async function begin(i: number) {
		if (!s || busy) return;
		busy = 'start';
		await startBlock(store, s, i);
		busy = null;
	}
	let confirmStop = $state(false);
	async function stop() {
		if (!s || busy) return;
		busy = 'stop';
		try {
			store.setCram(await api.stopCram(s.id));
			confirmStop = false;
			void store.plan.load();
		} catch (e) {
			ui.say(`Couldn’t stop the session: ${message(e)}`);
		} finally {
			busy = null;
		}
	}

	type Go = { label: string; icon: typeof Play };
	function goFor(b: CramBlock): Go | null {
		if (teaches(b)) return { label: chat?.status === 'working' ? 'Open the tutor (writing)' : 'Open the tutor', icon: MessagesSquare };
		switch (b.kind) {
			case 'review':
			case 'recap':
			case 'warmup':
			case 'consolidate':
				return { label: 'Start recall', icon: Layers };
			case 'lastLook':
				return { label: 'Open the cram sheet', icon: ScrollText };
			case 'miniMock':
			case 'mock':
			case 'checkpoint':
				return { label: 'Set up the quiz', icon: FileCheck };
			default:
				return null;
		}
	}

	const WHAT: Partial<Record<CramBlock['kind'], string>> = {
		review: 'Cards ready to review, so nothing slips while you learn new things.',
		recap: 'Quick recall of what this session covered, while it is fresh.',
		warmup: 'Recall and a look at the cram sheet to wake it all up.',
		lastLook: 'The cram sheet first, then rapid recall. No new topics.',
		miniMock: 'A short mock over what you have covered. It shows what to fix tonight.',
		break: 'Stand up, drink some water, look at something far away.'
	};

	const doneCount = $derived(s ? s.blocks.filter((b) => b.status === 'done').length : 0);
	const skipped = $derived(s ? s.blocks.filter((b) => b.status === 'skipped') : []);
	const taught = $derived(s ? [...new Set(s.blocks.filter((b) => b.status === 'done' && b.unitId).map((b) => b.unitId!))] : []);
	const spent = $derived(s ? Math.round(((s.finishedAt ?? now) - s.startedAt) / MIN) : 0);
	const crunch = $derived(isCrunch(store.plan.value?.mode));
	const unitTitle = (id: string) => g.units.find((u) => u.id === id)?.title ?? 'A unit';

	function key(e: KeyboardEvent) {
		const t = e.target as HTMLElement | null;
		if (!active || !s || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('[aria-modal="true"]')) return;
		if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
		if (e.key === 'Escape' && focused) {
			e.preventDefault();
			comfort.leave(focusKey);
			return;
		}
		if (e.key === 'd') {
			e.preventDefault();
			void step('done', ai);
		} else if (e.key === 's') {
			e.preventDefault();
			void step('skip', ai);
		}
	}
</script>

<svelte:window onkeydown={key} />
<svelte:head><title>Session · {g.course.title}</title></svelte:head>

<section class="page dx-pane" class:focused>
	{#if res.error && res.value === undefined}
		<div class="dx-error" role="alert"><span>Couldn’t load the session: {res.error}</span><button type="button" class="dx-link" onclick={() => res.load()}>Try again</button></div>
	{:else if res.value === undefined}
		<Loader kind="breathe" size={18} label="Opening the session" />
	{:else if !s}
		<div class="empty">
			<h1 class="dx-title">No session running</h1>
			<p class="dx-soft">Begin asks how long you have and plans a session that fits.</p>
			<div class="row">
				<Button variant="primary" onclick={() => (ui.howLong = store.id)}>{#snippet icon()}<Play />{/snippet}Begin a session</Button>
				<a href={`/c/${store.id}/progress`}>Open the plan</a>
			</div>
		</div>
	{:else}
		<header class="head">
			<div class="titles">
				<h1 class="dx-title">{open ? 'Session' : 'Session done'}</h1>
				<p class="dx-label num">
					{minutes(s.minutes)}{#if !comfort.calm}{` · started ${time(s.startedAt)}`}{open ? ` · ends about ${time(endsAbout)}` : s.finishedAt ? ` · ended ${time(s.finishedAt)}` : ''}{/if}{#if piece && open}{` · burst ${piece.index + 1} of ${pieces.length}`}{/if}
				</p>
				{#if piece && open}
					<div class="burst" title="This short burst">
						<Meter value={piece.into / piece.minutes} label={`Short burst ${piece.index + 1} of ${pieces.length}`} />
						{#if !comfort.calm}<span class="dx-label num">{Math.floor(piece.into)} of {piece.minutes} min</span>{/if}
					</div>
				{/if}
			</div>
			{#if open}
				<div class="row">
					{#if focused}<Button variant="quiet" onclick={() => comfort.leave(focusKey)}>Show everything <kbd class="k">esc</kbd></Button>{/if}
					{#if confirmStop}
						<div class="row" transition:dissolve={{ duration: 140 }}>
							<span class="dx-hint">What’s left goes back into the plan.</span>
							<Button variant="secondary" busy={busy === 'stop'} onclick={stop}>Stop here</Button>
							<button type="button" class="dx-link" onclick={() => (confirmStop = false)}>Keep going</button>
						</div>
					{:else}
						<Button variant="quiet" onclick={() => (confirmStop = true)}>{#snippet icon()}<Square />{/snippet}Stop</Button>
					{/if}
				</div>
			{/if}
		</header>

		<div class="body">
			<ol class="timeline" aria-label="This session">
				{#each s.blocks as b, i (i)}
					{@const Icon = KIND_ICON[b.kind]}
					{@const status = b.status === 'active' && s.finishedAt !== null ? 'pending' : b.status}
					<li class="block {status} {b.kind}" aria-current={status === 'active' ? 'step' : undefined}>
						{#if status === 'active'}<span class="glow" aria-hidden="true"><DitherFill ramp="left" from={-0.7} to={0.15} cell={2} colors={[ink.accent]} opacity={0.7} /></span>{/if}
						<span class="mark" aria-hidden="true">{#if b.status === 'done'}<Check />{:else}<Icon />{/if}</span>
						<span class="what">
							<span class="t">{b.title}</span>
							<span class="dx-label">
								{PLAN_KIND_LABEL[b.kind]}{b.depth && b.kind !== 'onceOver' ? ` · ${DEPTH_LABEL[b.depth].toLowerCase()}` : ''}{b.status === 'skipped' ? ' · skipped' : b.status === 'done' ? ' · done' : ''}
							</span>
						</span>
						<span class="m dx-label num">{minutes(b.minutes)}</span>
					</li>
				{/each}
			</ol>

			<div class="stage">
				{#if active}
					{@const Icon = KIND_ICON[active.kind]}
					{@const go = goFor(active)}
					{#key ai}
						<article class="now" in:dissolve={{ duration: 220 }}>
							<p class="kind dx-label"><Icon aria-hidden="true" /> {PLAN_KIND_LABEL[active.kind]}{active.depth && active.kind !== 'onceOver' ? ` · ${DEPTH_LABEL[active.depth]}` : ''}</p>
							{#if active.kind === 'break'}
								<h2 class="dx-title">{breakLeft > 0 ? 'Break' : 'Break’s over'}</h2>
								{#if !comfort.calm}<p class="countdown dx-figure num" role="timer" aria-live="off">{clockText(breakLeft)}</p>{/if}
								<p class="dx-soft">{breakLeft > 0 ? WHAT.break : upcoming ? `Next: ${upcoming.title}.` : 'That was the last block.'}</p>
							{:else}
								<h2 class="dx-title">{active.title}</h2>
								<p class="dx-soft about">{active.depth ? DEPTH_ABOUT[active.depth] : (WHAT[active.kind] ?? '')}</p>
								{#if comfort.calm}
									<p class="dx-label">About {minutes(active.minutes)}. Done when you’re ready.</p>
								{:else}
									<div class="timer">
										<span class="clock dx-figure num" role="timer" aria-live="off">{clockText(elapsed)}</span>
										<span class="dx-label num">{over ? `${minutes(Math.max(1, Math.round((elapsed - budget) / MIN)))} past the ${minutes(active.minutes)} planned. Done when you’re ready.` : `of ${minutes(active.minutes)}`}</span>
									</div>
									<Meter value={budget ? elapsed / budget : 0} color={over ? ink.a3 : undefined} label="Time in this block" />
								{/if}
								{#if chat?.status === 'working'}<p class="dx-hint" role="status">The tutor is writing.</p>{/if}
							{/if}
							<div class="acts">
								{#if go}
									<Button variant="primary" onclick={() => s && openBlock(store, s, ai)}>{#snippet icon()}<go.icon />{/snippet}{go.label}</Button>
									<Button variant="secondary" busy={busy === 'done'} onclick={() => step('done', ai)} title="Done (D)">{#snippet icon()}<Check />{/snippet}Done</Button>
								{:else}
									<Button variant={active.kind === 'break' && breakLeft === 0 ? 'primary' : 'secondary'} busy={busy === 'done'} onclick={() => step('done', ai)} title="Done (D)">
										{#snippet icon()}<Check />{/snippet}{active.kind === 'break' ? (upcoming ? `Next: ${upcoming.title}` : 'Finish') : 'Done'}
									</Button>
								{/if}
								{#if active.kind !== 'break'}
									<Button variant="quiet" busy={busy === 'skip'} onclick={() => step('skip', ai)} title="Skip (S)">{#snippet icon()}<SkipForward />{/snippet}Skip</Button>
								{/if}
							</div>
							<p class="keys dx-label"><kbd>D</kbd> done · <kbd>S</kbd> skip</p>
						</article>
					{/key}
				{:else if open && upcoming}
					<article class="now" in:dissolve={{ duration: 220 }}>
						<p class="kind dx-label">Up next</p>
						<h2 class="dx-title">{upcoming.title}</h2>
						<p class="dx-soft about">{upcoming.depth ? DEPTH_ABOUT[upcoming.depth] : (WHAT[upcoming.kind] ?? '')} About {minutes(upcoming.minutes)}.</p>
						<div class="acts">
							<Button variant="primary" busy={busy === 'start'} onclick={() => begin(ni)}>{#snippet icon()}<Play />{/snippet}Start</Button>
						</div>
					</article>
				{:else}
					<article class="now recap" in:dissolve={{ duration: 260 }}>
						<h2 class="dx-title">{doneCount ? 'Good work. That’s the session.' : 'Session closed.'}</h2>
						<p class="dx-soft num">
							{doneCount} {doneCount === 1 ? 'block' : 'blocks'} done in {minutes(Math.max(1, spent))}{skipped.length ? `; ${skipped.length} skipped went back into the plan` : ''}.
						</p>
						{#if taught.length}
							<div class="covered">
								<h3 class="dx-label">Covered this session</h3>
								<ul>
									{#each taught as u (u)}<li><Check aria-hidden="true" /> {unitTitle(u)}</li>{/each}
								</ul>
							</div>
						{/if}
						<div class="acts">
							{#if crunch}<Button variant="primary" onclick={() => (ui.howLong = store.id)}>{#snippet icon()}<Play />{/snippet}Another session</Button>{/if}
							<Button variant="secondary" onclick={() => goto(`/c/${store.id}/sheet`)}>{#snippet icon()}<ScrollText />{/snippet}Cram sheet</Button>
							<a href={`/c/${store.id}/progress`}>Open the plan</a>
						</div>
					</article>
				{/if}
			</div>
		</div>
	{/if}
</section>

<style>
	.page {
		position: absolute;
		inset: 0;
		display: grid;
		grid-template-rows: auto minmax(0, 1fr);
		gap: 16px;
		padding: 20px 22px 16px;
		overflow: hidden;
	}
	.empty {
		display: grid;
		align-content: center;
		justify-items: start;
		gap: 12px;
		max-inline-size: 52ch;
		margin: auto;
	}
	.head {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 12px;
		flex-wrap: wrap;
	}
	.titles {
		display: grid;
		gap: 4px;
	}
	.row {
		display: flex;
		align-items: center;
		gap: 12px;
		flex-wrap: wrap;
	}
	.body {
		display: grid;
		grid-template-columns: minmax(240px, 320px) minmax(0, 1fr);
		gap: 22px;
		min-block-size: 0;
	}
	/* Focus mode: the block alone on the stage */
	.focused .body {
		grid-template-columns: minmax(0, 1fr);
	}
	.focused .timeline {
		display: none;
	}
	.focused .stage {
		justify-items: center;
		align-content: center;
	}
	.focused .now {
		inline-size: min(62ch, 100%);
	}
	/* Short bursts: this piece, filling */
	.burst {
		display: flex;
		align-items: center;
		gap: 10px;
		inline-size: min(320px, 100%);
	}
	.burst > :global(:first-child) {
		flex: 1;
	}
	.k {
		margin-inline-start: 6px;
		font: 11px var(--dx-mono);
		opacity: 0.7;
	}
	.timeline {
		list-style: none;
		margin: 0;
		padding: 0 0 0 1px;
		display: grid;
		align-content: start;
		gap: 0;
		overflow: auto;
		min-block-size: 0;
	}
	.block {
		position: relative;
		isolation: isolate;
		display: grid;
		grid-template-columns: 22px minmax(0, 1fr) auto;
		gap: 10px;
		align-items: start;
		padding: 9px 10px 9px 8px;
		border-inline-start: 1px solid var(--dx-line-2);
		font-size: 13.5px;
		line-height: 1.35;
		color: var(--dx-ink-2);
	}
	.block > :not(.glow) {
		position: relative;
	}
	.glow {
		position: absolute;
		inset: 0;
		z-index: -1;
	}
	.block.active {
		color: var(--dx-ink);
		border-inline-start-color: var(--dx-accent);
		background: var(--dx-sunk);
	}
	.block.done {
		color: var(--dx-ink-3);
	}
	.block.skipped .t {
		color: var(--dx-ink-3);
		text-decoration: line-through;
		text-decoration-color: var(--dx-line-3);
	}
	.block.break {
		padding-block: 5px;
	}
	.mark {
		display: grid;
		place-items: center;
		inline-size: 22px;
		block-size: 20px;
		color: var(--dx-ink-3);
	}
	.mark :global(svg) {
		inline-size: 14px;
		block-size: 14px;
	}
	.active .mark,
	.done .mark {
		color: var(--dx-accent-ink);
	}
	.what {
		display: grid;
		gap: 2px;
		min-inline-size: 0;
	}
	.m {
		padding-block-start: 2px;
	}
	.stage {
		min-block-size: 0;
		overflow: auto;
		display: grid;
		align-content: start;
	}
	.now {
		display: grid;
		gap: 14px;
		max-inline-size: 62ch;
		padding: 22px 24px 24px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-pane-solid);
	}
	.kind {
		display: inline-flex;
		align-items: center;
		gap: 6px;
	}
	.kind :global(svg) {
		inline-size: 13px;
		block-size: 13px;
		color: var(--dx-accent-ink);
	}
	.now .dx-title {
		font-size: 30px;
	}
	.about {
		font-size: 14.5px;
		max-inline-size: 56ch;
	}
	.timer {
		display: flex;
		align-items: baseline;
		gap: 12px;
		flex-wrap: wrap;
	}
	.clock {
		font-size: 44px;
		line-height: 1;
		color: var(--dx-ink);
	}
	.countdown {
		font-size: 72px;
		line-height: 1;
		color: var(--dx-accent-ink);
	}
	.acts {
		display: flex;
		align-items: center;
		gap: 10px;
		flex-wrap: wrap;
		margin-block-start: 4px;
	}
	.keys {
		color: var(--dx-ink-3);
	}
	.covered {
		display: grid;
		gap: 8px;
	}
	.covered ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 4px;
		font-size: 14px;
	}
	.covered li {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.covered :global(svg) {
		inline-size: 14px;
		block-size: 14px;
		color: var(--dx-accent-ink);
	}
	@media (pointer: coarse) {
		.keys {
			display: none;
		}
	}
	@media (max-width: 900px) {
		/* one scrolling column: the block on stage, then the timeline */
		.page {
			display: block;
			overflow: auto;
			padding: 16px 12px 20px;
		}
		.head {
			margin-block-end: 16px;
		}
		.body {
			grid-template-columns: minmax(0, 1fr);
			gap: 16px;
		}
		.stage {
			order: -1;
			overflow: visible;
		}
		.timeline {
			overflow: visible;
		}
		.now {
			padding: 18px 16px 20px;
		}
		.now .dx-title {
			font-size: 24px;
		}
		.clock {
			font-size: 36px;
		}
		.countdown {
			font-size: 60px;
		}
	}
</style>
