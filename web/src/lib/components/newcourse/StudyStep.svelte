<script lang="ts">
	import { untrack } from 'svelte';
	import Slider from '#lib/dx/Slider.svelte';
	import Toggle from '#lib/dx/Toggle.svelte';
	import { dissolve } from '#lib/dx/dither.ts';
	import type { CardKind } from '#lib/api/bindings.ts';
	import { WEEKDAYS, minutes } from '#lib/format.ts';
	import { MAX_MINUTES, MIX, type Draft, type Week } from './draft.svelte.ts';

	/**
	 * Step 5 (q11 A): one pane of settings rows, each a name, a one-line hint and its control. Videos: a switch and
	 * the length (picking a length turns them on); they start off, because finding them searches the web and makes
	 * the build longer. Minutes a day: the dithered slider with the number large beside it, and a quiet "Different by
	 * weekday" that opens the seven days. Quiz mix: the kinds of cards the builder writes. Flashcards and Pretest: the
	 * course's study options (Settings → How you study), on unless turned off here. The exam date has its own step
	 * before this one.
	 */
	let { draft }: { draft: Draft } = $props();

	const LENGTHS = [
		{ value: 'short', label: 'Short ones' },
		{ value: 'any', label: 'Any length' }
	] as const;

	/** The length last picked, kept while videos are off so turning them on again brings it back. */
	let length = $state<'short' | 'any'>(untrack(() => draft.videos) === 'any' ? 'any' : 'short');

	function flip(kind: CardKind) {
		// at least one kind stays on
		if (draft.kinds.includes(kind)) {
			if (draft.kinds.length > 1) draft.kinds = draft.kinds.filter((k) => k !== kind);
		} else draft.kinds = [...draft.kinds, kind];
	}

	const on = $derived(draft.videos !== 'off');
	const perWeek = $derived(draft.week ? draft.week.reduce((a, b) => a + (b || 0), 0) : draft.minutes * 7);
</script>

<ul class="list dx-pane">
	<li>
		<span class="what">
			<span class="h">Videos</span>
			<span class="dx-faint">
				{#if !on}
					Off. Finding videos searches the web and makes the build longer.
				{:else if draft.videos === 'any'}
					omp adds one to three YouTube videos of any length to each unit.
				{:else}
					omp adds a few short videos from YouTube to each unit.
				{/if}
			</span>
		</span>
		<span class="ctl">
			<span class="chips" class:off={!on} role="group" aria-label="Video length">
				{#each LENGTHS as l (l.value)}
					<button type="button" class="dx-chip" aria-pressed={on && draft.videos === l.value} onclick={() => ((length = l.value), (draft.videos = l.value))}>{l.label}</button>
				{/each}
			</span>
			<Toggle checked={on} label="Videos" onchange={(v) => (draft.videos = v ? length : 'off')} />
		</span>
	</li>
	<li class="minutes">
		<span class="what">
			<span class="h">Minutes a day</span>
			<span class="dx-faint">
				{#if draft.week}
					0 is a rest day. {minutes(perWeek)} a week.
				{:else}
					Each day’s plan fits in this. Change it any day.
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
				<Slider bind:value={draft.minutes} min={10} max={MAX_MINUTES} step={5} label="Minutes a day" format={(v) => `${v} min`} />
			</span>
			<button type="button" class="dx-link more" onclick={() => (draft.week = Array.from({ length: 7 }, () => draft.minutes) as Week)}>Different by weekday</button>
		{/if}
	</li>
	<li>
		<span class="what">
			<span class="h">Quiz mix</span>
			<span class="dx-faint">The kinds of questions you’ll get.</span>
		</span>
		<span class="ctl chips">
			{#each MIX as m (m.kind)}
				<button type="button" class="dx-chip" aria-pressed={draft.kinds.includes(m.kind)} onclick={() => flip(m.kind)}>{m.label}</button>
			{/each}
		</span>
	</li>
	<li>
		<span class="what">
			<span class="h">Flashcards</span>
			<span class="dx-faint">{draft.flashcards ? 'Cards come back for review.' : 'No cards: lessons, notes and quizzes.'}</span>
		</span>
		<span class="ctl"><Toggle bind:checked={draft.flashcards} label="Flashcards" /></span>
	</li>
	<li>
		<span class="what">
			<span class="h">Pretest</span>
			<span class="dx-faint">{draft.pretest ? 'A short check first, so the plan skips what you know.' : 'Straight into the lessons.'}</span>
		</span>
		<span class="ctl"><Toggle bind:checked={draft.pretest} label="Pretest" /></span>
	</li>
</ul>

<style>
	.list {
		list-style: none;
		margin: 0;
		padding: 0 24px;
	}
	li {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
		gap: 12px 24px;
		padding: 20px 0;
		border-block-start: 1px solid var(--dx-line);
	}
	li:first-child {
		border-block-start: 0;
	}
	.what {
		display: grid;
		gap: 3px;
		max-inline-size: 60ch;
		font-size: 14px;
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
	/* the switch's own words would repeat the row's name: only the switch shows */
	.ctl :global(.toggle .text) {
		position: absolute;
		inline-size: 1px;
		block-size: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}
	.ctl :global(.toggle) {
		align-items: center;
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
	.chips.off .dx-chip {
		opacity: 0.55;
	}
	.slider {
		inline-size: 380px;
	}
	.slider :global(.slider) {
		flex: 1;
		gap: 18px;
	}
	/* the number large beside the rail */
	.slider :global(output) {
		min-inline-size: 4.2ch;
		font: 300 22px / 1 var(--dx-sans);
		color: var(--dx-ink);
		font-variant-numeric: tabular-nums;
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
