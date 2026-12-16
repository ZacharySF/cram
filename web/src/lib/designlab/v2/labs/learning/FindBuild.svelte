<script lang="ts">
	import Reveal from './Reveal.svelte';
	import Shell from './Shell.svelte';

	/** Finder: build tonight's session from step tiles; the length updates live; a recall check stays in no matter what. */
	const STEPS: Record<string, number> = { 'In-depth notes': 15, 'Solved example': 5, 'Tutor chat': 10, Quiz: 8, 'Fix mistakes': 6, 'Level up': 8, Flashcards: 5, 'Practice problems': 10 };
	let at = $state(0);
	let track = $state(['In-depth notes', 'Quiz', 'Fix mistakes', 'Level up']);
	const recall = $derived(track.some((s) => s === 'Quiz' || s === 'Flashcards' || s === 'Practice problems'));
	const total = $derived(track.reduce((n, s) => n + STEPS[s], recall ? 0 : 3));
	const left = (i: number) => (track = track.map((s, j) => (j === i - 1 ? track[i] : j === i ? track[i - 1] : s)));
</script>

<Shell screens={['Build', 'Your style']} bind:at title={at ? '' : 'Build a session'} sub={at ? '' : 'Tap a step to add it. Tap × to drop it.'} next={at ? 'Start over' : 'Use this'} onnext={() => (at = at ? 0 : 1)}>
	{#if at === 0}
		<div class="build">
			<div class="track">
				{#each track as s, i (s + i)}
					{#if i}<span class="arrow">→</span>{/if}
					<span class="step">
						{#if i}<button type="button" class="mini" aria-label={`Move ${s} earlier`} onclick={() => left(i)}>←</button>{/if}
						<b>{s}</b><i>{STEPS[s]} min</i>
						<button type="button" class="mini" aria-label={`Drop ${s}`} onclick={() => (track = track.filter((_, j) => j !== i))}>×</button>
					</span>
				{/each}
				{#if !recall}<span class="arrow">→</span><span class="step ghost"><b>Recall check</b><i>3 min · always kept</i></span>{/if}
			</div>
			<div class="total"><span class="n">{total}</span> min tonight</div>
			<div class="palette">
				{#each Object.keys(STEPS) as s (s)}
					<button type="button" class="add" disabled={track.includes(s)} onclick={() => (track = [...track, s])}>+ {s}</button>
				{/each}
			</div>
		</div>
	{:else}
		<Reveal id={track.includes('Flashcards') ? 'cards' : track[0] === 'Quiz' ? 'quiz' : track.includes('In-depth notes') ? 'deep' : 'show'} rules={[`Session: ${track.join(' → ')}`]} />
	{/if}
</Shell>

<style>
	.build {
		display: grid;
		justify-items: center;
		gap: 26px;
	}
	.track {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: center;
		gap: 8px;
		min-block-size: 90px;
	}
	.step {
		display: grid;
		grid-template-columns: auto 1fr auto;
		grid-template-areas: 'l b x' 'l i x';
		align-items: center;
		column-gap: 8px;
		padding: 12px 10px;
		border: 1px solid var(--dx-line-3);
		border-radius: var(--dx-r);
		background: var(--dx-pane-solid);
	}
	.step b {
		grid-area: b;
		font-weight: 600;
	}
	.step i {
		grid-area: i;
		font: normal 12px var(--dx-mono);
		color: var(--dx-ink-3);
	}
	.ghost {
		border-style: dashed;
		opacity: 0.75;
	}
	.arrow {
		color: var(--dx-ink-3);
	}
	.total {
		font-family: var(--dx-mono);
		color: var(--dx-ink-3);
	}
	.n {
		font: 56px var(--dx-pixel);
		color: var(--dx-ink);
	}
	.palette {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 8px;
		max-inline-size: 760px;
	}
	button {
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: transparent;
		color: var(--dx-ink);
		font: 13px var(--dx-mono);
		cursor: pointer;
	}
	.add {
		block-size: 36px;
		padding-inline: 14px;
	}
	.add:disabled {
		opacity: 0.3;
		cursor: default;
	}
	.mini {
		grid-area: x;
		inline-size: 24px;
		block-size: 24px;
		padding: 0;
		border-color: var(--dx-line);
		color: var(--dx-ink-3);
	}
	.mini:first-child:not(:last-child) {
		grid-area: l;
	}
</style>
