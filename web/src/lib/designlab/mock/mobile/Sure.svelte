<script lang="ts">
	import { at10, sweepAt, sweepGradient } from './data.ts';

	/**
	 * How sure, 1–10, at thumb size: a pill track painted with the theme's sweep (ink.sweep), dimmed past the thumb so
	 * the value reads; a 40px thumb in the colour under it, `held` while the finger is on it; the numbers under the
	 * track and the chosen one large above it.
	 */
	let { value, held = false }: { value: number; held?: boolean } = $props();

	const t = $derived(at10(value));
	const STEPS = Array.from({ length: 10 }, (_, i) => i + 1);
</script>

<div class="sure" role="slider" aria-label="How sure were you" aria-valuemin={1} aria-valuemax={10} aria-valuenow={value}>
	<div class="head">
		<span class="label">How sure were you?</span>
		<span class="read"><b style:color={sweepAt(t)}>{value}</b> / 10</span>
	</div>
	<div class="rail">
		<div class="track" style:background={sweepGradient()}>
			<i class="past" style:inset-inline-start={`calc(7px + ${t} * (100% - 14px))`}></i>
		</div>
		<span class="thumb" class:held style:inset-inline-start={`${t * 100}%`} style:--c={sweepAt(t)}></span>
		<div class="ticks">
			{#each STEPS as n (n)}
				<span class="tick" class:on={n === value} style:inset-inline-start={`${at10(n) * 100}%`}>{n}</span>
			{/each}
		</div>
	</div>
	<div class="ends"><span>Guessing</span><span>Certain</span></div>
</div>

<style>
	.sure {
		--th: 40px;
		display: grid;
		gap: 14px;
	}
	.head {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
	}
	.label {
		font: 600 16px / 1.3 var(--pk-ui);
	}
	.read {
		color: var(--dx-ink-3);
		font: 400 15px / 1 var(--pk-ui);
		font-variant-numeric: tabular-nums;
	}
	.read b {
		font: 300 34px / 1 var(--pk-ui);
		letter-spacing: -0.02em;
	}
	.rail {
		position: relative;
		margin-inline: calc(var(--th) / 2);
		padding-block-start: 13px;
	}
	.track {
		position: relative;
		block-size: 14px;
		margin-inline: -7px;
		border-radius: 999px;
		overflow: hidden;
	}
	.past {
		position: absolute;
		inset-block: 0;
		inset-inline-end: 0;
		background: color-mix(in oklab, var(--dx-ground) 66%, transparent);
	}
	.thumb {
		position: absolute;
		inset-block-start: 0;
		inline-size: var(--th);
		block-size: var(--th);
		margin-inline-start: calc(var(--th) / -2);
		border-radius: 999px;
		background: var(--c);
		border: 4px solid var(--dx-pane-2);
		box-shadow:
			0 0 0 1.5px var(--dx-ink),
			0 8px 18px -4px oklch(0 0 0 / 0.6);
	}
	.thumb.held {
		scale: 1.12;
		box-shadow:
			0 0 0 1.5px var(--dx-ink),
			0 0 0 12px color-mix(in oklab, var(--c) 22%, transparent),
			0 8px 18px -4px oklch(0 0 0 / 0.6);
	}
	.ticks {
		position: relative;
		block-size: 18px;
		margin-block-start: 20px;
	}
	.tick {
		position: absolute;
		translate: -50% 0;
		color: var(--dx-ink-3);
		font: 500 13px / 1 var(--pk-ui);
		font-variant-numeric: tabular-nums;
	}
	.tick.on {
		color: var(--dx-ink);
		font-weight: 700;
	}
	.ends {
		display: flex;
		justify-content: space-between;
		margin-block-start: -4px;
		color: var(--dx-ink-2);
		font: 500 13px / 1.2 var(--pk-ui);
	}
</style>
