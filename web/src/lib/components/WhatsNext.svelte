<script lang="ts">
	import Play from '@lucide/svelte/icons/play';
	import Lock from '@lucide/svelte/icons/lock';
	import Layers from '@lucide/svelte/icons/layers';
	import type { CourseStore } from '#lib/api/events.svelte.ts';
	import { learnWithTutor, reviewUnits } from '#lib/actions.ts';
	import { roadmap } from '#lib/next.ts';
	import { minutes } from '#lib/format.ts';

	/**
	 * What's next: a compact vertical roadmap of the course. The units you can take up now (every prerequisite learned)
	 * come first as big choices, in the planner's order so the top one is what it would pick, each with why; then the
	 * ones a single prerequisite away, greyed, with what's missing; and Review due cards when any are due. Picking a unit
	 * starts Learn with tutor on it. `onpick` runs after any pick (a sheet closes itself with it).
	 */
	let { store, onpick }: { store: CourseStore; onpick?: () => void } = $props();

	$effect(() => store.plan.ensure());
	const map = $derived(store.graph.value ? roadmap(store.graph.value, store.plan.value) : null);

	function learn(id: string) {
		onpick?.();
		void learnWithTutor(store, id);
	}
</script>

{#if map}
	<div class="next">
		{#if map.now.length}
			<p class="dx-label">Ready now</p>
			<ol class="now">
				{#each map.now as n (n.unit.id)}
					<li>
						<button type="button" class="pick" class:top={n.top} onclick={() => learn(n.unit.id)}>
							<span class="dot" aria-hidden="true"></span>
							<span class="body">
								<span class="title">{n.unit.title}</span>
								<span class="why dx-label">{[n.top ? 'The plan’s pick' : '', ...n.why, minutes(n.unit.estMinutes)].filter(Boolean).join(' · ')}</span>
							</span>
							<span class="go"><Play size={14} aria-hidden="true" /> Learn with tutor</span>
						</button>
					</li>
				{/each}
			</ol>
		{:else if map.left === 0}
			<p class="done">Every unit is learned. Keep it fresh with reviews and a mock exam.</p>
		{/if}
		{#if map.due}
			<button type="button" class="review" onclick={() => (onpick?.(), reviewUnits(store.id))}>
				<Layers size={14} aria-hidden="true" /> Review due cards <span class="dx-label">{map.due} due</span>
			</button>
		{/if}
		{#if map.soon.length}
			<p class="dx-label">Almost (one step away)</p>
			<ol class="soon">
				{#each map.soon as s (s.unit.id)}
					<li>
						<Lock size={12} aria-hidden="true" />
						<span class="title">{s.unit.title}</span>
						<span class="dx-label">after {s.missing.title}</span>
					</li>
				{/each}
			</ol>
		{/if}
	</div>
{/if}

<style>
	.next {
		display: grid;
		gap: 8px;
	}
	ol {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		position: relative;
	}
	/* the roadmap's spine */
	.now::before {
		content: '';
		position: absolute;
		inset-block: 18px;
		inset-inline-start: 17px;
		border-inline-start: 1px dashed var(--dx-line);
	}
	.now {
		gap: 6px;
	}
	.pick {
		position: relative;
		inline-size: 100%;
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		align-items: center;
		gap: 12px;
		min-block-size: var(--dx-tap);
		padding: 12px;
		text-align: start;
		font: inherit;
		color: inherit;
		background: var(--dx-ground);
		border: 1px solid var(--dx-line);
		border-radius: 2px;
		cursor: pointer;
	}
	.pick:hover,
	.pick:focus-visible {
		border-color: var(--dx-ink);
	}
	.pick.top {
		border-color: var(--dx-ink);
		padding-block: 16px;
	}
	.pick.top .title {
		font-size: 16px;
	}
	.dot {
		inline-size: 11px;
		block-size: 11px;
		border-radius: 50%;
		border: 1.5px solid var(--dx-ink);
		background: var(--dx-ground);
	}
	.top .dot {
		background: var(--dx-ink);
	}
	.body {
		display: grid;
		gap: 3px;
		min-inline-size: 0;
	}
	.title {
		font-weight: 600;
	}
	.go {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font-size: 13px;
		white-space: nowrap;
	}
	.pick:not(.top) .go {
		color: var(--dx-ink-3);
	}
	.review {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		justify-self: start;
		min-block-size: var(--dx-tap);
		padding: 0 12px;
		font: inherit;
		color: inherit;
		background: none;
		border: 1px solid var(--dx-line);
		border-radius: 2px;
		cursor: pointer;
	}
	.soon {
		gap: 2px;
		color: var(--dx-ink-3);
	}
	.soon li {
		display: flex;
		align-items: baseline;
		flex-wrap: wrap;
		gap: 4px 8px;
		padding: 6px 12px;
	}
	.soon .title {
		font-weight: 400;
	}
	.done {
		margin: 0;
	}
	@media (max-width: 560px) {
		.pick {
			grid-template-columns: auto minmax(0, 1fr);
		}
		.go {
			grid-column: 2;
		}
	}
</style>
