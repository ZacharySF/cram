<script lang="ts">
	import Share2 from '@lucide/svelte/icons/share-2';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Button from '#lib/dx/Button.svelte';
	import Meter from '#lib/dx/Meter.svelte';
	import { cssVars } from '#lib/dx/theme.svelte.ts';
	import { pct, recallWords } from '#lib/format.ts';
	import { lab } from '../../lab.svelte.ts';
	import { rkVars } from '../../looks.ts';
	import FieldFill from '../FieldFill.svelte';
	import PkButton from '../picked/PkButton.svelte';
	import '../picked/pk.css';
	import '@fontsource-variable/ibm-plex-sans';
	import '@fontsource/ibm-plex-mono/400.css';
	import '@fontsource/ibm-plex-mono/500.css';
	import '@fontsource-variable/space-grotesk';
	import '@fontsource/atkinson-hyperlegible/400.css';
	import '@fontsource/atkinson-hyperlegible/700.css';
	import '@fontsource/instrument-serif/400.css';
	import '@fontsource-variable/geist';
	import '@fontsource-variable/bricolage-grotesque';
	import '@fontsource-variable/dm-sans';
	import { COURSE, UNITS, type UnitStatus } from '../data.ts';

	/**
	 * q2: one type specimen (the course home's header, a course card, unit rows, a button row and the two big numbers)
	 * drawn the same way for every option, so only the fonts change. `today` is CRAM's dx world; A–D sit on the lab's
	 * Rika theme; E–H sit on today's colours, field and square panes with q3 D's pills (pk.css), only the fonts differ.
	 * The foot names each role's font, set in that font.
	 */
	type Kind = 'today' | 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H';
	type PkKind = 'E' | 'F' | 'G' | 'H';
	let { kind }: { kind: Kind } = $props();

	const HEROS = '"TeX Gyre Heros", "Helvetica Neue", Helvetica, Arial, sans-serif';
	const INTER = '"Inter Variable", -apple-system, "Segoe UI", sans-serif';
	const UI: Record<'A' | 'B' | 'C' | 'D', string> = { A: HEROS, B: INTER, C: HEROS, D: INTER };
	const PLEX = '"IBM Plex Sans Variable", sans-serif';
	const PLEX_MONO = '"IBM Plex Mono", monospace';
	const SPACE = '"Space Grotesk Variable", sans-serif';
	const ATKINSON = '"Atkinson Hyperlegible", sans-serif';
	const INSTRUMENT = '"Instrument Serif", serif';
	const GEIST = '"Geist Variable", sans-serif';
	const BRICOLAGE = '"Bricolage Grotesque Variable", sans-serif';
	const DM = '"DM Sans Variable", sans-serif';
	/** E–H font roles: interface, page/card titles (+ weight), big numbers and inline figures (+ weight), tags, wordmark. */
	const FONTS: Record<PkKind, Record<string, string>> = {
		E: { ui: PLEX, title: PLEX, tw: '600', num: PLEX_MONO, nw: '400', tag: PLEX_MONO, word: PLEX },
		F: { ui: ATKINSON, title: SPACE, tw: '600', num: SPACE, nw: '500', tag: ATKINSON, word: SPACE },
		G: { ui: GEIST, title: INSTRUMENT, tw: '400', num: INSTRUMENT, nw: '400', tag: GEIST, word: GEIST },
		H: { ui: DM, title: BRICOLAGE, tw: '700', num: BRICOLAGE, nw: '600', tag: DM, word: BRICOLAGE }
	};

	const KEY: Record<Kind, { role: string; font: string; f: string }[]> = {
		today: [
			{ role: 'Wordmark, titles, numbers', font: 'Geist Pixel', f: 'pixel' },
			{ role: 'Labels, buttons, chips', font: 'Geist Mono', f: 'mono' },
			{ role: 'Body', font: 'Hanken Grotesk', f: 'sans' }
		],
		A: [{ role: 'Everything', font: 'TeX Gyre Heros (Helvetica)', f: 'ui' }, { role: 'Labels', font: 'Heros 600, sentence case', f: 'label' }],
		B: [
			{ role: 'Interface', font: 'Inter', f: 'ui' },
			{ role: 'Page titles', font: 'Fraunces', f: 'serif' },
			{ role: 'Figures', font: 'JetBrains Mono', f: 'code' }
		],
		C: [
			{ role: 'Interface', font: 'TeX Gyre Heros (Helvetica)', f: 'ui' },
			{ role: 'Wordmark, big numbers', font: 'Geist Pixel', f: 'pixel' }
		],
		D: [
			{ role: 'Interface', font: 'Inter', f: 'ui' },
			{ role: 'Wordmark', font: 'Fredoka', f: 'word' },
			{ role: 'Big figures', font: 'Inter 300', f: 'light' }
		],
		E: [
			{ role: 'Interface', font: 'IBM Plex Sans', f: 'ui' },
			{ role: 'Page titles', font: 'IBM Plex Sans 600', f: 'title' },
			{ role: 'Figures and tags', font: 'IBM Plex Mono', f: 'num' }
		],
		F: [
			{ role: 'Body and labels', font: 'Atkinson Hyperlegible', f: 'ui' },
			{ role: 'Titles and big numbers', font: 'Space Grotesk', f: 'title' }
		],
		G: [
			{ role: 'Interface', font: 'Geist Sans', f: 'ui' },
			{ role: 'Page titles, big numbers', font: 'Instrument Serif', f: 'title' }
		],
		H: [
			{ role: 'Interface', font: 'DM Sans', f: 'ui' },
			{ role: 'Titles, numbers, wordmark', font: 'Bricolage Grotesque', f: 'title' }
		]
	};
	const PK_TONE: Record<UnitStatus, string | undefined> = {
		mastered: undefined,
		learning: 'var(--dx-ink-2)',
		due: 'var(--dx-accent)',
		new: undefined,
		locked: 'var(--dx-ink-3)'
	};

	const STATUS: Record<UnitStatus, { word: string; tone: string }> = {
		mastered: { word: 'Mastered', tone: 'var(--rk-tile-3)' },
		learning: { word: 'Learning', tone: 'var(--rk-tile-2)' },
		due: { word: 'Due', tone: 'var(--rk-tile-5)' },
		new: { word: 'New', tone: 'var(--rk-mute)' },
		locked: { word: 'Locked', tone: 'var(--rk-dim)' }
	};
	const ROWS = ['u7', 'u6', 'u8'].map((id) => UNITS.find((u) => u.id === id)!);
	const LINES: Record<string, string> = {
		u7: 'z depends on t through both x and y; each path adds its own rate.',
		u6: 'Hold every other variable still and differentiate along one axis.',
		u8: 'The direction of steepest ascent, and how fast f climbs along any other.'
	};
	const [examLabel, examDate] = COURSE.exam.split(' · ');

	const today = $derived(kind === 'today');
	const pk = $derived(kind === 'E' || kind === 'F' || kind === 'G' || kind === 'H');
	const dx = $derived(today || pk);
	const style = $derived.by(() => {
		if (kind === 'today') return cssVars();
		if (kind === 'E' || kind === 'F' || kind === 'G' || kind === 'H') {
			const f = FONTS[kind];
			return `${cssVars()}; --t-ui: ${f.ui}; --t-title: ${f.title}; --t-tw: ${f.tw}; --t-num: ${f.num}; --t-nw: ${f.nw}; --t-tag: ${f.tag}; --t-word: ${f.word}`;
		}
		return rkVars(lab.look, { '--rk-font-ui': UI[kind] });
	});
</script>

<div class="spec k-{kind}" class:dx class:pkm={pk} class:rk={!dx} {style}>
	{#if dx}<FieldFill />{/if}
	<div class="page">
		<header class="top" class:dx-pane={today} class:pk-pane={pk} class:rk-bar={!dx}>
			<span class="word">{#if kind === 'D'}cram<span class="bang">!</span>{:else if kind === 'H'}cram{:else}CRAM{/if}</span>
			<span class="crumb label">{COURSE.code}</span>
			<span class="grow"></span>
			<span class="label">{examLabel} · {examDate}</span>
		</header>

		<section class="head">
			<p class="label">{COURSE.code} · {COURSE.units} units · {COURSE.mastered} mastered</p>
			<h1 class="title">{COURSE.title}</h1>
			<p class="body lede">Review what is due first, then learn the chain rule with the tutor. About {COURSE.todayMin} minutes today keeps you on track for {examLabel}.</p>
			<div class="buttons">
				{#if today}
					<Button variant="primary"><span class="begin">Begin</span><span class="step">Review · {COURSE.due} due</span></Button>
					<Button variant="secondary">{#snippet icon()}<Share2 />{/snippet}Share</Button>
					<Button variant="quiet">New quiz</Button>
				{:else if pk}
					<PkButton variant="primary" size="lg">Begin review · {COURSE.due}</PkButton>
					<PkButton variant="secondary" size="lg" icon={Share2}>Share</PkButton>
					<PkButton variant="quiet" size="lg">New quiz</PkButton>
				{:else}
					<span class="rk-btn lg primary btn">Begin review · {COURSE.due}</span>
					<span class="rk-btn lg btn"><Share2 />Share</span>
					<span class="rk-btn lg quiet btn">New quiz</span>
				{/if}
			</div>
		</section>

		<div class="grid">
			<article class="card" class:dx-pane={today} class:pk-pane={pk} class:rk-panel={!dx}>
				<header class="card-head">
					<h2 class="card-title">{COURSE.code}</h2>
					<ArrowRight />
				</header>
				<p class="body sub">{COURSE.title}</p>
				<div class="chips">
					{#if today}
						<span class="dx-chip chip">Learning</span>
						<span class="dx-chip chip">Due {COURSE.due}</span>
						<span class="dx-chip chip">Exam in {COURSE.daysLeft}d</span>
					{:else if pk}
						<span class="pk-chip chip"><span class="pk-dot"></span>Learning</span>
						<span class="pk-chip chip" style:--tone="var(--dx-accent)"><span class="pk-dot"></span>Due {COURSE.due}</span>
						<span class="pk-chip chip"><span class="pk-dot"></span>Exam in {COURSE.daysLeft}d</span>
					{:else}
						<span class="rk-chip chip" style:--tone={STATUS.learning.tone}><span class="rk-dot"></span>Learning</span>
						<span class="rk-chip chip" style:--tone={STATUS.due.tone}><span class="rk-dot"></span>Due {COURSE.due}</span>
						<span class="rk-chip chip"><span class="rk-dot"></span>Exam in {COURSE.daysLeft}d</span>
					{/if}
				</div>
				<div class="recall">
					<div class="line">
						<span class="label">Recall</span>
						<span class="label">{recallWords(COURSE.recall)} · <span class="fig">{pct(COURSE.recall)}</span></span>
					</div>
					{#if dx}
						<Meter value={COURSE.recall} mark={0.9} label="Recall" />
					{:else}
						<div class="rk-bar-meter"><i style:inline-size={pct(COURSE.recall)}></i></div>
					{/if}
				</div>
			</article>

			<section class="units" class:dx-pane={today} class:pk-pane={pk} class:rk-panel={!dx}>
				<span class="label pad">Units</span>
				{#each ROWS as u (u.id)}
					<div class="unit">
						<div class="unit-main">
							<span class="label">{u.module}</span>
							<span class="unit-title">{u.title}</span>
							<span class="body unit-line">{LINES[u.id]}</span>
						</div>
						{#if today}
							<span class="dx-chip chip">{STATUS[u.status].word}</span>
						{:else if pk}
							<span class="pk-chip chip" style:--tone={PK_TONE[u.status]}><span class="pk-dot"></span>{STATUS[u.status].word}</span>
						{:else}
							<span class="rk-chip chip" style:--tone={STATUS[u.status].tone}><span class="rk-dot"></span>{STATUS[u.status].word}</span>
						{/if}
					</div>
				{/each}
			</section>

			<section class="numbers">
				<div class="big">
					<span class="label">Due today</span>
					<span class="num">{COURSE.due}</span>
					<span class="body quiet">cards across 4 units</span>
				</div>
				<div class="big">
					<span class="label">Recall</span>
					<span class="num">{pct(COURSE.recall)}</span>
					<span class="body quiet">{recallWords(COURSE.recall)}, aiming for 90%</span>
				</div>
			</section>
		</div>

		<footer class="key">
			{#each KEY[kind] as r (r.role)}
				<span class="key-item"><span class="label">{r.role}</span><span class="key-font f-{r.f}">{r.font}</span></span>
			{/each}
		</footer>
	</div>
</div>

<style>
	/* ---- shared structure: identical for every option ---- */
	.spec p,
	.spec h1,
	.spec h2 {
		margin: 0;
	}
	.spec {
		position: relative;
		overflow: hidden;
	}
	.page {
		position: relative;
		z-index: 1;
		display: grid;
		grid-template-rows: auto auto minmax(0, 1fr) auto;
		gap: 34px;
		block-size: 100%;
		padding: 0 56px 32px;
	}
	.top {
		display: flex;
		align-items: center;
		gap: 18px;
		min-block-size: 52px;
		margin: 0 -56px;
		padding: 0 56px;
	}
	.grow {
		flex: 1;
	}
	.head {
		display: grid;
		gap: 12px;
		max-inline-size: 900px;
	}
	.lede {
		max-inline-size: 64ch;
	}
	.buttons {
		display: flex;
		gap: 8px;
		margin-block-start: 8px;
	}
	.grid {
		display: grid;
		grid-template-columns: 380px minmax(0, 1fr) 300px;
		gap: 20px;
		align-items: start;
	}
	.card {
		display: grid;
		gap: 12px;
		padding: 18px 18px 16px;
	}
	.card-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
	.card-head :global(svg) {
		inline-size: 16px;
		block-size: 16px;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.recall {
		display: grid;
		gap: 6px;
	}
	.line {
		display: flex;
		justify-content: space-between;
		gap: 8px;
	}
	.units {
		display: grid;
		padding: 14px 0 4px;
	}
	.pad {
		padding: 0 18px 6px;
	}
	.unit {
		display: flex;
		align-items: center;
		gap: 16px;
		padding: 12px 18px;
	}
	.unit-main {
		flex: 1;
		display: grid;
		gap: 2px;
		min-inline-size: 0;
	}
	.numbers {
		display: grid;
		gap: 28px;
	}
	.big {
		display: grid;
		gap: 6px;
	}
	.num {
		font-size: 76px;
		line-height: 1;
		font-variant-numeric: tabular-nums;
	}
	.key {
		display: flex;
		flex-wrap: wrap;
		gap: 10px 36px;
		padding-block-start: 16px;
	}
	.key-item {
		display: grid;
		gap: 2px;
	}
	.key-font {
		font-size: 20px;
		line-height: 1.2;
	}

	/* ---- today: CRAM's dx world ---- */
	.k-today {
		background: var(--dx-ground);
	}
	.k-today .top {
		margin: var(--dx-gap) calc(var(--dx-gap) - 56px) 0;
		padding: 0 14px;
	}
	.k-today .word {
		font-family: var(--dx-pixel);
		font-size: 22px;
		letter-spacing: 0.02em;
	}
	.k-today .label {
		font-family: var(--dx-mono);
		font-size: 11px;
		color: var(--dx-ink-3);
	}
	.k-today .crumb {
		color: var(--dx-ink-2);
		font-size: 12px;
	}
	.k-today .title {
		font-family: var(--dx-pixel);
		font-weight: 400;
		font-size: 26px;
		line-height: 1.1;
	}
	.k-today .body {
		font-family: var(--dx-sans);
		font-size: 14px;
		color: var(--dx-ink-2);
	}
	.k-today .lede {
		font-size: 15px;
	}
	.k-today .card-title {
		font-family: var(--dx-pixel);
		font-weight: 400;
		font-size: 24px;
		line-height: 1.1;
	}
	.k-today .card-head :global(svg) {
		color: var(--dx-ink-3);
	}
	.k-today .sub {
		font-size: 13.5px;
		margin-block-start: -6px;
	}
	.k-today .units .unit + .unit {
		border-block-start: 1px solid var(--dx-line);
	}
	.k-today .unit-title {
		font-family: var(--dx-sans);
		font-size: 15px;
		font-weight: 600;
	}
	.k-today .num {
		font-family: var(--dx-pixel);
	}
	.k-today .quiet {
		color: var(--dx-ink-3);
	}
	.k-today .begin {
		font-weight: 700;
	}
	.k-today .step {
		font-weight: 400;
		opacity: 0.72;
		margin-inline-start: 4px;
	}
	.k-today .key {
		border-block-start: 1px solid var(--dx-line);
	}
	.k-today .f-pixel {
		font-family: var(--dx-pixel);
	}
	.k-today .f-mono {
		font-family: var(--dx-mono);
		font-size: 16px;
	}
	.k-today .f-sans {
		font-family: var(--dx-sans);
	}

	/* ---- A–D: Rika's type on the lab's theme; only the font rules below differ between them ---- */
	.rk .top {
		display: flex;
		padding: 0 56px;
	}
	.rk .word {
		font: 700 20px / 1 var(--rk-font-ui);
		letter-spacing: 0.01em;
	}
	.rk .label {
		color: var(--rk-dim);
		font: 600 13.5px / 1.3 var(--rk-font-ui);
	}
	.rk .crumb {
		color: var(--rk-mute);
		font-weight: 400;
		font-size: 15px;
	}
	.rk .title {
		margin: 0;
		font: 400 32px / 1.15 var(--rk-font-ui);
		letter-spacing: -0.01em;
	}
	.rk .body {
		margin: 0;
		color: var(--rk-mute);
		font: 400 16px / 1.45 var(--rk-font-ui);
	}
	.rk .btn :global(svg) {
		inline-size: 15px;
		block-size: 15px;
	}
	.rk .card-title {
		margin: 0;
		font: 600 22px / 1.2 var(--rk-font-ui);
		letter-spacing: -0.01em;
	}
	.rk .card-head :global(svg) {
		color: var(--rk-dim);
	}
	.rk .sub {
		font-size: 15px;
		margin-block-start: -6px;
	}
	.rk .units .unit + .unit {
		border-block-start: 1px solid var(--rk-hairline);
	}
	.rk .unit-title {
		font: 600 16px / 1.25 var(--rk-font-ui);
	}
	.rk .unit-line {
		font-size: 14.5px;
	}
	.rk .num {
		font-family: var(--rk-font-ui);
		font-weight: 400;
		letter-spacing: -0.02em;
	}
	.rk .quiet {
		color: var(--rk-dim);
		font-size: 14.5px;
	}
	.rk .key {
		border-block-start: 1px solid var(--rk-hairline);
	}
	.rk .f-ui {
		font-family: var(--rk-font-ui);
	}
	.rk .f-label {
		font: 600 20px / 1.2 var(--rk-font-ui);
	}

	/* B: Fraunces page titles, JetBrains Mono only for figures */
	.k-B .title {
		font-family: var(--rk-font-title);
		font-weight: 600;
		font-variation-settings:
			'SOFT' 100,
			'WONK' 1;
	}
	.k-B .num,
	.k-B .fig {
		font-family: var(--rk-font-code);
		font-weight: 700;
		letter-spacing: -0.04em;
	}
	.k-B .fig {
		font-weight: 500;
		letter-spacing: 0;
	}
	.k-B .f-serif {
		font-family: var(--rk-font-title);
		font-weight: 600;
		font-variation-settings:
			'SOFT' 100,
			'WONK' 1;
	}
	.k-B .f-code {
		font-family: var(--rk-font-code);
	}

	/* C: Geist Pixel for the wordmark and the big numbers */
	.k-C .word,
	.k-C .num,
	.k-C .f-pixel {
		font-family: var(--dx-pixel, 'Geist Pixel', monospace);
		font-weight: 400;
		letter-spacing: 0;
	}
	.k-C .word {
		font-size: 22px;
		letter-spacing: 0.02em;
	}

	/* D: Fredoka “cram!” wordmark, big figures in Inter 300 */
	.k-D .word,
	.k-D .f-word {
		font: 600 22px / 1 var(--rk-font-word);
		letter-spacing: 0.005em;
	}
	.k-D .word .bang {
		color: var(--rk-accent);
	}
	.k-D .num,
	.k-D .f-light {
		font-weight: 300;
		letter-spacing: -0.03em;
	}
	.k-D .f-light {
		letter-spacing: 0;
	}

	/* ---- E–H: today's colours, field and square panes, q3 D's pills; only the --t-* fonts differ ---- */
	.pkm {
		--pk-ui: var(--t-ui);
		background: var(--dx-ground);
		font-family: var(--t-ui);
	}
	.pkm .top {
		margin: var(--dx-gap) calc(var(--dx-gap) - 56px) 0;
		padding: 0 16px;
	}
	.pkm .word {
		font: 700 22px / 1 var(--t-word);
		letter-spacing: -0.01em;
	}
	.pkm .label {
		color: var(--dx-ink-3);
		font: 600 13px / 1.3 var(--t-ui);
	}
	.pkm .crumb {
		color: var(--dx-ink-2);
		font-weight: 400;
		font-size: 14px;
	}
	.pkm .title {
		font: var(--t-tw) 36px / 1.1 var(--t-title);
		letter-spacing: -0.015em;
	}
	.pkm .body {
		color: var(--dx-ink-2);
		font: 400 15px / 1.5 var(--t-ui);
	}
	.pkm .chip {
		font-family: var(--t-tag);
	}
	.pkm .card-title {
		font: var(--t-tw) 24px / 1.15 var(--t-title);
		letter-spacing: -0.01em;
	}
	.pkm .card-head :global(svg) {
		color: var(--dx-ink-3);
	}
	.pkm .sub {
		font-size: 14px;
		margin-block-start: -6px;
	}
	.pkm .units .unit + .unit {
		border-block-start: 1px solid var(--dx-line);
	}
	.pkm .unit-title {
		font: 600 15.5px / 1.25 var(--t-ui);
	}
	.pkm .unit-line {
		font-size: 14px;
	}
	.pkm .num {
		font-family: var(--t-num);
		font-weight: var(--t-nw);
		letter-spacing: -0.02em;
	}
	.pkm .fig {
		font-family: var(--t-num);
	}
	.pkm .quiet {
		color: var(--dx-ink-3);
		font-size: 14px;
	}
	.pkm .key {
		border-block-start: 1px solid var(--dx-line);
	}
	.pkm .f-ui {
		font-family: var(--t-ui);
	}
	.pkm .f-title {
		font-family: var(--t-title);
		font-weight: var(--t-tw);
	}
	.pkm .f-num {
		font-family: var(--t-num);
	}
	/* Instrument Serif ships one weight; its big numbers read best a touch larger */
	.k-G .num {
		font-size: 88px;
		letter-spacing: -0.01em;
	}
	.k-G .title {
		font-size: 44px;
		letter-spacing: -0.005em;
	}
</style>
