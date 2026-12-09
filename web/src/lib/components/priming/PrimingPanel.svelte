<script lang="ts">
	import { goto } from '$app/navigation';
	import Button from '#lib/dx/Button.svelte';
	import Loader from '#lib/dx/Loader.svelte';
	import DotField from '#lib/dx/DotField.svelte';
	import { dissolve } from '#lib/dx/dither.ts';
	import PrimingQuestion from './PrimingQuestion.svelte';
	import PrimingSort from './PrimingSort.svelte';
	import PrimingResult from './PrimingResult.svelte';
	import { api } from '#lib/api/client.ts';
	import { message, type CourseStore } from '#lib/api/events.svelte.ts';
	import type { Familiarity, PrimingAnswer, PrimingMode, PrimingQuestion as Question } from '#lib/api/bindings.ts';
	import { startPriming } from '#lib/actions.ts';
	import { topoOrder } from '#lib/model.ts';
	import { isOpen, planLine } from '#lib/priming.ts';

	/**
	 * The right side of the map while finding what you know: Preparing (questions being written, the first one shows
	 * as soon as it's ready), one question at a time (asked, then its feedback with "How confident were you?") or the
	 * self-sort list, the live plan line, "Good enough" at any time, and the result once it's finished.
	 */
	let { store, onrate }: { store: CourseStore; onrate: (unitId: string, level: Familiarity) => void } = $props();

	const g = $derived(store.graph.value!);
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

	let busy = $state<'answer' | 'confidence' | 'flag' | 'finish' | 'stop' | null>(null);
	let error = $state<string | null>(null);
	let stopping = $state(false);
	/** The question just flagged: it stays on screen, marked Flagged, until Next (the session has moved on). */
	let held = $state<Question | null>(null);
	/** What the question area shows: a flagged question, an answer's feedback, or the question being asked. */
	const shown = $derived(open ? (held ?? open.feedback?.question ?? (open.status === 'ready' ? open.current : null)) : null);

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

	/** "How confident were you?" (1–10, or none): the answer counts and the next question comes. */
	async function confide(sure: number | null) {
		if (!open?.feedback || busy) return;
		busy = 'confidence';
		error = null;
		try {
			store.setPriming(await api.confidencePriming(open.id, { questionId: open.feedback.question.id, sure }));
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
			const s = await api.flagPriming(open.id, { questionId: q.id });
			held = q;
			store.setPriming(s);
		} catch (e) {
			error = `Couldn’t flag it: ${message(e)}`;
		} finally {
			busy = null;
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
		busy = 'stop';
		try {
			await api.abandonPriming(open.id);
			store.priming.value = null;
		} catch {
			// the failed session may already be closed on the server; starting again is what matters
		} finally {
			busy = null;
		}
		await startPriming(store, ids, mode);
	}

	function leave() {
		store.primingResult = null;
	}
</script>

<aside class="panel dx-pane" aria-label="Find what you know" aria-live="polite">
	{#if result && !open}
		<header class="head">
			<h2 class="dx-title">Here’s what you already know</h2>
			<p class="dx-label">{scopeWords}</p>
		</header>
		<div class="body">
			<PrimingResult
				{store}
				{result}
				onplan={() => {
					leave();
					void goto(`/c/${store.id}/plan`);
				}}
				onclose={leave}
			/>
		</div>
	{:else if open}
		<header class="head">
			<div class="row">
				<h2 class="dx-title">{whole ? 'Find what you know' : 'Check what you still know'}</h2>
				<span class="grow"></span>
				{#if open.status === 'ready' && open.mode === 'questions' && open.current}
					<span class="dx-label num more">{open.remainingEstimate > 0 ? `About ${open.remainingEstimate} more` : 'Almost done'}</span>
				{/if}
			</div>
			<p class="dx-label">{scopeWords}</p>
		</header>

		<div class="body">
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
				<div class="more-coming" in:dissolve={{ duration: 200 }}>
					<p class="wait"><Loader kind="spiral" size={18} label="Writing more questions" /> Writing more questions…</p>
					<p class="dx-hint">The next one shows up here as soon as it’s ready. What you’ve answered already shapes the plan.</p>
				</div>
			{:else if open.status === 'preparing'}
				<div class="preparing" in:dissolve={{ duration: 200 }}>
					<div class="field" aria-hidden="true"><DotField energy={0.8} /></div>
					<p class="wait"><Loader kind="spiral" size={18} label="Writing questions" /> Writing questions for {open.unitIds.length} {open.unitIds.length === 1 ? 'unit' : 'units'}…</p>
					<p class="dx-hint">The first question shows up here as soon as it’s ready; the rest are written while you answer. You can leave this page, it keeps going.</p>
				</div>
			{:else if open.status === 'failed'}
				<div class="dx-error" role="alert">
					<span>Couldn’t write the questions{open.error ? `: ${open.error}` : '.'}</span>
					<button type="button" class="dx-link" disabled={!!busy} onclick={() => restart(open.mode)}>Try again</button>
					<button type="button" class="dx-link" disabled={!!busy} onclick={() => restart('selfSort')}>Sort them myself</button>
				</div>
			{:else if open.mode === 'selfSort'}
				<PrimingSort units={scopeUnits} beliefs={open.beliefs} {onrate} />
			{:else}
				<div class="enough" in:dissolve={{ duration: 200 }}>
					<p class="lead">That’s everything I needed to ask.</p>
					<p class="dx-hint">The map shows what your answers say. Change any unit by clicking it, then make the plan.</p>
				</div>
			{/if}
			{#if error}<div class="dx-error" role="alert"><span>{error}</span></div>{/if}
		</div>

		<footer class="foot">
			<p class="line num" aria-live="off">{planLine(open.planMinutesBefore, open.planMinutesNow)}</p>
			{#if stopping}
				<div class="row" transition:dissolve={{ duration: 140 }}>
					<span class="dx-hint">Stop without saving anything?</span>
					<Button variant="quiet" onclick={() => (stopping = false)}>Keep going</Button>
					<Button variant="secondary" busy={busy === 'stop'} onclick={stop}>Stop</Button>
				</div>
			{:else}
				<div class="row">
					<Button
						variant={open.current || open.mode === 'selfSort' || open.status === 'preparing' ? 'secondary' : 'primary'}
						busy={busy === 'finish'}
						disabled={!!busy || (open.status === 'preparing' && open.answered === 0)}
						onclick={finish}
					>
						{open.mode === 'selfSort' ? 'Done, plan with this' : open.current || open.status === 'preparing' ? 'Good enough, plan with this' : 'Plan with this'}
					</Button>
					<button type="button" class="dx-link" disabled={!!busy} onclick={() => (stopping = true)}>Stop</button>
				</div>
			{/if}
		</footer>
	{/if}
</aside>

<style>
	.panel {
		display: grid;
		grid-template-rows: auto minmax(0, 1fr) auto;
		min-block-size: 0;
		block-size: 100%;
		background: var(--dx-pane-2);
		border-width: 0 0 0 1px;
		border-color: var(--dx-line-2);
	}
	.head {
		display: grid;
		gap: 4px;
		padding: 16px 18px 12px;
		border-block-end: 1px solid var(--dx-line);
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 12px;
	}
	.grow {
		flex: 1;
	}
	.head .dx-title {
		font-size: 22px;
	}
	.more {
		color: var(--dx-ink-2);
	}
	.body {
		overflow: auto;
		padding: 18px;
		display: grid;
		gap: 14px;
		align-content: start;
	}
	.preparing,
	.more-coming {
		display: grid;
		gap: 12px;
	}
	.field {
		position: relative;
		block-size: 72px;
	}
	.wait {
		display: flex;
		align-items: center;
		gap: 10px;
		font-size: 15.5px;
	}
	.enough {
		display: grid;
		gap: 6px;
	}
	.lead {
		font-size: 16px;
	}
	.foot {
		display: grid;
		gap: 10px;
		padding: 12px 18px 14px;
		border-block-start: 1px solid var(--dx-line);
		background: var(--dx-pane-solid);
	}
	.line {
		font-size: 14px;
		color: var(--dx-ink);
	}
	.dx-link:disabled {
		opacity: 0.5;
		cursor: default;
	}
	@media (max-width: 760px) {
		.panel {
			border-width: 1px 0 0;
		}
		.head {
			padding: 12px 12px 10px;
		}
		.body {
			padding: 14px 12px;
		}
		.foot {
			padding: 10px 12px 12px;
		}
	}
</style>
