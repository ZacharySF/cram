<script lang="ts">
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import Check from '@lucide/svelte/icons/check';
	import MessageSquarePlus from '@lucide/svelte/icons/message-square-plus';
	import { onMount } from 'svelte';
	import Button from '#lib/dx/Button.svelte';
	import Meter from '#lib/dx/Meter.svelte';
	import { reducedMotion } from '#lib/dx/dither.ts';
	import { answerKey, nextUnanswered, pick, progress, sectionProgress, setMore, setNote, setOptionComment } from './answers.ts';
	import Closer from './Closer.svelte';
	import { boardAt, commenting } from './comments.svelte.ts';
	import Question from './Question.svelte';
	import { PROBLEMS, SECTIONS } from './sections.ts';
	import { lab } from './store.svelte.ts';
	import Summary from './Summary.svelte';
	import type { LabOption, LabQuestion } from './types.ts';

	/**
	 * The design lab: every section's questions down one long page, one question about a window tall. Clicking an
	 * option picks it and saves at once (store.svelte.ts); the sticky list shows what is left, "Next unanswered" goes
	 * there, and "I'm done" marks the answers ready and shows them all. Comment mode (or Alt) turns a click on a mock
	 * into a pin there. Keys: a letter picks in the question in view, ↑ ↓ move between questions, ← → between its
	 * options, Shift C turns Comment mode on and off (plain C picks option C), Esc turns it off.
	 */
	const sections = SECTIONS;
	const keys = sections.flatMap((s) => s.questions.map((q) => answerKey(s.id, q.id)));
	const byKey = new Map(sections.flatMap((s) => s.questions.map((q) => [answerKey(s.id, q.id), q] as const)));

	let current = $state<string | undefined>(keys[0]);
	let closer = $state<{ key: string; question: LabQuestion; option: LabOption } | null>(null);
	let summary = $state(false);

	const answers = $derived(lab.doc.answers);
	const total = $derived(progress(sections, answers));
	const next = $derived(nextUnanswered(sections, answers, current));
	const currentSection = $derived(current?.split('/')[0]);

	onMount(() => {
		void lab.load();
		const seen = new IntersectionObserver(
			(entries) => {
				for (const e of entries) if (e.isIntersecting) current = (e.target as HTMLElement).dataset.key;
			},
			{ rootMargin: '-35% 0px -60% 0px' }
		);
		for (const el of document.querySelectorAll('.q[data-key]')) seen.observe(el);
		window.addEventListener('click', pinClick, true);
		return () => {
			seen.disconnect();
			window.removeEventListener('click', pinClick, true);
		};
	});

	/**
	 * In Comment mode, or with Alt held, a click on an option's mock or explanation (in its card or in "Look closer")
	 * starts a pin there instead of picking or reaching the mock. Caught before anything else sees the click.
	 */
	function pinClick(e: MouseEvent) {
		if ((!commenting.on && !e.altKey) || e.button !== 0 || !(e.target instanceof Element)) return;
		if (e.target.closest('[data-pin-ui]')) return;
		// Comment mode: the board itself is under the pointer. Alt: the card's pick button or the live mock is, so look
		// for the board under the pointer inside that card or "Look closer".
		const host = e.target.closest<HTMLElement>('[data-option], [data-closer]');
		const board = e.target.closest<HTMLElement>('[data-pinboard]') ?? (host ? boardAt(host, e.clientX, e.clientY) : undefined);
		if (!board) return;
		e.preventDefault();
		e.stopPropagation();
		commenting.start(board, e.clientX, e.clientY);
	}

	function choose(key: string, q: LabQuestion, optionId: string) {
		current = key;
		lab.answer(key, (a, at) => pick(a, optionId, !!q.multi, at));
	}

	function jump(key: string) {
		const el = document.getElementById(key);
		if (!el) return;
		current = key;
		el.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'auto' : 'smooth' });
		el.querySelector<HTMLElement>('.hit')?.focus({ preventScroll: true });
	}

	function done() {
		lab.setDone(true);
		summary = true;
	}

	function typing(t: EventTarget | null) {
		return t instanceof HTMLElement && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName));
	}

	function key(e: KeyboardEvent) {
		if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || typing(e.target)) return;
		if (e.key === 'C' && e.shiftKey && !summary) {
			commenting.on = !commenting.on;
			e.preventDefault();
			return;
		}
		if (e.key === 'Escape' && commenting.on && !closer && !summary) {
			commenting.on = false;
			e.preventDefault();
			return;
		}
		if (closer || summary || !current) return;
		const q = byKey.get(current);
		if (!q) return;
		if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
			const to = keys[keys.indexOf(current) + (e.key === 'ArrowDown' ? 1 : -1)];
			if (to) jump(to);
			e.preventDefault();
		} else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
			const hits = [...(document.getElementById(current)?.querySelectorAll<HTMLElement>('.hit') ?? [])];
			const at = hits.indexOf(document.activeElement as HTMLElement);
			const to = at < 0 ? 0 : Math.min(hits.length - 1, Math.max(0, at + (e.key === 'ArrowRight' ? 1 : -1)));
			hits[to]?.focus();
			e.preventDefault();
		} else if (e.key.length === 1) {
			const option = q.options.find((o) => o.id.toLowerCase() === e.key.toLowerCase());
			if (!option) return;
			choose(current, q, option.id);
			e.preventDefault();
		}
	}

	const saved = $derived(
		{ loading: 'Loading…', saving: 'Saving…', saved: 'Saved', away: 'Can’t reach CRAM · kept in this browser' }[lab.status]
	);
</script>

<svelte:head><title>CRAM · Design lab</title></svelte:head>
<svelte:window onkeydown={key} />

<div class="lab">
	<header class="top dx-pane">
		<div class="intro">
			<h1 class="dx-title">Design lab</h1>
			<p class="how">
				Click the option you like; every click saves by itself. Press Comment (or hold Alt) and click any spot to pin a
				note, or comment on a whole option, and press I’m done at the end.
			</p>
		</div>
		<div class="bar">
			<div class="total">
				<span class="dx-mono num">{total.answered} of {total.total} answered</span>
				<Meter value={total.total ? total.answered / total.total : 0} label="Answered" height={6} />
			</div>
			<span class="saved dx-label" class:away={lab.status === 'away'} aria-live="polite">{saved}</span>
			<Button
				variant={commenting.on ? 'primary' : 'secondary'}
				aria-pressed={commenting.on}
				title="Comment mode (Shift C): click any spot on a mock to pin a comment there. Alt-click does it any time."
				onclick={() => (commenting.on = !commenting.on)}
			>
				{#snippet icon()}<MessageSquarePlus />{/snippet}
				{commenting.on ? 'Commenting · click to stop' : 'Comment'}
			</Button>
			<Button disabled={!next} onclick={() => next && jump(next)}>
				{#snippet icon()}<ArrowDown />{/snippet}
				{next ? 'Next unanswered' : 'All answered'}
			</Button>
			{#if lab.doc.done}
				<Button onclick={() => (summary = true)}>
					{#snippet icon()}<Check />{/snippet}
					Done · review
				</Button>
			{:else}
				<Button variant="primary" onclick={done}>I’m done</Button>
			{/if}
		</div>
	</header>

	{#if PROBLEMS.length}
		<ul class="problems dx-mono" role="alert">
			{#each PROBLEMS as p, i (i)}<li>{p}</li>{/each}
		</ul>
	{/if}

	<div class="body">
		<nav class="toc" aria-label="Sections">
			{#each sections as s (s.id)}
				{@const p = sectionProgress(s, answers)}
				<button
					type="button"
					class="dx-dith"
					class:on={s.id === currentSection}
					aria-current={s.id === currentSection ? 'true' : undefined}
					onclick={() => jump(nextUnanswered([s], answers) ?? answerKey(s.id, s.questions[0]?.id ?? ''))}
				>
					<span class="name">{s.title}</span>
					<span class="count dx-mono num" class:full={p.answered === p.total}>
						{#if p.answered === p.total}<Check />{/if}{p.answered} of {p.total}
					</span>
				</button>
			{/each}
		</nav>

		<main>
			{#each sections as s (s.id)}
				<div class="section" id={s.id}>
					<div class="section-head">
						<h2 class="dx-title">{s.title}</h2>
						<p class="dx-soft">{s.blurb}</p>
					</div>
					{#each s.questions as q, i (q.id)}
						{@const k = answerKey(s.id, q.id)}
						<Question
							key={k}
							section={s}
							question={q}
							index={i}
							answer={answers[k]}
							current={current === k}
							onpick={(id) => choose(k, q, id)}
							onnote={(note) => lab.answer(k, (a, at) => setNote(a, note, at))}
							onmore={(more) => lab.answer(k, (a, at) => setMore(a, more, at))}
							oncloser={(option) => (closer = { key: k, question: q, option })}
							oncomment={(id, text) => lab.answer(k, (a, at) => setOptionComment(a, id, text, at))}
						/>
					{/each}
				</div>
			{/each}
			<div class="end">
				<p class="dx-soft">{total.answered} of {total.total} answered.</p>
				{#if lab.doc.done}
					<Button onclick={() => (summary = true)}>Review your picks</Button>
				{:else}
					<Button variant="primary" size="lg" onclick={done}>I’m done</Button>
				{/if}
			</div>
		</main>
	</div>
</div>

{#if closer}
	{@const c = closer}
	<Closer
		key={c.key}
		option={c.option}
		question={c.question}
		picked={answers[c.key]?.picked.includes(c.option.id) ?? false}
		onpick={() => choose(c.key, c.question, c.option.id)}
		onclose={() => (closer = null)}
	/>
{/if}

{#if summary}
	<Summary
		{sections}
		{answers}
		onjump={(k) => {
			summary = false;
			requestAnimationFrame(() => jump(k));
		}}
		onreopen={() => {
			lab.setDone(false);
			summary = false;
		}}
		onclose={() => (summary = false)}
	/>
{/if}

<style>
	.lab {
		--top: 92px;
		min-block-size: 100dvh;
	}
	.top {
		position: sticky;
		inset-block-start: 0;
		z-index: 20;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 12px 32px;
		min-block-size: var(--top);
		padding: 14px 28px;
		background: var(--dx-pane-2);
		border-inline: 0;
		border-block-start: 0;
	}
	.intro {
		display: grid;
		gap: 4px;
		max-inline-size: 640px;
	}
	.how {
		color: var(--dx-ink-2);
		font-size: 14px;
	}
	.bar {
		display: flex;
		align-items: center;
		gap: 16px;
	}
	.total {
		display: grid;
		gap: 6px;
		inline-size: 170px;
	}
	.saved {
		min-inline-size: 60px;
	}
	.saved.away {
		color: oklch(0.8 0.12 var(--dx-wrong-h));
	}
	.problems {
		margin: 16px 28px 0;
		padding: 12px 16px 12px 32px;
		color: oklch(0.85 0.12 var(--dx-wrong-h));
		border: 1px solid oklch(0.7 0.12 var(--dx-wrong-h) / 0.6);
	}
	.body {
		display: grid;
		grid-template-columns: 240px minmax(0, 1fr);
		gap: 40px;
		padding: 0 40px 0 28px;
	}
	.toc {
		position: sticky;
		inset-block-start: calc(var(--top) + 24px);
		align-self: start;
		display: grid;
		gap: 2px;
		margin-block-start: 24px;
		max-block-size: calc(100dvh - var(--top) - 48px);
		overflow-y: auto;
	}
	.toc button {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 10px;
		min-block-size: 40px;
		padding: 0 10px;
		text-align: start;
		background: none;
		border: 0;
		border-inline-start: 2px solid transparent;
		cursor: pointer;
		color: var(--dx-ink-2);
	}
	.toc button.on {
		color: var(--dx-ink);
		border-inline-start-color: var(--dx-accent-ink);
	}
	/* the name gives way (ellipsis) so "x of y" always shows whole */
	.name {
		flex: 1 1 auto;
		min-inline-size: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.count {
		flex: none;
		display: inline-flex;
		align-items: center;
		gap: 4px;
		font-size: 11px;
		color: var(--dx-ink-3);
	}
	.count.full {
		color: var(--dx-accent-ink);
	}
	.count :global(svg) {
		inline-size: 12px;
		block-size: 12px;
	}
	main {
		min-inline-size: 0;
		max-inline-size: 1280px;
	}
	.section {
		scroll-margin-block-start: var(--top);
	}
	.section-head {
		display: grid;
		gap: 6px;
		padding-block: 48px 24px;
	}
	.end {
		display: grid;
		justify-items: start;
		gap: 14px;
		padding-block: 48px 30dvh;
		border-block-start: 1px solid var(--dx-line);
	}
</style>
