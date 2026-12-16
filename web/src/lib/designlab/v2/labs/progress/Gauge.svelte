<script lang="ts">
	import { COUNT, READY, UNITS, gradeOf } from './data.ts';

	/** Readiness as a half-dial of 30 ticks, one per unit (dense strong, sparse shaky, empty not started), the score in the middle. */
	const order = { strong: 0, shaky: 1, new: 2 };
	const ticks = [...UNITS].sort((a, b) => order[a.level] - order[b.level]);
	const angle = (i: number) => -90 + (180 * (i + 0.5)) / ticks.length;
	const goalAt = -90 + 180 * 0.8;
	const rad = (goalAt * Math.PI) / 180;
</script>

<div class="gauge">
	<div class="dial">
		{#each ticks as t, i (t.name)}
			<span class="dz {t.level} tick" style:transform={`rotate(${angle(i)}deg)`} title={t.name}></span>
		{/each}
		<span class="goal" style:transform={`rotate(${goalAt}deg)`}></span>
		<span class="goal-t mono" style:inset-inline-start={`calc(50% + ${Math.sin(rad) * 54}%)`} style:inset-block-end={`${Math.cos(rad) * 108}%`}>{READY.goal} · 80%</span>
		<div class="mid">
			<span class="px n">{READY.now.mid}<small>%</small></span>
			<span class="lbl">ready now · {gradeOf(READY.now.mid)} range</span>
		</div>
	</div>
	<div class="legend soft">
		<span><i class="dz strong"></i>{COUNT.strong} strong</span>
		<span><i class="dz shaky"></i>{COUNT.shaky} shaky</span>
		<span><i class="dz new"></i>{COUNT.new} not started</span>
	</div>
</div>

<style>
	.gauge {
		display: grid;
		grid-template-rows: 1fr auto;
		justify-items: center;
		gap: 18px;
		block-size: 100%;
	}
	.dial {
		position: relative;
		align-self: end;
		inline-size: min(100%, 520px);
		aspect-ratio: 2 / 1;
		max-block-size: 100%;
	}
	.tick,
	.goal {
		position: absolute;
		inset-block-end: 0;
		inset-inline-start: calc(50% - 6px);
		inline-size: 12px;
		block-size: 92%;
		transform-origin: 50% 100%;
		clip-path: inset(0 0 72% 0);
	}
	.tick {
		/* only the outer 28% of each spoke shows: a ring of ticks */
		inset-block-end: 0;
	}
	.goal {
		inline-size: 2px;
		inset-inline-start: calc(50% - 1px);
		block-size: 100%;
		clip-path: inset(0 0 66% 0);
		background: var(--dx-ink);
	}
	.goal-t {
		position: absolute;
		transform: translate(-50%, 50%);
		font-size: 11px;
		color: var(--dx-ink-2);
		white-space: nowrap;
	}
	.mid {
		position: absolute;
		inset-inline: 0;
		inset-block-end: 0;
		display: grid;
		justify-items: center;
		gap: 8px;
	}
	.n {
		font-size: 76px;
	}
	.n small {
		font-size: 32px;
	}
	.legend {
		display: flex;
		gap: 18px;
	}
	.legend span {
		display: inline-flex;
		align-items: center;
		gap: 6px;
	}
	.legend i {
		inline-size: 12px;
		block-size: 12px;
	}
</style>
