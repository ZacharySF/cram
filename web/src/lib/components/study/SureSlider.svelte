<script lang="ts">
	import { ink } from '#lib/dx/theme.svelte.ts';

	/**
	 * How confident, 1–10: a pill track painted with the palette's own sweep (a1 → a2 → a3, mixed in oklab so it stays
	 * one gradient instead of passing through other hues), dimmed past the thumb so the value reads; the thumb takes the
	 * colour under it and the readout says "7 / 10". Drag or click anywhere on it, or arrows/Home/End when focused; the
	 * keys 1–9 and 0 (10) are the parent's to route (`keys` shows them under the ticks). `null` is not set yet: no thumb.
	 */
	let {
		value = $bindable(null),
		label = 'How confident were you?',
		keys = false,
		disabled = false,
		onchange
	}: { value?: number | null; label?: string; keys?: boolean; disabled?: boolean; onchange?: (n: number) => void } = $props();

	const uid = $props.id();
	const STEPS = Array.from({ length: 10 }, (_, i) => i + 1);
	/** A 1–10 value's place along the track, 0–1. */
	const at = (v: number) => (v - 1) / 9;
	const t = $derived(value === null ? null : at(value));

	/** The sweep's colour at `u` (0–1): the same path the track's gradient takes. */
	function sweepAt(u: number): string {
		const [a1, a2, a3] = ink.sweep;
		const [from, to, s] = u <= 0.5 ? [a1, a2, u * 2] : [a2, a3, (u - 0.5) * 2];
		return `color-mix(in oklab, ${from} ${Math.round((1 - s) * 1000) / 10}%, ${to})`;
	}

	let rail = $state<HTMLElement>();
	let dragging = false;

	function set(n: number) {
		const v = Math.min(10, Math.max(1, Math.round(n)));
		if (v === value) return;
		value = v;
		onchange?.(v);
	}
	function fromPointer(e: PointerEvent) {
		const box = rail!.getBoundingClientRect();
		set(1 + ((e.clientX - box.left) / box.width) * 9);
	}
	function down(e: PointerEvent) {
		if (disabled || e.button !== 0) return;
		dragging = true;
		rail!.setPointerCapture(e.pointerId);
		rail!.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
		fromPointer(e);
	}
	function move(e: PointerEvent) {
		if (dragging) fromPointer(e);
	}
	function up() {
		dragging = false;
	}
	function key(e: KeyboardEvent) {
		if (disabled) return;
		const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
		if (step) set((value ?? (step > 0 ? 0 : 11)) + step);
		else if (e.key === 'Home') set(1);
		else if (e.key === 'End') set(10);
		else return;
		e.preventDefault();
	}
</script>

<div class="sure" class:unset={value === null} class:disabled class:keys>
	<div class="top">
		<span class="label" id="{uid}-label">{label}</span>
		<span class="readout num" aria-hidden="true">
			{#if value === null}<b>–</b>{:else}<b style:color={sweepAt(t!)}>{value}</b>{/if} / 10
		</span>
	</div>
	<div
		class="rail"
		bind:this={rail}
		role="slider"
		tabindex={disabled ? -1 : 0}
		aria-labelledby="{uid}-label"
		aria-valuemin={1}
		aria-valuemax={10}
		aria-valuenow={value ?? undefined}
		aria-valuetext={value === null ? 'Not set' : `${value} out of 10`}
		aria-disabled={disabled || undefined}
		onpointerdown={down}
		onpointermove={move}
		onpointerup={up}
		onpointercancel={up}
		onkeydown={key}
	>
		<div class="track" aria-hidden="true" style:background={`linear-gradient(to right in oklab, ${ink.sweep.join(', ')})`}>
			<i class="past" style:inset-inline-start={t === null ? '0' : `calc(var(--h) / 2 + ${t} * (100% - var(--h)))`}></i>
		</div>
		{#if t !== null}
			<span class="thumb" style:inset-inline-start={`${t * 100}%`} style:--c={sweepAt(t)} aria-hidden="true"></span>
		{/if}
		<div class="ticks" aria-hidden="true">
			{#each STEPS as n (n)}
				<span class="tick" class:on={n === value} style:inset-inline-start={`${at(n) * 100}%`}>
					<i></i>
					{#if keys}<kbd>{n % 10}</kbd>{/if}<span class="n num">{n}</span>
				</span>
			{/each}
		</div>
	</div>
</div>

<style>
	.sure {
		--h: 10px;
		--th: 24px;
		display: grid;
		gap: 12px;
	}
	.top {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 12px;
	}
	.label {
		font: 600 14px / 1.3 var(--dx-sans);
		color: var(--dx-ink);
	}
	.readout {
		font: 400 14px / 1 var(--dx-sans);
		color: var(--dx-ink-3);
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	.readout b {
		font-weight: 600;
		font-size: 16px;
		color: var(--dx-ink-2);
	}
	.rail {
		position: relative;
		margin-inline: calc(var(--th) / 2);
		padding-block-start: calc((var(--th) - var(--h)) / 2);
		cursor: pointer;
		touch-action: none;
		outline: none;
		user-select: none;
	}
	.rail:focus-visible .track {
		outline: 2px solid var(--dx-ink);
		outline-offset: 4px;
	}
	.disabled .rail {
		cursor: default;
		opacity: 0.6;
	}
	.track {
		position: relative;
		block-size: var(--h);
		margin-inline: calc(var(--h) / -2);
		border-radius: 999px;
		overflow: hidden;
	}
	.past {
		position: absolute;
		inset-block: 0;
		inset-inline-end: 0;
		background: color-mix(in oklab, var(--dx-ground) 64%, transparent);
	}
	/* not set yet: the whole sweep shows, quieter, until a value is picked */
	.unset .past {
		background: color-mix(in oklab, var(--dx-ground) 40%, transparent);
	}
	.thumb {
		position: absolute;
		inset-block-start: 0;
		inline-size: var(--th);
		block-size: var(--th);
		margin-inline-start: calc(var(--th) / -2);
		border-radius: 999px;
		background: var(--c);
		border: 2px solid var(--dx-pane-2);
		box-shadow:
			0 0 0 1.5px var(--dx-ink),
			0 6px 16px -4px oklch(0 0 0 / 0.6);
		transition: inset-inline-start 90ms var(--dx-ease);
	}
	.ticks {
		position: relative;
		block-size: 28px;
		margin-block-start: calc((var(--th) - var(--h)) / 2 + 4px);
	}
	.tick {
		position: absolute;
		inset-block-start: 0;
		display: grid;
		justify-items: center;
		gap: 4px;
		translate: -50% 0;
		color: var(--dx-ink-3);
		font: 500 12px / 1 var(--dx-sans);
	}
	.tick i {
		inline-size: 1px;
		block-size: 5px;
		background: var(--dx-line-3);
	}
	.tick.on {
		color: var(--dx-ink);
		font-weight: 700;
	}
	.tick.on i {
		background: var(--dx-ink);
	}
	.tick.on kbd {
		border-color: var(--dx-ink);
		color: var(--dx-ink);
	}
	.keys .n {
		display: none;
	}
	@media (pointer: coarse) {
		.sure {
			--th: 30px;
		}
		.keys .n {
			display: block;
		}
		.tick kbd {
			display: none;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.thumb {
			transition: none;
		}
	}
</style>
