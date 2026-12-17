<script lang="ts">
	import { untrack } from 'svelte';
	import { fly } from 'svelte/transition';
	import Users from '@lucide/svelte/icons/users';
	import X from '@lucide/svelte/icons/x';
	import Button from '#lib/dx/Button.svelte';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { dissolve } from '#lib/dx/dither.ts';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import Markdown from '#lib/components/Markdown.svelte';
	import FlipCard from '#lib/components/study/FlipCard.svelte';
	import { nudge } from '#lib/components/study/SureRail.svelte';
	import type { Rating } from '#lib/api/bindings.ts';
	import { clozeHide } from '#lib/model.ts';
	import Back from './Back.svelte';
	import Choices from './Choices.svelte';
	import Keys, { type Before } from './Keys.svelte';
	import Meta from './Meta.svelte';
	import Sky from './Sky.svelte';
	import Sure from './Sure.svelte';
	import { COURSE, ITEMS, REASON, START, TOTAL } from './data.ts';
	import { rightChoice, splitChoices } from './mc.ts';
	import { TODAY, pickable, type Spec } from './spec.ts';

	/**
	 * The Review page at desktop size (1400 × 900) on the sky, its card drawn by the app's FlipCard: today's card
	 * (spec.ts) with the parts a question changes. Live in Look closer: pick a choice (click or 1–4), say how sure
	 * (click, ← →, or 1–0 when the choices don't take digits), Space turns the card, 1 / 2 (Shift for Hard / Easy)
	 * grade it and the next of his four cards arrives. As a picture it draws only the side up, once it comes into view.
	 */
	let props: Partial<Spec> = $props();
	const s: Spec = $derived({ ...TODAY, ...props });

	let root = $state<HTMLElement>();
	let shown = $state(false);
	let live = $state(false);
	$effect(() => {
		const el = root;
		if (!el) return;
		live = !el.closest('[inert]');
		const io = new IntersectionObserver(([e]) => {
			if (!e.isIntersecting) return;
			shown = true;
			io.disconnect();
		});
		io.observe(el);
		return () => io.disconnect();
	});

	// the session: which of the four cards (n), and where in the twelve
	let n = $state(0);
	const init = untrack(() => ({ ...TODAY, ...props }));
	let picked = $state<number | null>(init.picked);
	let sure = $state<number | null>(init.sureAt);
	let revealed = $state(init.revealed);
	let response = $state('');
	let answer = $state<HTMLTextAreaElement>();

	const item = $derived(ITEMS[n % ITEMS.length]);
	const card = $derived(item.card);
	const mc = $derived(splitChoices(card.front));
	const right = $derived(mc ? rightChoice(card.back, mc.choices.length) : null);
	const typed = $derived(card.kind === 'problem' || card.kind === 'explain');
	const picks = $derived(!!mc && pickable(s.choices));
	const needSure = $derived(s.sure !== 'reveal' && sure === null);
	const at = $derived(START + n);

	function next() {
		n++;
		picked = null;
		sure = null;
		revealed = false;
		response = '';
	}
	function reveal() {
		if (needSure) return;
		revealed = true;
	}
	function grade(_r: Rating) {
		if (revealed) next();
	}
	function sureAndTurn(v: number) {
		sure = v;
		revealed = true;
	}

	const before: Before[] = $derived.by(() => {
		if (s.sure === 'reveal')
			return [
				{ name: 'Guess', kbd: 'g', onclick: () => sureAndTurn(3), disabled: typed && !response.trim() },
				{ name: 'Unsure', kbd: 'u', onclick: () => sureAndTurn(6), disabled: typed && !response.trim() },
				{ name: 'Sure', kbd: 's', onclick: () => sureAndTurn(9), disabled: typed && !response.trim() }
			];
		const ask = s.keys === 'today' ? (picks ? 'first, how sure? ← →' : 'first, how sure? press 1 to 0') : 'first, how sure?';
		if (typed)
			return [
				{ name: 'Check', kbd: 'enter', hint: needSure ? ask : undefined, disabled: needSure || !response.trim(), onclick: reveal },
				{ name: 'Just show me', minor: true, disabled: needSure, onclick: reveal }
			];
		return [{ name: 'Show the answer', kbd: 'space', hint: needSure ? ask : undefined, disabled: needSure, onclick: reveal }];
	});

	function key(e: KeyboardEvent) {
		if (!live || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
		const t = e.target as HTMLElement;
		if (/^(TEXTAREA|INPUT)$/.test(t.tagName)) {
			if (e.key === 'Enter' && !e.shiftKey && typed && !revealed && response.trim() && !needSure) {
				e.preventDefault();
				reveal();
			}
			return;
		}
		if (!revealed) {
			if (picks && /^[1-9]$/.test(e.key) && Number(e.key) <= mc!.choices.length) picked = Number(e.key) - 1;
			else if (s.sure === 'reveal' && /^[gus]$/.test(e.key) && (!typed || response.trim())) sureAndTurn(e.key === 'g' ? 3 : e.key === 'u' ? 6 : 9);
			else if (s.sure !== 'reveal' && !picks && /^[0-9]$/.test(e.key)) sure = e.key === '0' ? 10 : Number(e.key);
			else if (s.sure !== 'reveal' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) sure = nudge(sure, e.key === 'ArrowRight' ? 1 : -1);
			else if (e.key === ' ' || e.key === 'Enter') {
				if (typed && !response.trim()) answer?.focus();
				else if (s.sure !== 'reveal') reveal();
			} else return;
			e.preventDefault();
			return;
		}
		if (e.code === 'Digit1' || e.code === 'Digit2') {
			e.preventDefault();
			grade(e.code === 'Digit1' ? (e.shiftKey ? 'hard' : 'again') : e.shiftKey ? 'easy' : 'good');
		}
	}

	/** the question's text on the front: the prompt alone when the choices are drawn apart, a cloze with its blanks */
	const asked = $derived(mc && s.choices !== 'bullets' ? mc.prompt : card.kind === 'cloze' ? clozeHide(card.front) : card.front);
	const metaStyle = $derived(s.meta === 'bottom' ? 'bottom' : s.meta);
	const showSure = $derived(s.sure === 'after' ? !(picks && picked === null) && !(typed && !response.trim()) : s.sure !== 'reveal');
	const SIZES = {
		big: { q: 39, c: 22, asked: 17, a: 29, w: 19 },
		calm: { q: 30, c: 19, asked: 15, a: 24, w: 17 },
		small: { q: 23, c: 16, asked: 14, a: 20, w: 15 }
	};
	const z = $derived(SIZES[s.size]);
</script>

<svelte:window onkeydown={key} />

{#snippet meta(where: 'top' | 'bottom')}
	{#if s.meta !== 'gone' && (where === 'bottom') === (s.meta === 'bottom') && s.look !== 'number'}
		<Meta style={metaStyle === 'gone' ? 'today' : metaStyle} unit={item.unitTitle} reason={REASON[item.reason]} {at} total={TOTAL} />
	{/if}
{/snippet}

{#snippet question()}
	<div class="question">
		<Markdown text={asked} />
	</div>
{/snippet}

{#snippet answerPart()}
	{#if mc && s.choices !== 'bullets'}
		<Choices choices={mc.choices} style={s.choices} {picked} bracket={s.look === 'prompt'} onpick={(i) => (picked = i)} />
	{/if}
	{#if typed}
		<textarea
			bind:this={answer}
			class="dx-textarea answerbox"
			bind:value={response}
			rows={5}
			placeholder={s.sure !== 'reveal' && needSure && s.sure !== 'after' ? 'First, how sure are you?' : 'Work it out. Steps count.'}
			disabled={s.sure !== 'reveal' && s.sure !== 'after' && needSure}
			aria-label="Your answer"
		></textarea>
	{/if}
{/snippet}

{#snippet surePart()}
	{#if s.sure === 'reveal'}
		<p class="dx-label">How sure? Say it with a key below; that turns the card.</p>
	{:else if showSure && s.sure !== 'gauge'}
		{#if s.sure === 'after'}
			<div in:fly={{ y: 12, duration: 260 }}><Sure style="squares" bind:value={sure} /></div>
		{:else}
			<Sure style={s.sure} bind:value={sure} />
		{/if}
	{/if}
{/snippet}

<div
	bind:this={root}
	class="screen look-{s.look}"
	class:pixel={s.pixel}
	class:math={s.math}
	class:centre={s.centre}
	style:--rc-q="{z.q}px"
	style:--rc-c="{z.c}px"
	style:--rc-asked="{z.asked}px"
	style:--rc-a="{z.a}px"
	style:--rc-w="{z.w}px"
>
	<Sky />
	{#if s.look === 'bare'}<div class="scrim" aria-hidden="true"></div>{/if}
	<div class="progress" role="progressbar" aria-label="Session progress" aria-valuemin={0} aria-valuemax={TOTAL} aria-valuenow={at}>
		<div class="bar" style:inline-size={`${(at / TOTAL) * 100}%`}><DitherFill ramp="right" from={0.3} to={1} cell={2} colors={ink.sweep} /></div>
	</div>
	<header class="top">
		<span class="dx-icon"><X /></span>
		<span class="dx-label">{COURSE} · review</span>
		<Button variant="quiet">{#snippet icon()}<Users />{/snippet}Study together</Button>
	</header>

	<main class="stage">
		{#if shown}
			{#key n}
				<div class="deck" in:dissolve={{ duration: 200 }}>
					<div class="cardwrap">
						{#if s.look === 'dither'}<div class="ring" aria-hidden="true"><DitherFill ramp="flat" from={0.22} to={0.22} cell={3} /></div>{/if}
						<FlipCard card={`${n}-${card.id}`} {revealed}>
							{#snippet front()}
								{#if !revealed || live}
									{#if s.look === 'split'}
										<div class="splitf">
											<div class="l">{@render meta('top')}{@render question()}{@render meta('bottom')}</div>
											<div class="r">{@render answerPart()}{@render surePart()}</div>
										</div>
									{:else if s.look === 'number'}
										<div class="numf">
											<div class="count">
												<span class="big dx-pixel">{String(at + 1).padStart(2, '0')}</span>
												<span class="dx-label">of {TOTAL}</span>
												<span class="dx-label unit">{item.unitTitle}<br />{REASON[item.reason]}</span>
											</div>
											<div class="rest">{@render question()}{@render answerPart()}{@render surePart()}</div>
										</div>
									{:else}
										<div class="front" class:gauged={s.sure === 'gauge'}>
											{@render meta('top')}
											{@render question()}
											{@render answerPart()}
											{@render surePart()}
											{@render meta('bottom')}
										</div>
									{/if}
									{#if s.sure === 'gauge'}<Sure style="gauge" bind:value={sure} />{/if}
								{/if}
							{/snippet}
							{#snippet back()}
								{#if revealed || live}
									<div class="backside">
										<Back {card} {mc} {right} {picked} {response} style={s.back} split={s.look === 'split'} />
									</div>
								{/if}
							{/snippet}
						</FlipCard>
					</div>
					<Keys style={s.keys} {revealed} {before} ongrade={grade} />
					<button type="button" class="dx-link change" class:unseen={!revealed} inert={!revealed}>Change this card</button>
				</div>
			{/key}
		{/if}
	</main>
</div>

<style>
	.screen {
		position: relative;
		display: flex;
		flex-direction: column;
		block-size: 100%;
		overflow: hidden;
		color: var(--dx-ink);
		font-family: var(--dx-sans);
		font-size: 14px;
		line-height: 1.5;
	}
	.screen :global(*) {
		box-sizing: border-box;
	}
	.progress {
		position: relative;
		flex: none;
		block-size: 6px;
		background: var(--dx-line);
	}
	.bar {
		position: absolute;
		inset-block: 0;
		inset-inline-start: 0;
	}
	.top {
		position: relative;
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 10px 14px;
	}
	.top :global(.together),
	.top :global(button) {
		margin-inline-start: auto;
	}
	.stage {
		position: relative;
		flex: 1;
		display: flex;
		flex-direction: column;
		inline-size: 100%;
		max-inline-size: 1390px;
		margin-inline: auto;
		padding: 18px 70px 40px;
		overflow: auto;
		scrollbar-width: none;
		min-block-size: 0;
	}
	.deck {
		flex: 1;
		display: grid;
		grid-template-rows: 1fr auto;
		gap: 10px;
	}
	.cardwrap {
		position: relative;
		display: grid;
	}
	.cardwrap > :global(.flip) {
		min-inline-size: 0;
	}
	.change {
		justify-self: center;
	}
	.unseen {
		visibility: hidden;
	}

	/* the card's sides */
	.cardwrap :global(.side) {
		padding: 44px 56px;
	}
	.front,
	.l,
	.r,
	.rest,
	.backside {
		display: grid;
		gap: 30px;
		align-content: start;
	}
	.question {
		font-size: var(--rc-q);
		line-height: 1.25;
		letter-spacing: -0.01em;
		color: var(--dx-ink);
	}
	.answerbox {
		font-size: 18px;
		line-height: 1.45;
	}
	.front.gauged {
		padding-inline-end: 64px;
	}

	/* type: labels in the pixel font, maths a notch smaller, the words centred */
	.pixel {
		--dx-mono: var(--dx-pixel);
	}
	.pixel :global(.dx-label) {
		font-size: 13px;
	}
	.math :global(.katex) {
		font-size: 0.9em;
	}
	.centre .question,
	.centre :global(.dx-label),
	.centre :global(.asked),
	.centre :global(.answertext) {
		text-align: center;
	}
	.centre .front {
		justify-items: center;
	}
	.centre .front > :global(*) {
		inline-size: 100%;
		max-inline-size: 980px;
	}
	.centre :global(.chips) {
		justify-content: center;
	}
	.centre :global(aside .dx-label) {
		text-align: start;
	}
	.centre .question :global(ul) {
		padding: 0;
		list-style-position: inside;
	}

	/* a calm card in the middle, with more air */
	.look-calm .stage {
		max-inline-size: 1040px;
		padding: 34px 60px 44px;
	}
	.look-calm .deck {
		gap: 18px;
	}
	.look-calm .cardwrap :global(.side) {
		padding: 60px 72px;
		gap: 36px;
	}
	.look-calm .front {
		gap: 36px;
	}

	/* the compact card, the sky all round */
	.look-compact .stage {
		max-inline-size: 760px;
		padding: 60px 40px 60px;
	}
	.look-compact .deck {
		flex: none;
		gap: 14px;
	}
	.look-compact .cardwrap :global(.side) {
		padding: 30px 34px;
	}
	.look-compact .front,
	.look-compact .backside {
		gap: 22px;
	}

	/* borderless: the words on the sky, darkened a little behind them */
	.scrim {
		position: absolute;
		inset: 0;
		background: radial-gradient(ellipse 60% 55% at 50% 48%, color-mix(in oklch, var(--dx-ground) 86%, transparent), transparent);
	}
	.look-bare .cardwrap :global(.face) {
		background: none;
		border-color: transparent;
	}
	.look-bare .stage {
		max-inline-size: 1120px;
	}

	/* a frame of the accent's dither */
	.ring {
		position: absolute;
		inset: -12px;
	}
	.look-dither .cardwrap {
		margin: 12px;
	}
	.look-dither .cardwrap :global(.face) {
		border-color: color-mix(in oklch, var(--dx-accent) 40%, transparent);
	}

	/* paper: the theme's ink as the page, its ground as the words */
	.look-paper .cardwrap :global(.face) {
		--dx-ink: oklch(0.2 0.03 var(--dx-h));
		--dx-ink-2: oklch(0.33 0.03 var(--dx-h));
		--dx-ink-3: oklch(0.47 0.03 var(--dx-h));
		--dx-line: oklch(0.25 0.03 var(--dx-h) / 0.1);
		--dx-line-2: oklch(0.25 0.03 var(--dx-h) / 0.2);
		--dx-line-3: oklch(0.25 0.03 var(--dx-h) / 0.36);
		--dx-sunk: oklch(0.89 0.02 var(--dx-h));
		--dx-pane-solid: oklch(0.94 0.018 var(--dx-h));
		--dx-pane-2: oklch(0.96 0.015 var(--dx-h));
		--dx-accent-ink: oklch(0.45 0.15 var(--dx-h));
		--dx-right-ink: oklch(0.42 0.17 var(--dx-right-h));
		--dx-wrong-ink: oklch(0.5 0.16 var(--dx-wrong-h));
		color: var(--dx-ink);
		background: var(--dx-pane-solid);
		border-color: transparent;
	}
	.look-paper .stage {
		max-inline-size: 1160px;
	}

	/* question left, choices right */
	.splitf {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr);
		gap: 56px;
		align-items: center;
	}
	.splitf .r {
		padding-inline-start: 56px;
		border-inline-start: 1px solid var(--dx-line);
	}

	/* a terminal prompt */
	.look-prompt .cardwrap :global(.face) {
		--dx-sans: var(--dx-mono);
		background: color-mix(in oklch, var(--dx-ground) 70%, var(--dx-pane-solid));
		font-family: var(--dx-mono);
	}
	.look-prompt .question {
		font-family: var(--dx-mono);
		font-size: calc(var(--rc-q) * 0.8);
		letter-spacing: -0.02em;
	}
	.look-prompt .question::before {
		content: '> ';
		color: var(--dx-accent-ink);
	}
	.look-prompt .question :global(.md) {
		display: inline;
	}
	.look-prompt .question :global(p) {
		display: inline;
	}
	.look-prompt .question::after {
		content: '';
		display: inline-block;
		inline-size: 0.55em;
		block-size: 1em;
		margin-inline-start: 0.2em;
		vertical-align: -0.12em;
		background: var(--dx-accent);
		animation: blink 1.1s steps(1) infinite;
	}
	@keyframes blink {
		50% {
			opacity: 0;
		}
	}

	/* the card's number, big */
	.numf {
		display: grid;
		grid-template-columns: 200px minmax(0, 1fr);
		gap: 48px;
	}
	.count {
		display: grid;
		align-content: start;
		gap: 6px;
		padding-inline-end: 40px;
		border-inline-end: 1px solid var(--dx-line);
	}
	.count .big {
		font-size: 120px;
		line-height: 0.9;
		color: var(--dx-accent-ink);
	}
	.count .unit {
		margin-block-start: 18px;
	}

	/* an index card: a band on top, ruled lines, a margin line */
	.look-index .stage {
		max-inline-size: 1200px;
	}
	.look-index .cardwrap :global(.face) {
		background:
			linear-gradient(var(--dx-accent), var(--dx-accent)) 0 0 / 100% 4px no-repeat,
			linear-gradient(90deg, transparent 90px, color-mix(in oklch, var(--dx-a1) 70%, transparent) 90px 92px, transparent 92px),
			repeating-linear-gradient(transparent 0 55px, color-mix(in oklch, var(--dx-line) 70%, transparent) 55px 56px) 0 24px,
			var(--dx-pane-solid);
	}
	.look-index .cardwrap :global(.side) {
		padding: 52px 56px 44px 124px;
	}
</style>
