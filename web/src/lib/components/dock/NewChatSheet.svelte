<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import Button from '#lib/dx/Button.svelte';
	import Segmented from '#lib/dx/Segmented.svelte';
	import Select from '#lib/dx/Select.svelte';
	import Sheet from '#lib/dx/Sheet.svelte';
	import { startChat } from '#lib/actions.ts';
	import type { CourseStore } from '#lib/api/events.svelte.ts';
	import type { ChatRole } from '#lib/api/bindings.ts';
	import { ROLE_ABOUT, ROLE_LABEL, unitChoices } from '#lib/model.ts';
	import { ui } from '#lib/ui.svelte.ts';

	/**
	 * New chat: pick the role, attach units (the map selection comes in), say the first thing. A Tutor teaches one unit
	 * or, with none, any topic: what you type is what it teaches, and it links the chat to the unit it belongs to.
	 */
	let { store }: { store: CourseStore } = $props();

	const init = ui.newChat!;
	const uid = $props.id();
	let role = $state<ChatRole>(init.role);
	let unitIds = $state<string[]>([...init.unitIds]);
	let text = $state('');
	let busy = $state(false);

	const g = $derived(store.graph.value!);
	const ROLES: { value: ChatRole; label: string }[] = (['tutor', 'guide', 'builder'] as const).map((r) => ({ value: r, label: ROLE_LABEL[r] }));
	const close = () => (ui.newChat = null);
	/** A Tutor teaches one unit, or none: any topic. */
	const tutorUnit = $derived(unitIds[0] ?? '');
	const open = $derived(role === 'tutor' && !tutorUnit);
	const tutorChoices = $derived([{ value: '', label: 'No unit: any topic' }, ...unitChoices(g.units)]);
	const addChoices = $derived(unitChoices(g.units, (id) => unitIds.includes(id) && 'Attached'));

	async function go(e: SubmitEvent) {
		e.preventDefault();
		busy = true;
		try {
			await startChat(store, role, role === 'tutor' ? unitIds.slice(0, 1) : unitIds, text.trim());
			close();
		} catch {
			// startChat already said why
		} finally {
			busy = false;
		}
	}
</script>

<Sheet title="New chat" about={ROLE_ABOUT[role]} onclose={close} width={560}>
	<form class="form" onsubmit={go}>
		<div class="dx-field">
			<span class="dx-label">Who</span>
			<Segmented options={ROLES} bind:value={role} label="Agent role" />
		</div>
		{#if role === 'tutor'}
			<div class="dx-field">
				<span class="dx-label" id={`${uid}-unit`}>Unit <span class="dx-faint">(optional)</span></span>
				<Select options={tutorChoices} value={tutorUnit} labelledby={`${uid}-unit`} onchange={(v) => (unitIds = v ? [v] : [])} />
			</div>
		{:else}
			<div class="dx-field">
				<span class="dx-label">About <span class="dx-faint">(optional)</span></span>
				<div class="chips">
					{#each unitIds as id (id)}
						<span class="dx-chip">
							{g.units.find((u) => u.id === id)?.title ?? id}
							<button type="button" class="x" aria-label="Remove" onclick={() => (unitIds = unitIds.filter((x) => x !== id))}><X size={12} /></button>
						</span>
					{/each}
					<Select
						look="add"
						reset
						options={addChoices}
						placeholder={unitIds.length ? 'Add a unit' : 'Attach a unit'}
						label="Attach a unit"
						onchange={(v) => {
							if (!unitIds.includes(v)) unitIds = [...unitIds, v];
						}}
					/>
				</div>
			</div>
		{/if}
		<label class="dx-field">
			<span class="dx-label">{open ? 'What do you want to learn?' : 'First message'} <span class="dx-faint">(optional)</span></span>
			<textarea
				class="dx-textarea"
				bind:value={text}
				rows="3"
				placeholder={open ? 'The chain rule, quickly. Or leave it empty and the tutor asks.' : role === 'builder' ? 'Split “Double integrals” into rectangular and polar.' : 'Where do people usually go wrong here?'}
			></textarea>
		</label>
		<div data-footer>
			<Button variant="quiet" onclick={close}>Cancel</Button>
			<Button variant="secondary" type="submit" {busy}>Start</Button>
		</div>
	</form>
</Sheet>

<style>
	.form {
		display: grid;
		gap: 16px;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		align-items: center;
	}
	.x {
		display: inline-grid;
		place-items: center;
		padding: 0;
		background: none;
		border: 0;
		color: var(--dx-ink-3);
		cursor: pointer;
	}
	[data-footer] {
		display: flex;
		justify-content: flex-end;
		gap: 8px;
	}
</style>
