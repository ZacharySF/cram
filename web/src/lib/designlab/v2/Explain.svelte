<script lang="ts">
	import type { LabOption } from './types.ts';

	/** A system-design option in plain words: its drawing, then How it works, Good, Not so good and Cost. */
	let { option }: { option: LabOption } = $props();
	const Diagram = $derived(option.diagram);
	const e = $derived(option.explain);
</script>

<div class="explain">
	{#if Diagram}<div class="diagram" inert><Diagram {...option.props} /></div>{/if}
	{#if e}
		<div class="part">
			<h4 class="dx-label">How it works</h4>
			<ol>
				{#each e.how as step, i (i)}<li>{step}</li>{/each}
			</ol>
		</div>
		<div class="pair">
			<div class="part">
				<h4 class="dx-label good">Good</h4>
				<ul>
					{#each e.good as line, i (i)}<li>{line}</li>{/each}
				</ul>
			</div>
			<div class="part">
				<h4 class="dx-label bad">Not so good</h4>
				<ul>
					{#each e.bad as line, i (i)}<li>{line}</li>{/each}
				</ul>
			</div>
		</div>
		{#if e.cost}
			<p class="cost"><span class="dx-label">Cost</span> {e.cost}</p>
		{/if}
	{/if}
</div>

<style>
	.explain {
		display: grid;
		gap: 16px;
	}
	.diagram {
		padding: 12px;
		background: var(--dx-sunk);
		border: 1px solid var(--dx-line);
		overflow: hidden;
	}
	.pair {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
		gap: 16px;
	}
	h4 {
		margin: 0 0 6px;
		color: var(--dx-ink-3);
	}
	.good {
		color: oklch(0.8 0.12 var(--dx-right-h));
	}
	.bad {
		color: oklch(0.8 0.12 var(--dx-wrong-h));
	}
	ol,
	ul {
		margin: 0;
		padding-inline-start: 18px;
		display: grid;
		gap: 4px;
		color: var(--dx-ink-2);
		font-size: 14px;
	}
	.cost {
		color: var(--dx-ink-2);
		font-size: 14px;
	}
	.cost .dx-label {
		margin-inline-end: 6px;
	}
</style>
