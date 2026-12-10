<script lang="ts" module>
	import type { Confidence } from '#lib/api/bindings.ts';

	/** The three zones of the 1–10 rail, as the server's rules read them (cram_core::priming::confidence). */
	export const ZONES: readonly { level: Confidence; label: string; from: number; to: number }[] = [
		{ level: 'guess', label: 'Guess', from: 1, to: 4 },
		{ level: 'unsure', label: 'Unsure', from: 5, to: 7 },
		{ level: 'sure', label: 'Sure', from: 8, to: 10 }
	];

	/** A 1–10 rating read as its level: 1–4 a guess, 5–7 unsure, 8–10 sure. */
	export function sureLevel(n: number): Confidence {
		return n <= 4 ? 'guess' : n <= 7 ? 'unsure' : 'sure';
	}

	/** One step of the rail from the keyboard: from nothing set, the first press lands in the middle. */
	export function nudge(value: number | null, delta: number): number {
		if (value === null) return delta > 0 ? 6 : 5;
		return Math.min(10, Math.max(1, value + delta));
	}
</script>

<script lang="ts">
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';

	/**
	 * How sure, 1–10, asked before the answer is revealed: the dithered rail. A square track, ten square stops, the
	 * dither filling up to the one set, and the three zones it reads as (Guess 1–4, Unsure 5–7, Sure 8–10) under it.
	 * Click or drag a stop; when focused, arrows, Home/End and 1–9, 0 (10) move it. `null` is not set yet. The parent
	 * may route ← and → to `nudge` while its own digits pick choices. `readonly` shows what was said.
	 */
	let {
		value = $bindable(null),
		label = 'How sure are you?',
		readonly = false,
		disabled = false,
		size = 'base',
		onchange
	}: {
		value?: number | null;
		label?: string;
		readonly?: boolean;
		disabled?: boolean;
		size?: 'base' | 'large';
		onchange?: (n: number) => void;
	} = $props();

	const STOPS = Array.from({ length: 10 }, (_, i) => i + 1);
	const at = (n: number) => (n - 1) / 9;
	const zone = $derived(value === null ? null : ZONES.find((z) => value! >= z.from && value! <= z.to));
	let track = $state<HTMLElement>();
	let rail = $state<HTMLElement>();
	let dragging = false;

	function set(n: number) {
		if (readonly || disabled) return;
		const v = Math.min(10, Math.max(1, Math.round(n)));
		if (v === value) return;
		value = v;
		onchange?.(v);
	}
	function fromPointer(e: PointerEvent) {
		if (!track) return;
		const r = track.getBoundingClientRect();
		set(1 + ((e.clientX - r.left) / r.width) * 9);
	}
	function down(e: PointerEvent) {
		if (readonly || disabled || e.button !== 0) return;
		dragging = true;
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
		fromPointer(e);
	}
	function move(e: PointerEvent) {
		if (dragging) fromPointer(e);
	}
	function key(e: KeyboardEvent) {
		if (readonly || disabled || e.ctrlKey || e.metaKey || e.altKey) return;
		const k = e.key;
		let n: number | null = null;
		if (k === 'ArrowRight' || k === 'ArrowUp') n = nudge(value, 1);
		else if (k === 'ArrowLeft' || k === 'ArrowDown') n = nudge(value, -1);
		else if (k === 'Home') n = 1;
		else if (k === 'End') n = 10;
		else if (/^[0-9]$/.test(k)) n = k === '0' ? 10 : Number(k);
		if (n === null) return;
		e.preventDefault();
		e.stopPropagation();
		set(n);
	}
</script>

<div class="sure" class:large={size === 'large'} class:readonly class:disabled>
	<div class="head">
		<span class="dx-label">{label}</span>
		<output class="dx-label num" aria-hidden="true">{value === null ? '– / 10' : `${value} / 10 · ${zone?.label}`}</output>
	</div>
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<div
		bind:this={rail}
		class="rail"
		role="slider"
		tabindex={readonly || disabled ? -1 : 0}
		aria-label={label}
		aria-valuemin={1}
		aria-valuemax={10}
		aria-valuenow={value ?? undefined}
		aria-valuetext={value === null ? 'not set' : `${value} out of 10, ${zone?.label}`}
		aria-readonly={readonly}
		aria-disabled={disabled}
		onpointerdown={down}
		onpointermove={move}
		onpointerup={() => (dragging = false)}
		onpointercancel={() => (dragging = false)}
		onkeydown={key}
	>
		<div class="track" bind:this={track} aria-hidden="true">
			{#if value !== null}
				<div class="fill" style:inline-size={`${at(value) * 100}%`}>
					<DitherFill ramp="right" from={0.2} to={0.95} cell={2} colors={ink.sweep} />
				</div>
			{/if}
			{#each STOPS as n (n)}
				<span class="tick" class:on={value !== null && n <= value} class:at={n === value} style:inset-inline-start={`${at(n) * 100}%`}></span>
			{/each}
		</div>
	</div>
	<div class="zones" aria-hidden="true">
		{#each ZONES as z (z.level)}
			<button
				type="button"
				tabindex="-1"
				class:on={zone?.level === z.level}
				style:inset-inline-start={`${at(z.from) * 100}%`}
				style:inline-size={`${(at(z.to) - at(z.from)) * 100}%`}
				disabled={readonly || disabled}
				onclick={() => {
					set(z.level === 'guess' ? 3 : z.level === 'unsure' ? 6 : 9);
					// focus lands on the rail, as a click on it would, so Enter checks and the arrows move it
					rail?.focus();
				}}
			>
				{z.label}
			</button>
		{/each}
	</div>
</div>

<style>
	/* the rail spans its whole column (full width on the fullscreen quiz, review and Find what you know screens) */
	.sure {
		display: grid;
		gap: 8px;
		inline-size: 100%;
		user-select: none;
	}
	.head {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 12px;
	}
	.num {
		color: var(--dx-ink-2);
		font-variant-numeric: tabular-nums;
	}
	.rail {
		padding-block: 10px;
		padding-inline: 7px;
		cursor: pointer;
		touch-action: none;
		border-radius: var(--dx-r);
		outline: none;
	}
	.rail:focus-visible {
		box-shadow: 0 0 0 1px var(--dx-accent);
	}
	.readonly .rail,
	.disabled .rail {
		cursor: default;
	}
	.disabled {
		opacity: 0.55;
	}
	.track {
		position: relative;
		block-size: 6px;
		background: var(--dx-sunk);
		border: 1px solid var(--dx-line-2);
	}
	.large .track {
		block-size: 8px;
	}
	.fill {
		position: absolute;
		inset-block: 0;
		inset-inline-start: 0;
		overflow: hidden;
	}
	.tick {
		position: absolute;
		inset-block-start: -6px;
		inline-size: 10px;
		block-size: 16px;
		margin-inline-start: -5px;
		background: var(--dx-pane-solid);
		border: 1px solid var(--dx-line-3);
		border-radius: 2px;
		transition:
			background 120ms var(--dx-ease),
			border-color 120ms var(--dx-ease);
	}
	.large .tick {
		inset-block-start: -8px;
		inline-size: 12px;
		block-size: 22px;
		margin-inline-start: -6px;
	}
	.tick.on {
		border-color: var(--dx-ink-3);
	}
	.tick.at {
		background: var(--dx-ink);
		border-color: var(--dx-ink);
	}
	.rail:hover .tick:not(.on) {
		border-color: var(--dx-ink-3);
	}
	.zones {
		position: relative;
		block-size: 22px;
		margin-inline: 7px;
	}
	.zones button {
		position: absolute;
		inset-block: 0;
		display: flex;
		justify-content: center;
		align-items: center;
		padding: 0;
		background: none;
		border: 0;
		border-block-start: 1px solid var(--dx-line);
		color: var(--dx-ink-3);
		font-family: var(--dx-mono);
		font-size: 11px;
		cursor: pointer;
	}
	.zones button:first-child {
		justify-content: flex-start;
	}
	.zones button:last-child {
		justify-content: flex-end;
	}
	.zones button.on {
		color: var(--dx-ink);
		border-block-start-color: var(--dx-ink-3);
	}
	.zones button:disabled {
		cursor: default;
	}
	@media (pointer: coarse) {
		.rail {
			padding-block: 18px;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.tick {
			transition: none;
		}
	}
</style>
