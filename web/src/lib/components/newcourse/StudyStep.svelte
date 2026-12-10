<script lang="ts">
	import Play from '@lucide/svelte/icons/play';
	import Button from '#lib/dx/Button.svelte';
	import Segmented from '#lib/dx/Segmented.svelte';
	import Slider from '#lib/dx/Slider.svelte';
	import { dissolve } from '#lib/dx/dither.ts';
	import type { CardKind } from '#lib/api/bindings.ts';
	import { WEEKDAYS, minutes } from '#lib/format.ts';
	import { MAX_MINUTES, MIX, type Draft, type Week } from './draft.svelte.ts';

	/**
	 * Step 5: a short settings list, each a name, a one-line hint and its control. Videos start off (finding them
	 * searches the web and makes the build longer); one tap asks the builder to add a few to each unit. Minutes a day
	 * are one number, with a quiet "Different by weekday" that opens the seven days. The quiz mix is the kinds of
	 * cards the builder writes.
	 */
	let { draft }: { draft: Draft } = $props();

	const LENGTHS = [
		{ value: 'short', label: 'Short ones' },
		{ value: 'any', label: 'Any length' }
	] as const;

	function flip(kind: CardKind) {
		// at least one kind stays on
		if (draft.kinds.includes(kind)) {
			if (draft.kinds.length > 1) draft.kinds = draft.kinds.filter((k) => k !== kind);
		} else draft.kinds = [...draft.kinds, kind];
	}

	const perWeek = $derived(draft.week ? draft.week.reduce((a, b) => a + (b || 0), 0) : draft.minutes * 7);
</script>

<ul class="list dx-pane">
	<li>
		<span class="what">
			<span class="h">Videos</span>
			<span class="dx-faint">
				{#if draft.videos === 'off'}
					Off: omp builds from your material. Finding videos searches the web and adds a few minutes.
				{:else}
					omp finds one to three YouTube videos for each unit and adds them to it.
				{/if}
			</span>
		</span>
		<span class="ctl">
			{#if draft.videos === 'off'}
				<Button onclick={() => (draft.videos = 'short')}>
					{#snippet icon()}<Play />{/snippet}
					Find a few videos
				</Button>
			{:else}
				<Segmented options={LENGTHS} value={draft.videos === 'any' ? 'any' : 'short'} onchange={(v) => (draft.videos = v)} label="Video length" />
				<button type="button" class="dx-link" onclick={() => (draft.videos = 'off')}>Turn off</button>
			{/if}
		</span>
	</li>
	<li class="minutes">
		<span class="what">
			<span class="h">Minutes a day</span>
			<span class="dx-faint">
				{#if draft.week}
					0 is a rest day. {minutes(perWeek)} a week.
				{:else}
					Each day’s plan fits in this. You can change it any day.
				{/if}
			</span>
		</span>
		{#if draft.week}
			{@const week = draft.week}
			<div class="week" transition:dissolve={{ duration: 160 }}>
				{#each WEEKDAYS as d, i (d)}
					<label class="day">
						<span class="dx-label">{d}</span>
						<input class="dx-input num" type="number" inputmode="numeric" min="0" max="600" step="5" value={week[i]} oninput={(e) => (week[i] = e.currentTarget.valueAsNumber || 0)} aria-label={`${d}, minutes`} />
					</label>
				{/each}
				<button type="button" class="dx-link more" onclick={() => (draft.week = null)}>Same every day</button>
			</div>
		{:else}
			<span class="ctl slider">
				<Slider bind:value={draft.minutes} min={10} max={MAX_MINUTES} step={5} label="Minutes a day" format={(v) => `${v} minutes`} />
			</span>
			<button type="button" class="dx-link more" onclick={() => (draft.week = Array.from({ length: 7 }, () => draft.minutes) as Week)}>Different by weekday</button>
		{/if}
	</li>
	<li>
		<span class="what">
			<span class="h">Quiz mix</span>
			<span class="dx-faint">The kinds of cards omp writes for you.</span>
		</span>
		<span class="ctl chips">
			{#each MIX as m (m.kind)}
				<button type="button" class="dx-chip" aria-pressed={draft.kinds.includes(m.kind)} onclick={() => flip(m.kind)}>{m.label}</button>
			{/each}
		</span>
	</li>
</ul>

<style>
	.list {
		list-style: none;
		margin: 0;
		padding: 0 20px;
	}
	li {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
		gap: 12px 24px;
		padding: 18px 0;
		border-block-start: 1px solid var(--dx-line);
	}
	li:first-child {
		border-block-start: 0;
	}
	.what {
		display: grid;
		gap: 3px;
		max-inline-size: 46ch;
		font-size: 13.5px;
	}
	.h {
		font-size: 16px;
		font-weight: 600;
	}
	.ctl {
		display: flex;
		align-items: center;
		gap: 14px;
		justify-self: end;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		gap: 6px;
	}
	.chips .dx-chip {
		min-block-size: 30px;
		padding: 0 12px;
		font-size: 12px;
	}
	.slider {
		inline-size: 320px;
	}
	.slider :global(.slider) {
		flex: 1;
	}
	.more {
		grid-column: 1 / -1;
		justify-self: end;
	}
	.week {
		grid-column: 1 / -1;
		display: grid;
		grid-template-columns: repeat(7, minmax(0, 1fr));
		gap: 8px;
	}
	.day {
		display: grid;
		gap: 4px;
	}
	.day input {
		padding: 0 6px;
		text-align: center;
		font-variant-numeric: tabular-nums;
	}
	@media (max-width: 600px) {
		.list {
			padding: 0 14px;
		}
		li {
			grid-template-columns: 1fr;
		}
		.ctl {
			justify-self: stretch;
			justify-content: space-between;
			flex-wrap: wrap;
		}
		.chips {
			justify-content: flex-start;
		}
		.slider {
			inline-size: 100%;
		}
		.more {
			justify-self: start;
		}
		.week {
			grid-template-columns: repeat(4, minmax(0, 1fr));
		}
	}
</style>
