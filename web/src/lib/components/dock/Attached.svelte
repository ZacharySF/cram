<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import Select from '#lib/dx/Select.svelte';
	import type { CourseStore } from '#lib/api/events.svelte.ts';
	import type { ChatRole } from '#lib/api/bindings.ts';
	import { unitChoices } from '#lib/model.ts';
	import { attach, detach } from './new-chat.ts';

	/**
	 * The units of a chat with no messages yet, beside its role button: each as a chip with its ×, then "Attach a unit".
	 * A Tutor takes one unit or none: attaching replaces its unit.
	 */
	let { store, role, unitIds, onchange }: { store: CourseStore; role: ChatRole; unitIds: string[]; onchange: (ids: string[]) => void } = $props();

	const units = $derived(store.graph.value?.units ?? []);
	const choices = $derived(unitChoices(units, (id) => unitIds.includes(id) && 'Attached'));
</script>

{#each unitIds as id (id)}
	<span class="dx-chip unit">
		{units.find((u) => u.id === id)?.title ?? id}
		<button type="button" class="x" aria-label={`Detach ${units.find((u) => u.id === id)?.title ?? 'this unit'}`} title="Detach" onclick={() => onchange(detach({ role, unitIds }, id).unitIds)}
			><X size={12} /></button
		>
	</span>
{/each}
{#if units.length}
	<Select
		look="add"
		reset
		options={choices}
		placeholder={role === 'tutor' && unitIds.length ? 'Change the unit' : 'Attach a unit'}
		label="Attach a unit"
		onchange={(v) => onchange(attach({ role, unitIds }, v).unitIds)}
	/>
{/if}

<style>
	.unit {
		padding-inline-end: 2px;
	}
	.x {
		display: grid;
		place-items: center;
		inline-size: 18px;
		block-size: 18px;
		padding: 0;
		border: 0;
		border-radius: var(--dx-r-sm);
		background: none;
		color: var(--dx-ink-3);
		cursor: pointer;
	}
	.x:hover,
	.x:focus-visible {
		color: var(--dx-ink);
	}
</style>
