<script lang="ts">
	import Slider from '#lib/dx/Slider.svelte';
	import Toggle from '#lib/dx/Toggle.svelte';
	import type { CardKind } from '#lib/api/bindings.ts';
	import { MIX, type Draft } from './draft.svelte.ts';

	/**
	 * Step 5, q11 A: a short settings list, each a name, a one-line hint and its control. Videos go to the builder
	 * (it finds them on YouTube and adds them to each unit), minutes a day become the plan's daily time, and the
	 * quiz mix is the kinds of cards the builder writes.
	 */
	let { draft }: { draft: Draft } = $props();

	function flip(kind: CardKind) {
		// at least one kind stays on
		if (draft.kinds.includes(kind)) {
			if (draft.kinds.length > 1) draft.kinds = draft.kinds.filter((k) => k !== kind);
		} else draft.kinds = [...draft.kinds, kind];
	}
</script>

<ul class="list dx-pane">
	<li>
		<span class="what">
			<span class="h">Videos</span>
			<span class="dx-faint">{draft.videos === 'off' ? 'No videos: omp builds from your material only.' : 'omp finds a few YouTube videos for each unit and adds them to it.'}</span>
		</span>
		<span class="ctl">
			{#if draft.videos !== 'off'}
				<span class="chips" role="group" aria-label="Video length">
					<button type="button" class="dx-chip" aria-pressed={draft.videos === 'short'} onclick={() => (draft.videos = 'short')}>Short ones</button>
					<button type="button" class="dx-chip" aria-pressed={draft.videos === 'any'} onclick={() => (draft.videos = 'any')}>Any length</button>
				</span>
			{/if}
			<Toggle checked={draft.videos !== 'off'} label={draft.videos === 'off' ? 'Off' : 'On'} onchange={(on) => (draft.videos = on ? 'short' : 'off')} />
		</span>
	</li>
	<li>
		<span class="what">
			<span class="h">Minutes a day</span>
			<span class="dx-faint">Each day’s plan fits in this. Change it any day.</span>
		</span>
		<span class="ctl slider">
			<Slider bind:value={draft.minutes} min={10} max={180} step={5} label="Minutes a day" format={(v) => `${v} min`} />
		</span>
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
		font-size: 13px;
	}
	.slider {
		inline-size: 280px;
	}
	.slider :global(.slider) {
		flex: 1;
	}
	.ctl :global(.toggle .text) {
		min-inline-size: 2.2em;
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
		}
		.chips {
			justify-content: flex-start;
		}
		.slider {
			inline-size: 100%;
		}
	}
</style>
