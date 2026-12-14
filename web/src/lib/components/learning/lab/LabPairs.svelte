<script lang="ts">
	import Timer from '@lucide/svelte/icons/timer';
	import Undo2 from '@lucide/svelte/icons/undo-2';
	import Button from '#lib/dx/Button.svelte';
	import DotField from '#lib/dx/DotField.svelte';
	import Loader from '#lib/dx/Loader.svelte';
	import { dissolve } from '#lib/dx/dither.ts';
	import DialBar from '#lib/components/learning/DialBar.svelte';
	import TypeEmblem from '#lib/components/learning/TypeEmblem.svelte';
	import TellingCard from './TellingCard.svelte';
	import type { LabPair, LearningCatalog, PairAnswer, PairSide } from '#lib/api/bindings.ts';
	import { answeredOf, asks, dialsFrom, mixOf, pull, typeOf } from '#lib/learning.ts';

	/**
	 * The would-you-rathers (q46 B): one pair at a time as two big cards, each side told with the learner's own course;
	 * ← and → choose, Space or "Can’t decide" says both feel the same, Backspace goes back one. Progress as dots. Beside
	 * them the six dials settle as they answer (hovering a side previews where this pair's dial would go) and the type
	 * they lean toward. The eighth answer hands every answer, with how long it took, to `onfinish`.
	 */
	let {
		catalog,
		pairs,
		unitTitles,
		finishing,
		error,
		onfinish
	}: {
		catalog: LearningCatalog;
		pairs: LabPair[];
		unitTitles: Record<string, string>;
		finishing: boolean;
		error: string;
		onfinish: (answers: PairAnswer[]) => void;
	} = $props();

	let answers = $state<PairAnswer[]>([]);
	let hot = $state<'low' | 'high' | null>(null);
	let picked = $state<PairSide | null>(null);
	let shownAt = Date.now();

	const at = $derived(Math.min(answers.length, pairs.length - 1));
	const pair = $derived(pairs[at]);
	const done = $derived(answers.length >= pairs.length);
	const dials = $derived(dialsFrom(answers));
	const moving = $derived(catalog.dials.find((d) => d.id === pair?.dial));
	/** where this pair's dial would land if the hovered side were chosen now */
	const preview = $derived(pair && hot && moving ? Math.min(100, Math.max(0, Math.round(pull(dials[pair.dial], { side: hot, ms: Date.now() - shownAt })))) : null);
	const mix = $derived(answers.length ? mixOf(dials, catalog.types) : []);
	const lean = $derived(mix.map((m) => typeOf(catalog, m.typeId)).filter((t) => !!t));
	const left = $derived(pairs.length - answers.length);
	const timeLeft = $derived(left <= 0 ? 'Done' : left * 20 < 60 ? 'Under a minute left' : `About ${Math.round((left * 20) / 60)} min left`);

	function choose(side: PairSide) {
		if (!pair || done || picked || finishing) return;
		picked = side;
		const answer: PairAnswer = { pairId: pair.id, dial: pair.dial, side, ms: Math.min(Date.now() - shownAt, 600_000) };
		setTimeout(() => {
			answers = [...answers, answer];
			picked = null;
			hot = null;
			shownAt = Date.now();
			if (answers.length >= pairs.length) onfinish($state.snapshot(answers));
		}, 260);
	}

	function back() {
		if (!answers.length || picked || finishing) return;
		answers = answers.slice(0, -1);
		hot = null;
		shownAt = Date.now();
	}

	function key(e: KeyboardEvent) {
		if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
		if (/^(TEXTAREA|INPUT|SELECT)$/.test((e.target as HTMLElement).tagName)) return;
		if (e.key === 'ArrowLeft') choose('low');
		else if (e.key === 'ArrowRight') choose('high');
		else if (e.key === ' ') {
			// Space on a focused button would also click it
			if ((e.target as HTMLElement).tagName === 'BUTTON') return;
			choose('same');
		} else if (e.key === 'Backspace') back();
		else return;
		e.preventDefault();
	}
</script>

<svelte:window onkeydown={key} />

<div class="body">
	<main class="col">
		<div class="head">
			<ol class="dots" aria-label={`Pair ${Math.min(answers.length + 1, pairs.length)} of ${pairs.length}`}>
				{#each pairs as p, i (p.id)}
					<li class:done={i < answers.length} class:now={i === answers.length}></li>
				{/each}
				<span class="count dx-label">{Math.min(answers.length + 1, pairs.length)} of {pairs.length} pairs</span>
			</ol>
			<span class="time dx-faint"><Timer size={15} aria-hidden="true" />{timeLeft}</span>
		</div>

		{#if pair && !done}
			{#key pair.id}
				<div class="ask" in:dissolve={{ duration: 220 }}>
					<header class="intro">
						<span class="eyebrow">Would you rather</span>
						<h1 class="q">{pair.situation}</h1>
					</header>

					<section class="cards">
						{#each [{ side: 'low' as const, telling: pair.low }, { side: 'high' as const, telling: pair.high }] as s (s.side)}
							<TellingCard
								telling={s.telling}
								side={s.side}
								pole={moving ? moving[s.side].label : ''}
								from={pair.unitId ? (unitTitles[pair.unitId] ?? '') : ''}
								hot={hot === s.side}
								picked={picked === s.side || picked === 'same'}
								onpick={() => choose(s.side)}
								onhover={(on) => (hot = on ? s.side : hot === s.side ? null : hot)}
							/>
						{/each}
						<span class="or" aria-hidden="true">or</span>
					</section>
				</div>
			{/key}

			<div class="hint dx-faint">
				<kbd>←</kbd><kbd>→</kbd><span>to choose</span>
				<span class="sep">·</span>
				<kbd class="space">Space</kbd><span>if both feel the same</span>
				<Button variant="quiet" onclick={() => choose('same')}>Can’t decide</Button>
				{#if answers.length}
					<Button variant="quiet" onclick={back}>
						{#snippet icon()}<Undo2 size={14} aria-hidden="true" />{/snippet}
						Back
					</Button>
				{/if}
			</div>
		{:else}
			<div class="finishing">
				{#if error}
					<p class="dx-error" role="alert">Couldn’t work out your type: {error}</p>
					<Button variant="primary" onclick={() => onfinish($state.snapshot(answers))}>Try again</Button>
					<Button variant="quiet" onclick={back}>Back one pair</Button>
				{:else}
					<Loader kind="breathe" size={18} label="Working out your type" />
					<span class="dx-soft">Working out your type…</span>
				{/if}
			</div>
		{/if}
	</main>

	<aside class="side dx-pane">
		<header class="side-head">
			<span class="band" aria-hidden="true"><DotField energy={0.55} /></span>
			<h2 class="h2">Your dials</h2>
			<span class="live"><i class="pulse"></i>Settling as you choose</span>
		</header>

		<div class="dials">
			{#each catalog.dials as d (d.id)}
				{@const now = !done && d.id === pair?.dial}
				<div class="dial-row" class:now>
					<span class="meta">{now ? 'this pair' : `${answeredOf(answers, d.id)} of ${asks(pairs, d.id)}`}</span>
					<DialBar dial={d} value={now && preview !== null ? preview : dials[d.id]} from={now && preview !== null ? dials[d.id] : undefined} state={now ? 'drag' : 'rest'} />
					{#if now}
						<span class="preview">
							{#if hot}→ moves toward <b>{d[hot].label}</b>{:else}← {d.low.label} or {d.high.label} →{/if}
						</span>
					{/if}
				</div>
			{/each}
		</div>

		<footer class="lean">
			<span class="eyebrow">Leaning toward</span>
			{#if lean.length}
				<div class="lean-types">
					<TypeEmblem id={lean[0].id} size={44} />
					<div class="lean-name">
						<b>{lean[0].name}</b>
						{#if lean[1] && mix[1].share > 0}<span class="dx-faint">with some of <span class="dx-soft">{lean[1].name}</span></span>{/if}
					</div>
				</div>
			{:else}
				<p class="dx-faint wait">Choose a side to see where you land.</p>
			{/if}
			<p class="note dx-faint">Every dial picks between methods that work. Your picks set where each one starts; the tutor keeps checking what sticks.</p>
		</footer>
	</aside>
</div>

<style>
	.body {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 420px;
		gap: var(--dx-gap);
		min-block-size: 0;
	}
	.eyebrow {
		color: var(--dx-ink-3);
		font: 500 11.5px / 1.2 var(--dx-mono);
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}

	/* the pair */
	.col {
		display: grid;
		align-content: safe center;
		gap: 22px;
		inline-size: min(900px, 100%);
		justify-self: center;
		min-block-size: 0;
		padding: 18px 12px;
		overflow: auto;
	}
	.head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 28px;
	}
	.dots {
		display: flex;
		align-items: center;
		gap: 6px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.dots li {
		inline-size: 10px;
		block-size: 10px;
		border: 1px solid var(--dx-line-3);
		border-radius: 2px;
	}
	.dots li.done {
		border-color: var(--dx-ink-2);
		background: var(--dx-ink-2);
	}
	.dots li.now {
		border-color: var(--dx-accent);
		background: var(--dx-accent);
		box-shadow: 0 0 0 3px color-mix(in oklch, var(--dx-accent) 22%, transparent);
	}
	.count {
		margin-inline-start: 10px;
	}
	.time {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		font-size: 13.5px;
		white-space: nowrap;
	}
	.ask {
		display: grid;
		gap: 22px;
	}
	.intro {
		display: grid;
		gap: 10px;
	}
	.q {
		font: 600 28px / 1.2 var(--dx-sans);
		letter-spacing: -0.02em;
		text-wrap: balance;
	}
	.cards {
		position: relative;
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 16px;
		align-items: stretch;
	}
	.or {
		position: absolute;
		inset-block-start: 50%;
		inset-inline-start: 50%;
		translate: -50% -50%;
		display: grid;
		place-items: center;
		inline-size: 44px;
		block-size: 44px;
		border: 1px solid var(--dx-line-2);
		border-radius: 999px;
		background: var(--dx-pane-solid);
		color: var(--dx-ink-3);
		font-size: 13px;
		z-index: 1;
		pointer-events: none;
	}
	.hint {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 8px;
		font-size: 13px;
	}
	.hint kbd {
		font-size: 12px;
		line-height: 20px;
		min-inline-size: 24px;
	}
	.hint .space {
		padding: 0 8px;
	}
	.sep {
		margin-inline: 6px;
	}
	.finishing {
		display: grid;
		place-content: center;
		justify-items: center;
		gap: 12px;
		min-block-size: 420px;
	}

	/* the dials, settling */
	.side {
		display: grid;
		grid-template-rows: auto 1fr auto;
		min-block-size: 0;
		background-color: color-mix(in oklch, var(--dx-ground) 80%, var(--dx-pane));
	}
	.side-head {
		position: relative;
		display: grid;
		gap: 6px;
		padding: 24px 26px 18px;
		border-block-end: 1px solid var(--dx-line);
		overflow: hidden;
	}
	.band {
		position: absolute;
		inset: 0;
		opacity: 0.35;
		pointer-events: none;
	}
	.side-head > :not(.band) {
		position: relative;
	}
	.h2 {
		font: 600 18px / 1.2 var(--dx-sans);
		letter-spacing: -0.01em;
	}
	.live {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		color: var(--dx-ink-3);
		font: 400 12px / 1 var(--dx-mono);
	}
	.pulse {
		inline-size: 7px;
		block-size: 7px;
		border-radius: 999px;
		background: var(--dx-accent);
		box-shadow: 0 0 0 4px color-mix(in oklch, var(--dx-accent) 22%, transparent);
	}
	.dials {
		display: grid;
		align-content: safe center;
		gap: 4px;
		padding: 12px 14px;
		overflow: auto;
	}
	.dial-row {
		position: relative;
		display: grid;
		gap: 8px;
		padding: 12px 14px 13px;
		border: 1px solid transparent;
		border-radius: var(--dx-r);
	}
	.dial-row.now {
		border-color: color-mix(in oklch, var(--dx-accent) 45%, transparent);
		background: color-mix(in oklch, var(--dx-accent) 8%, var(--dx-sunk));
	}
	.meta {
		position: absolute;
		inset-block-start: 12px;
		inset-inline-end: 14px;
		color: var(--dx-ink-3);
		font: 400 11px / 1.3 var(--dx-mono);
	}
	.now .meta {
		color: var(--dx-accent-ink);
	}
	.preview {
		color: var(--dx-ink-3);
		font-size: 12.5px;
	}
	.preview b {
		color: var(--dx-ink);
		font-weight: 600;
	}
	.lean {
		display: grid;
		gap: 12px;
		padding: 18px 26px 22px;
		border-block-start: 1px solid var(--dx-line);
	}
	.lean-types {
		display: flex;
		align-items: center;
		gap: 14px;
	}
	.lean-name {
		display: grid;
		gap: 2px;
		font-size: 13.5px;
	}
	.lean-name b {
		font: 600 17px / 1.2 var(--dx-sans);
		letter-spacing: -0.01em;
	}
	.wait {
		font-size: 13.5px;
	}
	.note {
		font-size: 12.5px;
		line-height: 1.5;
	}
	@media (max-width: 1100px) {
		.body {
			grid-template-columns: 1fr;
		}
	}
	@media (max-width: 720px) {
		.cards {
			grid-template-columns: 1fr;
		}
		.or {
			display: none;
		}
	}
	@media (max-height: 880px) {
		.dial-row {
			padding-block: 8px 9px;
		}
		.side-head {
			padding-block: 16px 12px;
		}
	}
</style>
