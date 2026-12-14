<script lang="ts">
	import Button from '#lib/dx/Button.svelte';
	import Segmented from '#lib/dx/Segmented.svelte';
	import Sheet from '#lib/dx/Sheet.svelte';
	import { api } from '#lib/api/client.ts';
	import { message, type CourseStore } from '#lib/api/events.svelte.ts';
	import type { Unit } from '#lib/api/bindings.ts';

	/** Edit a unit's details in a sheet: title, summary, objectives, module, minutes to learn and exam weight. */
	let { store, unit, onclose }: { store: CourseStore; unit: Unit; onclose: () => void } = $props();

	const g = $derived(store.graph.value!);
	const modules = $derived([...new Set(g.units.map((u) => u.module).filter(Boolean))]);
	const listId = $props.id();
	// the sheet is opened fresh each time, so it starts from the unit as it is now
	// svelte-ignore state_referenced_locally
	let f = $state({ title: unit.title, summary: unit.summary, objectives: unit.objectives.join('\n'), module: unit.module, estMinutes: unit.estMinutes, weight: String(unit.weight) as '1' | '2' | '3' });
	let saving = $state(false);
	let error = $state<string | null>(null);

	async function save(e: SubmitEvent) {
		e.preventDefault();
		if (!f.title.trim()) return;
		saving = true;
		error = null;
		try {
			const u = await api.patchUnit(unit.id, {
				title: f.title.trim(),
				summary: f.summary.trim(),
				objectives: f.objectives
					.split('\n')
					.map((s) => s.trim())
					.filter(Boolean),
				module: f.module.trim(),
				estMinutes: Math.max(5, Math.round(f.estMinutes)),
				weight: Number(f.weight)
			});
			const i = g.units.findIndex((x) => x.id === u.id);
			if (i >= 0) g.units[i] = u;
			onclose();
		} catch (err) {
			error = message(err);
		} finally {
			saving = false;
		}
	}
</script>

<Sheet title="Edit this unit" about={unit.title} {onclose} width={560}>
	<form class="edit" onsubmit={save}>
		<label class="dx-field"><span class="dx-label">Title</span><input class="dx-input" bind:value={f.title} required /></label>
		<label class="dx-field"><span class="dx-label">Summary</span><textarea class="dx-textarea" bind:value={f.summary} rows="3"></textarea></label>
		<label class="dx-field"><span class="dx-label">Objectives, one per line</span><textarea class="dx-textarea" bind:value={f.objectives} rows="4" placeholder="By the end you can…"></textarea></label>
		<div class="two">
			<label class="dx-field">
				<span class="dx-label">Module</span>
				<input class="dx-input" bind:value={f.module} list={listId} />
				<datalist id={listId}>{#each modules as m (m)}<option value={m}></option>{/each}</datalist>
			</label>
			<label class="dx-field"><span class="dx-label">Minutes to learn</span><input class="dx-input num" type="number" min="5" max="600" step="5" bind:value={f.estMinutes} /></label>
		</div>
		<div class="dx-field">
			<span class="dx-label">Exam weight</span>
			<Segmented
				options={[
					{ value: '1', label: 'Minor' },
					{ value: '2', label: 'Important' },
					{ value: '3', label: 'Central' }
				]}
				bind:value={f.weight}
				label="Exam weight"
			/>
		</div>
		{#if error}<div class="dx-error" role="alert"><span>Didn’t save: {error}</span><button type="submit" class="dx-link">Try again</button></div>{/if}
		<div data-footer class="end">
			<Button variant="quiet" onclick={onclose}>Cancel</Button>
			<Button variant="secondary" type="submit" busy={saving} disabled={!f.title.trim()}>Save</Button>
		</div>
	</form>
</Sheet>

<style>
	.edit {
		display: grid;
		gap: 14px;
	}
	.two {
		display: grid;
		grid-template-columns: 1.4fr 1fr;
		gap: 12px;
	}
	.end {
		display: flex;
		justify-content: flex-end;
		gap: 8px;
	}
	@media (max-width: 600px) {
		.two {
			grid-template-columns: 1fr;
		}
	}
</style>
