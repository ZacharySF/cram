<script lang="ts">
	import Pin from '@lucide/svelte/icons/pin';
	import Ban from '@lucide/svelte/icons/ban';
	import type { CourseStore } from '#lib/api/events.svelte.ts';
	import type { UnitFlag } from '#lib/api/bindings.ts';
	import { setFlag } from '#lib/actions.ts';

	/** Must cover (planned first, never skipped) and Not on my exam (never planned): toggles, at most one on. */
	let { store, unitId, compact = false }: { store: CourseStore; unitId: string; compact?: boolean } = $props();

	const flag = $derived(store.graph.value?.units.find((u) => u.id === unitId)?.flag ?? null);
	const title = $derived(store.graph.value?.units.find((u) => u.id === unitId)?.title ?? 'this unit');
	const toggle = (f: UnitFlag) => void setFlag(store, unitId, flag === f ? null : f);
</script>

<span class="flags" class:compact>
	<button
		type="button"
		class="dx-chip"
		aria-pressed={flag === 'pinned'}
		aria-label={compact ? `Must cover: ${title}` : undefined}
		title="Planned first and never skipped"
		onclick={() => toggle('pinned')}><Pin size={12} aria-hidden="true" />{#if !compact || flag === 'pinned'}<span>Must cover</span>{/if}</button
	>
	<button
		type="button"
		class="dx-chip"
		aria-pressed={flag === 'excluded'}
		aria-label={compact ? `Not on my exam: ${title}` : undefined}
		title="Left out of the plan and the cram sheet"
		onclick={() => toggle('excluded')}><Ban size={12} aria-hidden="true" />{#if !compact || flag === 'excluded'}<span>Not on my exam</span>{/if}</button
	>
</span>

<style>
	.flags {
		display: inline-flex;
		flex-wrap: wrap;
		gap: 4px;
	}
	.compact .dx-chip {
		min-block-size: 24px;
		padding: 0 6px;
	}
	@media (pointer: coarse) {
		.compact .dx-chip {
			min-block-size: 36px;
			min-inline-size: 36px;
			justify-content: center;
		}
	}
</style>
