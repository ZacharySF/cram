<script lang="ts">
	import Toggle from '#lib/dx/Toggle.svelte';
	import { dissolve } from '#lib/dx/dither.ts';
	import { countdown, fromInputs, toDateInput } from '#lib/format.ts';
	import type { Draft } from './draft.svelte.ts';

	/** Step 4: when the exam is (omp plans back from it), or no exam and the course just stays fresh. */
	let { draft }: { draft: Draft } = $props();

	const at = $derived(draft.examOn ? fromInputs(draft.examDay, draft.examTime) : null);
	const past = $derived(at !== null && at <= Date.now());
</script>

<div class="exam">
	{#if draft.examOn}
		<div class="when" transition:dissolve={{ duration: 160 }}>
			<label class="dx-field what">
				<span class="dx-label">What it is</span>
				<input class="dx-input big" bind:value={draft.examLabel} placeholder="Final exam" />
			</label>
			<label class="dx-field">
				<span class="dx-label">Day</span>
				<input class="dx-input big" type="date" bind:value={draft.examDay} min={toDateInput(Date.now())} aria-invalid={past ? 'true' : undefined} />
			</label>
			<label class="dx-field">
				<span class="dx-label">Time</span>
				<input class="dx-input big" type="time" bind:value={draft.examTime} />
			</label>
		</div>
		<p class="left" aria-live="polite">
			{#if past}
				<span class="bad">That’s in the past. Pick a day ahead.</span>
			{:else if at !== null}
				{@const c = countdown(at)}
				{#if c.days !== null && c.days > 1}<span class="dx-figure">{c.days}</span><span class="dx-soft">days to go. CRAM plans every day back from it.</span>{:else}<span class="dx-soft">{c.words}. CRAM plans for a short run.</span>{/if}
			{/if}
		</p>
	{:else}
		<p class="dx-soft none">No date: CRAM plans a rolling two weeks and keeps everything above your target recall.</p>
	{/if}
	<Toggle checked={!draft.examOn} label="No exam, just keep it fresh" onchange={(v) => (draft.examOn = !v)} />
</div>

<style>
	.exam {
		display: grid;
		gap: 20px;
	}
	.when {
		display: grid;
		grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr) minmax(0, 0.7fr);
		gap: 12px;
	}
	.big {
		min-block-size: 52px;
		font-size: 18px;
	}
	.left {
		display: flex;
		align-items: baseline;
		flex-wrap: wrap;
		gap: 12px;
		margin: 0;
		min-block-size: 56px;
		font-size: 15px;
	}
	.bad {
		color: var(--dx-a2);
	}
	.none {
		margin: 0;
		font-size: 15px;
	}
	@media (max-width: 600px) {
		.when {
			grid-template-columns: 1fr 1fr;
		}
		.what {
			grid-column: 1 / -1;
		}
		.left :global(.dx-figure) {
			font-size: 44px;
		}
	}
</style>
