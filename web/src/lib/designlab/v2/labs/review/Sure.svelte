<script lang="ts">
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import SureRail, { ZONES } from '#lib/components/study/SureRail.svelte';
	import type { SureStyle } from './spec.ts';

	/**
	 * How sure you are, asked before the card turns, in one of the styles asked about. `squares` is the app's own
	 * SureRail; every style keeps the 1–10 the server reads as Guess (1–4), Unsure (5–7) and Sure (8–10). `gauge` is
	 * drawn up the card's right edge (the card makes room for it); `reveal` draws nothing here (the keys ask instead).
	 */
	let { value = $bindable(null), style }: { value?: number | null; style: Exclude<SureStyle, 'reveal' | 'after'> } = $props();

	const ASK = 'How sure are you, before you look?';
	const zone = $derived(value === null ? null : ZONES.find((z) => value! >= z.from && value! <= z.to)!);
	/** the middle of each zone, what a chip sets */
	const MID = { guess: 3, unsure: 6, sure: 9 } as const;
	const DOTS = [2, 4, 6, 8, 10];

	let bar = $state<HTMLElement>();
	let dragging = false;
	function fromBar(e: PointerEvent) {
		if (!bar) return;
		const r = bar.getBoundingClientRect();
		value = Math.min(10, Math.max(1, Math.round(1 + ((e.clientX - r.left) / r.width) * 9)));
	}
	let gauge = $state<HTMLElement>();
	function fromGauge(e: PointerEvent) {
		if (!gauge) return;
		const r = gauge.getBoundingClientRect();
		value = Math.min(10, Math.max(1, Math.ceil(((r.bottom - e.clientY) / r.height) * 10)));
	}
</script>

{#if style === 'squares'}
	<SureRail size="large" bind:value label={ASK} />
{:else if style === 'chips'}
	<div class="chips" role="radiogroup" aria-label="How sure are you?">
		<span class="dx-label">How sure?</span>
		{#each ZONES as z (z.level)}
			<button type="button" role="radio" class="chip dx-dith" class:on={zone?.level === z.level} aria-checked={zone?.level === z.level} onclick={() => (value = MID[z.level])}>
				{z.label}
			</button>
		{/each}
	</div>
{:else if style === 'dots'}
	<div class="dots">
		<span class="dx-label">Guess</span>
		<div class="row" role="radiogroup" aria-label="How sure are you?">
			{#each DOTS as d, i (d)}
				<button type="button" role="radio" class="d" class:on={value !== null && d <= value} class:at={value !== null && value > d - 2 && value <= d} aria-checked={value === d} aria-label={`${i + 1} of 5`} onclick={() => (value = d)}></button>
			{/each}
		</div>
		<span class="dx-label">Sure</span>
	</div>
{:else if style === 'bar'}
	<div class="barwrap">
		<div class="head"><span class="dx-label">How sure?</span><span class="dx-label read">{zone ? zone.label : 'drag'}</span></div>
		<div
			class="bar"
			bind:this={bar}
			role="slider"
			tabindex="0"
			aria-label="How sure are you?"
			aria-valuemin={1}
			aria-valuemax={10}
			aria-valuenow={value ?? undefined}
			onpointerdown={(e) => {
				dragging = true;
				(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
				fromBar(e);
			}}
			onpointermove={(e) => dragging && fromBar(e)}
			onpointerup={() => (dragging = false)}
		>
			{#if value !== null}
				<div class="fill" style:inline-size={`${((value - 1) / 9) * 100}%`}><DitherFill ramp="right" from={0.15} to={0.95} cell={2} colors={ink.sweep} /></div>
				<span class="knob" style:inset-inline-start={`${((value - 1) / 9) * 100}%`}></span>
			{/if}
		</div>
	</div>
{:else if style === 'numbers'}
	<div class="numbers">
		<span class="dx-label">How sure?</span>
		<div class="nums" role="radiogroup" aria-label="How sure are you?">
			{#each Array.from({ length: 10 }, (_, i) => i + 1) as n (n)}
				<button type="button" role="radio" class="num dx-dith" class:on={value === n} class:gap={n === 5 || n === 8} aria-checked={value === n} onclick={() => (value = n)}>{n}</button>
			{/each}
		</div>
		<span class="dx-label zoneword">{zone ? zone.label : ''}</span>
	</div>
{:else if style === 'gauge'}
	<div class="gauge">
		<span class="dx-label">Sure</span>
		<div
			class="cells"
			bind:this={gauge}
			role="slider"
			tabindex="0"
			aria-label="How sure are you?"
			aria-orientation="vertical"
			aria-valuemin={1}
			aria-valuemax={10}
			aria-valuenow={value ?? undefined}
			onpointerdown={(e) => {
				dragging = true;
				(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
				fromGauge(e);
			}}
			onpointermove={(e) => dragging && fromGauge(e)}
			onpointerup={() => (dragging = false)}
		>
			{#each Array.from({ length: 10 }, (_, i) => 10 - i) as n (n)}
				<span class="cell" class:on={value !== null && n <= value} class:z={n === 4 || n === 7}></span>
			{/each}
		</div>
		<span class="dx-label">Guess</span>
		<span class="dx-label val">{value === null ? '–' : value}</span>
	</div>
{/if}

<style>
	/* three chips */
	.chips {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	.chips .dx-label {
		margin-inline-end: 8px;
	}
	.chip {
		min-inline-size: 104px;
		padding: 10px 18px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: var(--dx-sunk);
		font-family: var(--dx-mono);
		font-size: 14px;
		color: var(--dx-ink-2);
		cursor: pointer;
	}
	.chip:hover {
		border-color: var(--dx-line-3);
		color: var(--dx-ink);
	}
	.chip.on {
		border-color: var(--dx-accent);
		color: var(--dx-ink);
	}

	/* five dots */
	.dots {
		display: flex;
		align-items: center;
		gap: 16px;
	}
	.dots .row {
		display: flex;
		gap: 14px;
	}
	.d {
		inline-size: 20px;
		block-size: 20px;
		padding: 0;
		border: 1.5px solid var(--dx-line-3);
		border-radius: 999px;
		background: none;
		cursor: pointer;
		transition: background 120ms var(--dx-ease);
	}
	.d:hover {
		border-color: var(--dx-ink-2);
	}
	.d.on {
		border-color: var(--dx-accent);
		background: color-mix(in oklch, var(--dx-accent) 45%, transparent);
	}
	.d.at {
		background: var(--dx-accent);
	}

	/* one smooth bar */
	.barwrap {
		display: grid;
		gap: 10px;
	}
	.head {
		display: flex;
		justify-content: space-between;
	}
	.read {
		color: var(--dx-ink-2);
	}
	.bar {
		position: relative;
		block-size: 14px;
		background: var(--dx-sunk);
		border: 1px solid var(--dx-line-3);
		border-radius: 999px;
		cursor: pointer;
		touch-action: none;
	}
	.fill {
		position: absolute;
		inset-block: 0;
		inset-inline-start: 0;
		overflow: hidden;
		border-radius: 999px;
	}
	.knob {
		position: absolute;
		inset-block-start: 50%;
		inline-size: 22px;
		block-size: 22px;
		translate: -50% -50%;
		border-radius: 999px;
		background: var(--dx-ink);
		box-shadow: 0 0 0 4px var(--dx-pane-solid);
	}

	/* 1 to 10 */
	.numbers {
		display: flex;
		align-items: center;
		gap: 14px;
	}
	.nums {
		display: flex;
		gap: 6px;
	}
	.num {
		inline-size: 40px;
		block-size: 40px;
		padding: 0;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r-sm);
		background: var(--dx-sunk);
		font-family: var(--dx-mono);
		font-size: 14px;
		color: var(--dx-ink-2);
		cursor: pointer;
	}
	.num.gap {
		margin-inline-end: 10px;
	}
	.num:hover {
		border-color: var(--dx-line-3);
		color: var(--dx-ink);
	}
	.num.on {
		border-color: var(--dx-accent);
		color: var(--dx-ink);
	}
	.zoneword {
		min-inline-size: 60px;
		color: var(--dx-ink-2);
	}

	/* a gauge up the card's right edge */
	.gauge {
		position: absolute;
		inset-block: 44px;
		inset-inline-end: 22px;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 8px;
		inline-size: 40px;
	}
	.cells {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 4px;
		inline-size: 100%;
		max-block-size: 420px;
		cursor: pointer;
		touch-action: none;
	}
	.cell {
		flex: 1;
		border: 1px solid var(--dx-line-2);
		border-radius: 2px;
		background: var(--dx-sunk);
	}
	.cell.z {
		margin-block-start: 4px;
	}
	.cell.on {
		border-color: var(--dx-accent);
		background: color-mix(in oklch, var(--dx-accent) 55%, var(--dx-sunk));
	}
	.val {
		color: var(--dx-ink);
	}
</style>
