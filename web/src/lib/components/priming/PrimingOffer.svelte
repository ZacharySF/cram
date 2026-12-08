<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import ScanSearch from '@lucide/svelte/icons/scan-search';
	import Button from '#lib/dx/Button.svelte';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { dissolve } from '#lib/dx/dither.ts';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import { live, type CourseStore } from '#lib/api/events.svelte.ts';
	import { skipPriming, startPriming } from '#lib/actions.ts';
	import { hasProgress, primeMinutes, unproven } from '#lib/priming.ts';

	/**
	 * "The map's ready": offered on the map of a course that was never primed (new, imported, or made before priming
	 * existed), and again after an import or a share update. On a course already under way it offers the rest: the
	 * session covers the whole course, but mastered and tested-out units start settled, so only the rest is asked.
	 * Start finds what the learner knows; Skip keeps every unit new and the offer away for good; the cross only hides
	 * it until the next import or update, and Begin and the map's own button still lead to it.
	 */
	let { store, onclose }: { store: CourseStore; onclose: () => void } = $props();

	const all = $derived(store.graph.value?.units ?? []);
	const started = $derived(hasProgress(all));
	const units = $derived(started ? unproven(all).length : all.length);
	const agentOff = $derived(live.agent.value?.available === false);
	const about = $derived(primeMinutes(units, agentOff));
	let busy = $state<'start' | 'sort' | 'skip' | null>(null);

	async function run(what: 'start' | 'sort' | 'skip') {
		busy = what;
		try {
			if (what === 'skip') await skipPriming(store);
			else await startPriming(store, [], what === 'sort' ? 'selfSort' : null);
		} finally {
			busy = null;
		}
	}
</script>

<section class="prime-offer dx-pane dx-raised" aria-labelledby="offer-title" transition:dissolve={{ duration: 220 }}>
	<div class="band" aria-hidden="true"><DitherFill ramp="right" from={-0.25} to={0.55} cell={3} colors={ink.sweep} opacity={0.55} /></div>
	<button type="button" class="dx-icon close" aria-label="Not now" title="Not now" onclick={onclose}><X /></button>
	<h2 id="offer-title" class="dx-title">{started ? 'Plan around what you know.' : 'The map’s ready.'}</h2>
	<p class="lead">
		{#if started}
			{agentOff ? `You’ve started some of this. Sort what you know of the rest, about ${about} minutes.` : `You’ve started some of this. Find what you know for the rest, about ${about} minutes.`}
		{:else if agentOff}
			Before I plan, sort what you already know. About 5 minutes.
		{:else}
			Before I plan, let’s find what you already know. About 10 minutes.
		{/if}
	</p>
	<p class="dx-hint">
		{units}
		{units === 1 ? 'unit' : 'units'}{started ? ' left' : ''}. {agentOff ? 'Mark each one Know it, Some of it, or New.' : 'The questions adapt to your answers, and anything you haven’t learned yet is one key away.'} What you already know comes off the plan{started ? '; your progress stays as it is.' : '.'}
	</p>
	<div class="row">
		<Button variant="secondary" busy={busy === 'start'} disabled={!!busy} onclick={() => run('start')}>
			{#snippet icon()}<ScanSearch />{/snippet}
			Start
		</Button>
		<Button variant="quiet" busy={busy === 'skip'} disabled={!!busy} onclick={() => run('skip')}>Skip, teach me everything</Button>
	</div>
	{#if !agentOff}
		<button type="button" class="dx-link sort" disabled={!!busy} onclick={() => run('sort')}>Or sort the units yourself</button>
	{/if}
</section>

<style>
	/* placed by the map's top layer: under the update banner, or near the bottom on phones */
	.prime-offer {
		position: relative;
		inline-size: min(440px, 100%);
		display: grid;
		gap: 10px;
		padding: 26px 20px 18px;
		overflow: hidden;
	}
	.band {
		position: absolute;
		inset: 0 0 auto;
		block-size: 8px;
	}
	.close {
		position: absolute;
		inset-block-start: 12px;
		inset-inline-end: 8px;
	}
	.dx-title {
		font-size: 28px;
		padding-inline-end: 36px;
	}
	.lead {
		font-size: 15.5px;
		line-height: 1.45;
		color: var(--dx-ink);
		max-inline-size: 40ch;
	}
	.dx-hint {
		max-inline-size: 52ch;
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		margin-block-start: 6px;
	}
	.sort {
		justify-self: start;
	}
	.sort:disabled {
		opacity: 0.5;
		cursor: default;
	}
</style>
