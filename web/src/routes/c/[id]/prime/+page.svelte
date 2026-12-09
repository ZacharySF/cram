<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import Button from '#lib/dx/Button.svelte';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import DotField from '#lib/dx/DotField.svelte';
	import Loader from '#lib/dx/Loader.svelte';
	import { dissolve } from '#lib/dx/dither.ts';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import PrimingQuestion from '#lib/components/priming/PrimingQuestion.svelte';
	import PrimingSort from '#lib/components/priming/PrimingSort.svelte';
	import PrimingResult from '#lib/components/priming/PrimingResult.svelte';
	import { api } from '#lib/api/client.ts';
	import { live, message } from '#lib/api/events.svelte.ts';
	import type { Familiarity, PrimingAnswer, PrimingMode, PrimingQuestion as Question } from '#lib/api/bindings.ts';
	import { startPriming } from '#lib/actions.ts';
	import { topoOrder } from '#lib/model.ts';
	import { isOpen, planLine } from '#lib/priming.ts';

	/**
	 * Finding what you know, in focus like Review: no course chrome, a thin progress line with the count, × or Esc
	 * back to the map (an open session keeps going and resumes here). Preparing (questions being written, the first
	 * one shows as soon as it's ready), one question at a time (asked, then its feedback with "How confident were
	 * you?") or the self-sort list, "About N more" and the live plan line in the foot with "Good enough" at any time,
	 * and the result once it's finished. With nothing open and no result to show, it goes back to the map.
	 */
	const id = $derived(page.params.id ?? '');
	const store = $derived(live.course(id));
	const g = $derived(store.graph.value!);
	const map = $derived(`/c/${id}`);

	const result = $derived(store.primingResult);
	const open = $derived(isOpen(store.priming.value) ? store.priming.value : null);
	const s = $derived(open ?? result?.session ?? null);
	const scopeUnits = $derived.by(() => {
		if (!s) return [];
		const ids = new Set(s.unitIds);
		return topoOrder(g.units, g.prereqs)
			.filter((id) => ids.has(id))
			.map((id) => g.units.find((u) => u.id === id)!);
	});
	const whole = $derived(!!s && s.unitIds.length >= g.units.length);
	const scopeWords = $derived.by(() => {
		if (!s) return '';
		const n = s.unitIds.length;
		if (whole) return `The whole course · ${n} ${n === 1 ? 'unit' : 'units'}`;
		const last = scopeUnits.at(-1)?.title ?? 'this unit';
		return n === 1 ? `Just ${last}` : `${last} and the ${n - 1} ${n === 2 ? 'unit' : 'units'} it builds on`;
	});
	const beliefs = $derived(new Map(open?.beliefs.map((b) => [b.unitId, b.level]) ?? []));

	let busy = $state<'answer' | 'confidence' | 'flag' | 'finish' | 'stop' | 'restart' | null>(null);
	let error = $state<string | null>(null);
	let stopping = $state(false);
	/** The question just flagged: it stays on screen, marked Flagged, until Next (the session has moved on). */
	let held = $state<Question | null>(null);
	/** What the question area shows: a flagged question, an answer's feedback, or the question being asked. */
	const shown = $derived(open ? (held ?? open.feedback?.question ?? (open.status === 'ready' ? open.current : null)) : null);

	// nothing to find (stopped, finished elsewhere, or opened by hand): back to the map
	$effect(() => {
		if (store.priming.value !== undefined && !open && !result && !busy) void goto(map, { replaceState: true });
	});

	/** How far along: answers given out of about how many there will be; the sort, by units placed. */
	const progress = $derived.by(() => {
		if (result && !open) return 1;
		if (!open) return 0;
		if (open.mode === 'selfSort') return scopeUnits.length ? scopeUnits.filter((u) => beliefs.get(u.id)).length / scopeUnits.length : 0;
		if (open.status === 'ready' && !open.current && !open.feedback) return 1;
		const total = open.answered + open.remainingEstimate;
		return total ? open.answered / total : 0;
	});
	const count = $derived.by(() => {
		if (!open) return null;
		if (open.mode === 'selfSort') return `${scopeUnits.filter((u) => beliefs.get(u.id)).length} / ${scopeUnits.length} sorted`;
		return open.answered ? `${open.answered} answered` : null;
	});
	const more = $derived(
		open?.mode === 'questions' && open.status === 'ready' && open.current ? (open.remainingEstimate > 0 ? `About ${open.remainingEstimate} more` : 'Almost done') : null
	);

	async function answer(a: PrimingAnswer) {
		if (!open || busy) return;
		busy = 'answer';
		error = null;
		try {
			store.setPriming(await api.answerPriming(open.id, a));
		} catch (e) {
			error = `That answer didn’t go through: ${message(e)}`;
		} finally {
			busy = null;
		}
	}

	/** "How confident were you?" (1–10, or none) and their note on what they knew: the answer counts and the next question comes. */
	async function confide(sure: number | null, note: string) {
		if (!open?.feedback || busy) return;
		busy = 'confidence';
		error = null;
		try {
			store.setPriming(await api.confidencePriming(open.id, { questionId: open.feedback.question.id, sure, note }));
		} catch (e) {
			error = `That didn’t go through: ${message(e)}`;
		} finally {
			busy = null;
		}
	}

	async function flag(q: Question) {
		if (!open || busy) return;
		busy = 'flag';
		error = null;
		try {
			const next = await api.flagPriming(open.id, { questionId: q.id });
			held = q;
			store.setPriming(next);
		} catch (e) {
			error = `Couldn’t flag it: ${message(e)}`;
		} finally {
			busy = null;
		}
	}

	/** A level picked by hand (the self-sort list, or a change once the questions are done). */
	async function rate(unitId: string, level: Familiarity) {
		if (!open) return;
		try {
			store.setPriming(await api.ratePriming(open.id, { unitId, level }));
		} catch (e) {
			error = `Couldn’t change it: ${message(e)}`;
		}
	}

	async function finish() {
		if (!open || busy) return;
		busy = 'finish';
		held = null;
		error = null;
		try {
			const r = await api.finishPriming(open.id);
			store.primingResult = r;
			store.setPriming(r.session);
			void store.graph.load();
			void store.plan.load();
		} catch (e) {
			error = `Couldn’t finish: ${message(e)}`;
		} finally {
			busy = null;
		}
	}

	/** Stop without saving: the session is dropped and the map is as it was. */
	async function stop() {
		if (!open || busy) return;
		busy = 'stop';
		held = null;
		error = null;
		try {
			await api.abandonPriming(open.id);
			store.priming.value = null;
			void store.graph.load();
			void store.plan.load();
		} catch (e) {
			error = `Couldn’t stop: ${message(e)}`;
		} finally {
			busy = null;
			stopping = false;
		}
	}

	/** After a failure: closes the session and starts again over the same units, with questions or by sorting. */
	async function restart(mode: PrimingMode) {
		if (!open) return;
		const ids = whole ? [] : open.unitIds;
		busy = 'restart';
		try {
			await api.abandonPriming(open.id);
		} catch {
			// the failed session may already be closed on the server; starting again is what matters
		}
		store.priming.value = null;
		await startPriming(store, ids, mode);
		busy = null;
	}

	/** Leaves for the map: an open session keeps going; a result shown is done with. */
	function leave() {
		if (!open) store.primingResult = null;
		void goto(map);
	}

	function key(e: KeyboardEvent) {
		if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('[aria-modal="true"]')) return;
		const t = e.target as HTMLElement;
		if (/^(TEXTAREA|INPUT)$/.test(t.tagName)) {
			t.blur();
			return;
		}
		e.preventDefault();
		if (stopping) stopping = false;
		else leave();
	}
</script>

<svelte:window onkeydown={key} />
<svelte:head><title>{whole || !s ? 'Find what you know' : 'Check what you still know'} · {g.course.title}</title></svelte:head>

<div class="focus">
	<div class="progress" role="progressbar" aria-label="How far along" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
		<div class="bar" style:inline-size={`${progress * 100}%`}><DitherFill ramp="right" from={0.3} to={1} cell={2} colors={ink.sweep} /></div>
	</div>
	<header class="top">
		<button type="button" class="dx-icon" aria-label="Back to the map" title="Back to the map (Esc)" onclick={leave}><X /></button>
		<span class="dx-label">{g.course.title} · {whole || !s ? 'find what you know' : 'check what you still know'}{scopeWords ? ` · ${scopeWords}` : ''}</span>
		<span class="grow"></span>
		{#if count}<span class="count dx-label num">{count}</span>{/if}
	</header>

	<main class="stage" aria-live="polite">
		<div class="col">
			{#if result && !open}
				<h1 class="dx-title head">Here’s what you already know</h1>
				<PrimingResult
					{store}
					{result}
					onplan={() => {
						store.primingResult = null;
						void goto(`/c/${id}/plan`);
					}}
					onclose={leave}
				/>
			{:else if open}
				{#if shown}
					{#key shown.id}
						<PrimingQuestion
							question={shown}
							feedback={held ? null : open.feedback}
							flagged={!!held}
							busy={busy === 'answer' || busy === 'confidence' || busy === 'flag' ? busy : null}
							onanswer={answer}
							onconfidence={confide}
							onflag={flag}
							onnext={() => (held = null)}
						/>
					{/key}
				{:else if open.status === 'preparing' && open.answered > 0}
					<!-- later questions are still being written: the answers so far count, and the learner can stop here -->
					<div class="note" in:dissolve={{ duration: 200 }}>
						<p class="wait"><Loader kind="spiral" size={22} label="Writing more questions" /> Writing more questions…</p>
						<p class="dx-hint">The next one shows up here as soon as it’s ready. What you’ve answered already shapes the plan.</p>
					</div>
				{:else if open.status === 'preparing'}
					<div class="note" in:dissolve={{ duration: 200 }}>
						<div class="field" aria-hidden="true"><DotField energy={0.8} /></div>
						<p class="wait"><Loader kind="spiral" size={22} label="Writing questions" /> Writing questions for {open.unitIds.length} {open.unitIds.length === 1 ? 'unit' : 'units'}…</p>
						<p class="dx-hint">The first question shows up here as soon as it’s ready; the rest are written while you answer. You can leave this page, it keeps going.</p>
					</div>
				{:else if open.status === 'failed'}
					<div class="dx-error" role="alert">
						<span>Couldn’t write the questions{open.error ? `: ${open.error}` : '.'}</span>
						<button type="button" class="dx-link" disabled={!!busy} onclick={() => restart(open.mode)}>Try again</button>
						<button type="button" class="dx-link" disabled={!!busy} onclick={() => restart('selfSort')}>Sort them myself</button>
					</div>
				{:else if open.mode === 'selfSort'}
					<h1 class="dx-title head">What do you already know?</h1>
					<PrimingSort units={scopeUnits} levels={beliefs} onrate={rate} />
				{:else}
					<div class="enough" in:dissolve={{ duration: 200 }}>
						<h1 class="dx-title head">That’s everything I needed to ask.</h1>
						<p class="dx-hint">Here’s where your answers put each unit. Change any that look wrong, then plan with this.</p>
						<PrimingSort units={scopeUnits} levels={beliefs} onrate={rate} brief />
					</div>
				{/if}
				{#if error}<div class="dx-error" role="alert"><span>{error}</span></div>{/if}
			{:else}
				<div class="note"><Loader kind="breathe" size={22} label="Opening" /></div>
			{/if}
		</div>
	</main>

	{#if open}
		<footer class="foot">
			<div class="col bar-row">
				<p class="line num" aria-live="off">
					{#if more}<span class="more">{more}</span><span class="sep" aria-hidden="true">·</span>{/if}
					<span>{planLine(open.planMinutesBefore, open.planMinutesNow)}</span>
				</p>
				<span class="grow"></span>
				{#if stopping}
					<div class="row" transition:dissolve={{ duration: 140 }}>
						<span class="dx-hint">Stop without saving anything?</span>
						<Button variant="quiet" onclick={() => (stopping = false)}>Keep going</Button>
						<Button variant="secondary" busy={busy === 'stop'} onclick={stop}>Stop</Button>
					</div>
				{:else}
					<div class="row">
						<button type="button" class="dx-link" disabled={!!busy} onclick={() => (stopping = true)}>Stop</button>
						<Button
							variant={open.current || open.mode === 'selfSort' || open.status === 'preparing' ? 'secondary' : 'primary'}
							busy={busy === 'finish'}
							disabled={!!busy || (open.status === 'preparing' && open.answered === 0)}
							onclick={finish}
						>
							{open.mode === 'selfSort' ? 'Done, plan with this' : open.current || open.status === 'preparing' ? 'Good enough, plan with this' : 'Plan with this'}
						</Button>
					</div>
				{/if}
			</div>
		</footer>
	{/if}
</div>

<style>
	.focus {
		min-block-size: 100dvh;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		grid-template-rows: auto auto 1fr auto;
		/* room for the fixed foot bar, so it never covers the last rows */
		padding-block-end: 96px;
	}
	.progress {
		position: relative;
		block-size: 6px;
		background: var(--dx-line);
	}
	.bar {
		position: absolute;
		inset-block: 0;
		inset-inline-start: 0;
		transition: inline-size 300ms var(--dx-ease);
	}
	.top {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 10px 14px;
	}
	.top .dx-label {
		min-inline-size: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.grow {
		flex: 1;
	}
	.count {
		flex: none;
		font-variant-numeric: tabular-nums;
	}
	/* one centred reading column, the same width in the stage and the foot */
	.col {
		inline-size: min(900px, 100%);
		min-inline-size: 0;
		margin-inline: auto;
	}
	.stage {
		--pad: clamp(14px, 5vw, 64px);
		min-inline-size: 0;
		padding: clamp(16px, 5vh, 56px) var(--pad) 48px;
	}
	.stage .col {
		display: grid;
		gap: 22px;
		align-content: start;
	}
	.head {
		font-size: clamp(28px, 3vw, 40px);
		line-height: 1.2;
	}
	.note {
		display: grid;
		gap: 14px;
		margin-block-start: 6vh;
	}
	.field {
		position: relative;
		block-size: 110px;
	}
	.wait {
		display: flex;
		align-items: center;
		gap: 12px;
		font-size: clamp(20px, 2vw, 26px);
	}
	.note .dx-hint,
	.enough .dx-hint {
		font-size: 16px;
		line-height: 1.5;
	}
	.enough {
		display: grid;
		gap: 14px;
	}
	.foot {
		/* fixed, not sticky: sticky inside the page grid let the bar scroll out of view in Firefox */
		position: fixed;
		inset-inline: 0;
		inset-block-end: 0;
		z-index: 2;
		padding: 14px clamp(14px, 5vw, 64px);
		border-block-start: 1px solid var(--dx-line);
		background: var(--dx-pane-solid);
	}
	.bar-row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px 16px;
	}
	.line {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 4px 10px;
		min-inline-size: 0;
		font-size: 15px;
		color: var(--dx-ink);
	}
	.more {
		color: var(--dx-ink-2);
	}
	.sep {
		color: var(--dx-ink-3);
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 14px;
	}
	.dx-link:disabled {
		opacity: 0.5;
		cursor: default;
	}
	@media (max-width: 760px) {
		.stage {
			padding-block: 8px 28px;
		}
		.foot {
			padding: 10px 12px calc(10px + env(safe-area-inset-bottom));
		}
		.bar-row .grow {
			display: none;
		}
		.bar-row .row {
			inline-size: 100%;
			justify-content: space-between;
		}
	}
</style>
