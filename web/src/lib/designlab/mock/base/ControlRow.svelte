<script lang="ts">
	import Search from '@lucide/svelte/icons/search';
	import Share2 from '@lucide/svelte/icons/share-2';
	import Button from '#lib/dx/Button.svelte';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { cssVars, ink } from '#lib/dx/theme.svelte.ts';
	import { lab } from '../../lab.svelte.ts';
	import { rkVars } from '../../looks.ts';
	import FieldFill from '../FieldFill.svelte';
	import { COURSE } from '../data.ts';
	import DxButtonState from './DxButtonState.svelte';
	import Zoom from './Zoom.svelte';
	import PkButton from '../picked/PkButton.svelte';
	import '../picked/pk.css';

	/**
	 * q3: the course top bar's control row (Begin, Share, a quiet action, the search field, status chips) three ways:
	 * in its bar at 1×, the row alone at 2×, and a states strip at 2× (default, hover, pressed; the field's third
	 * state is focus). `today` uses CRAM's real Button, `.dx-input` and `.dx-chip`; A–C are Rika's controls on the
	 * lab's theme: A pills, B pills whose primary keeps CRAM's accent dither, C 8px corners and no pills. D is the
	 * picked kit (PkButton, pk.css) on today's colours and field: A's pills, 8px fields, dotted pill chips, B's dither.
	 */
	type Kind = 'today' | 'A' | 'B' | 'C' | 'D';
	type State = 'default' | 'hover' | 'pressed';
	type Variant = 'primary' | 'secondary' | 'quiet';
	let { kind }: { kind: Kind } = $props();
	const PK_STATE: Record<State, 'rest' | 'hover' | 'pressed'> = { default: 'rest', hover: 'hover', pressed: 'pressed' };

	const STATES: { s: State; label: string }[] = [
		{ s: 'default', label: 'Default' },
		{ s: 'hover', label: 'Hover' },
		{ s: 'pressed', label: 'Pressed · field focused' }
	];
	const VARIANTS: { v: Variant; label: string }[] = [
		{ v: 'primary', label: 'Primary' },
		{ v: 'secondary', label: 'Secondary' },
		{ v: 'quiet', label: 'Quiet' }
	];
	const LIFT: Record<State, number> = { default: 0, hover: 0.45, pressed: 1 };
	const CHIPS: { text: string; tone: string; pk?: string }[] = [
		{ text: 'Learning', tone: 'var(--rk-tile-2)', pk: 'var(--dx-ink-2)' },
		{ text: `Due ${COURSE.due}`, tone: 'var(--rk-tile-5)', pk: 'var(--dx-accent)' },
		{ text: `Exam in ${COURSE.daysLeft}d`, tone: 'var(--rk-mute)' }
	];

	const today = $derived(kind === 'today');
	const pk = $derived(kind === 'D');
	const dx = $derived(today || pk);
	const style = $derived(dx ? cssVars() : rkVars(lab.look, kind === 'C' ? { '--rk-r-control': '8px' } : {}));
	let rowK = $state(2);
	let stateK = $state(2);
	const times = (k: number) => `${Math.round(k * 10) / 10}×`;
</script>

{#snippet label(v: Variant)}
	{#if v === 'primary'}
		{#if today}<span class="begin">Begin</span><span class="step">Review · {COURSE.due} due</span>{:else}Begin review · {COURSE.due}{/if}
	{:else if v === 'secondary'}Share{:else}New quiz{/if}
{/snippet}

{#snippet shareIcon()}<Share2 />{/snippet}

{#snippet btn(v: Variant, s: State)}
	{#if today}
		{#if s === 'default'}
			<Button variant={v} icon={v === 'secondary' ? shareIcon : undefined}>{@render label(v)}</Button>
		{:else}
			<DxButtonState variant={v} state={s} icon={v === 'secondary' ? shareIcon : undefined}>{@render label(v)}</DxButtonState>
		{/if}
	{:else if pk}
		<PkButton variant={v} state={PK_STATE[s]} icon={v === 'secondary' ? Share2 : undefined}>{@render label(v)}</PkButton>
	{:else}
		{@const dither = kind === 'B' && v === 'primary'}
		<span class="rk-btn {v === 'secondary' ? '' : v} st-{s}" class:dither>
			{#if dither}<DitherFill ramp="up" from={-0.9} to={0.32} lift={LIFT[s]} cell={3} colors={[ink.accent]} />{/if}
			<span class="in">{#if v === 'secondary'}<Share2 />{/if}{@render label(v)}</span>
		</span>
	{/if}
{/snippet}

{#snippet field(s: State)}
	{#if today}
		<input class="dx-input search" class:focus={s === 'pressed'} placeholder="Search units and cards" tabindex="-1" />
	{:else if pk}
		<span class="pk-input search" class:focus={s === 'pressed'}><Search /><span class="ph">Search units and cards</span><span class="pk-kbd">⌘K</span></span>
	{:else}
		<span class="rk-input search" class:focus={s === 'pressed'}><Search /><span class="ph">Search units and cards</span><span class="rk-kbd">⌘K</span></span>
	{/if}
{/snippet}

{#snippet chips()}
	{#each CHIPS as c (c.text)}
		{#if today}
			<span class="dx-chip">{c.text}</span>
		{:else if pk}
			<span class="pk-chip" style:--tone={c.pk}><span class="pk-dot"></span>{c.text}</span>
		{:else}
			<span class="rk-chip chip" style:--tone={c.tone}><span class="rk-dot"></span>{c.text}</span>
		{/if}
	{/each}
{/snippet}

{#snippet row()}
	<div class="row">
		{@render chips()}
		{@render field('default')}
		{@render btn('quiet', 'default')}
		{@render btn('secondary', 'default')}
		{@render btn('primary', 'default')}
	</div>
{/snippet}

<div class="controls k-{kind}" class:dx class:pk class:rk={!dx} {style}>
	{#if dx}<FieldFill />{/if}
	<div class="page">
		<section class="band">
			<span class="cap">Course top bar · 1×</span>
			{#if today}
				<header class="bar dx-pane">
					<span class="dx-pixel code">{COURSE.code}</span>
					<span class="grow"></span>
					{@render row()}
				</header>
			{:else if pk}
				<header class="bar pk-pane">
					<span class="pk-word">cram<span class="bang">!</span></span>
					<span class="course">{COURSE.code}</span>
					<span class="grow"></span>
					{@render row()}
				</header>
			{:else}
				<header class="bar rk-bar">
					<span class="rk-bar-start"><span class="rk-brand">c</span><span class="word">cram<span class="bang">!</span></span><span class="course">{COURSE.code}</span></span>
					<span class="grow"></span>
					{@render row()}
				</header>
			{/if}
		</section>

		<section class="band">
			<span class="cap">Control row · {times(rowK)}</span>
			<Zoom bind:scale={rowK}>{@render row()}</Zoom>
		</section>

		<section class="band">
			<span class="cap">States · {times(stateK)}</span>
			<Zoom bind:scale={stateK}>
				<div class="states">
					<span></span>
					{#each STATES as st (st.s)}<span class="cap head">{st.label}</span>{/each}
					{#each VARIANTS as va (va.v)}
						<span class="cap side">{va.label}</span>
						{#each STATES as st (st.s)}<span class="cell">{@render btn(va.v, st.s)}</span>{/each}
					{/each}
					<span class="cap side">Field</span>
					{#each STATES as st (st.s)}<span class="cell">{@render field(st.s)}</span>{/each}
				</div>
			</Zoom>
		</section>
	</div>
</div>

<style>
	.controls {
		position: relative;
		overflow: hidden;
	}
	.page {
		position: relative;
		z-index: 1;
		display: grid;
		align-content: start;
		gap: 40px;
		padding: 40px 56px;
	}
	.band {
		display: grid;
		gap: 12px;
		min-inline-size: 0;
	}
	.bar {
		display: flex;
		align-items: center;
		gap: 16px;
		min-block-size: 52px;
	}
	.grow {
		flex: 1;
	}
	.row {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.search {
		inline-size: 220px;
	}
	.states {
		display: grid;
		grid-template-columns: auto repeat(3, auto);
		align-items: center;
		justify-items: start;
		gap: 12px 28px;
	}
	.head {
		padding-block-end: 2px;
	}

	/* ---- today ---- */
	.k-today {
		background: var(--dx-ground);
	}
	.k-today .cap {
		font-family: var(--dx-mono);
		font-size: 11px;
		color: var(--dx-ink-3);
	}
	.k-today .bar {
		padding: 0 8px 0 16px;
	}
	.k-today .code {
		font-size: 20px;
	}
	.k-today .begin {
		font-weight: 700;
	}
	.k-today .step {
		font-weight: 400;
		opacity: 0.72;
		margin-inline-start: 4px;
	}
	.k-today .dx-input.focus {
		border-color: var(--dx-accent);
	}

	/* ---- A–C: Rika's controls ---- */
	.rk .cap {
		color: var(--rk-dim);
		font: 600 13.5px / 1.3 var(--rk-font-ui);
	}
	.rk .bar {
		display: flex;
		margin: 0 -56px;
		padding: 0 26px;
	}
	.rk .word {
		font: 600 22px / 1 var(--rk-font-word);
	}
	.rk .word .bang {
		color: var(--rk-accent);
	}
	.course {
		color: var(--rk-mute);
		font-size: 15px;
		white-space: nowrap;
	}
	.rk .rk-btn :global(svg) {
		inline-size: 15px;
		block-size: 15px;
	}
	.rk .in {
		position: relative;
		display: inline-flex;
		align-items: center;
		gap: 7px;
	}
	.rk .ph {
		flex: 1;
		min-inline-size: 0;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.rk-input.focus {
		border-color: var(--rk-hot);
	}
	.rk-btn.st-hover {
		border-color: var(--rk-hot);
		background: color-mix(in srgb, var(--rk-ink) 8%, transparent);
	}
	.rk-btn.st-pressed {
		border-color: var(--rk-hot);
		background: color-mix(in srgb, var(--rk-ink) 14%, transparent);
	}
	.rk-btn.primary.st-hover {
		border-color: var(--rk-accent);
		background: color-mix(in srgb, var(--rk-accent) 90%, var(--rk-ink));
	}
	.rk-btn.primary.st-pressed {
		border-color: color-mix(in srgb, var(--rk-ink) 82%, var(--rk-void));
		background: color-mix(in srgb, var(--rk-ink) 82%, var(--rk-void));
	}
	.rk-btn.quiet.st-hover,
	.rk-btn.quiet.st-pressed {
		border-color: transparent;
		color: var(--rk-ink);
		background: color-mix(in srgb, var(--rk-ink) 8%, transparent);
	}
	.rk-btn.quiet.st-pressed {
		background: color-mix(in srgb, var(--rk-ink) 14%, transparent);
	}
	/* B: CRAM's accent dither inside the pill, clipped to its radius */
	.rk-btn.dither {
		position: relative;
		overflow: hidden;
		isolation: isolate;
	}
	/* C: 8px corners on chips too (buttons via --rk-r-control; fields are 8px already), chips at field height so the corner reads */
	.k-C .chip {
		border-radius: 8px;
		min-block-size: 24px;
		padding: 0 9px;
	}

	/* ---- D: the picked kit on today's colours ---- */
	.k-D .cap {
		color: var(--dx-ink-3);
		font: 600 12.5px / 1.3 var(--pk-ui);
	}
	.k-D .bar {
		padding: 0 8px 0 16px;
		gap: 14px;
	}
	.k-D .course {
		color: var(--dx-ink-2);
		font-size: 14px;
	}
	.k-D .search {
		min-block-size: 32px;
	}
	.k-D .ph {
		flex: 1;
		min-inline-size: 0;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
</style>
