<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import Button from '#lib/dx/Button.svelte';
	import Segmented from '#lib/dx/Segmented.svelte';
	import Sheet from '#lib/dx/Sheet.svelte';
	import { startChat } from '#lib/actions.ts';
	import type { CourseStore } from '#lib/api/events.svelte.ts';
	import type { ChatRole } from '#lib/api/bindings.ts';
	import { ROLE_ABOUT, ROLE_LABEL } from '#lib/model.ts';
	import { ui } from '#lib/ui.svelte.ts';

	/** New chat: pick the role, attach units (the map selection comes in), say the first thing. */
	let { store }: { store: CourseStore } = $props();

	const init = ui.newChat!;
	let role = $state<ChatRole>(init.role);
	let unitIds = $state<string[]>([...init.unitIds]);
	let text = $state('');
	let busy = $state(false);
	let adding = $state('');

	const g = $derived(store.graph.value!);
	const ROLES: { value: ChatRole; label: string }[] = (['tutor', 'guide', 'builder'] as const).map((r) => ({ value: r, label: ROLE_LABEL[r] }));
	const close = () => (ui.newChat = null);
	const valid = $derived(role !== 'tutor' || unitIds.length > 0);

	async function go(e: SubmitEvent) {
		e.preventDefault();
		if (!valid) return;
		busy = true;
		try {
			const first = text.trim();
			await startChat(store, role, unitIds, first);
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
		<div class="dx-field">
			<span class="dx-label">About {role === 'tutor' ? '(the unit to learn)' : '(optional)'}</span>
			<div class="chips">
				{#each unitIds as id (id)}
					<span class="dx-chip">
						{g.units.find((u) => u.id === id)?.title ?? id}
						<button type="button" class="x" aria-label="Remove" onclick={() => (unitIds = unitIds.filter((x) => x !== id))}><X size={12} /></button>
					</span>
				{/each}
				<select
					class="dx-select add"
					bind:value={adding}
					aria-label="Attach a unit"
					onchange={() => {
						if (adding && !unitIds.includes(adding)) unitIds = role === 'tutor' ? [adding] : [...unitIds, adding];
						adding = '';
					}}
				>
					<option value="">{unitIds.length ? 'Add a unit…' : 'Attach a unit…'}</option>
					{#each g.units as u (u.id)}<option value={u.id} disabled={unitIds.includes(u.id)}>{u.title}</option>{/each}
				</select>
			</div>
		</div>
		<label class="dx-field">
			<span class="dx-label">First message <span class="dx-faint">(optional)</span></span>
			<textarea class="dx-textarea" bind:value={text} rows="3" placeholder={role === 'builder' ? 'Split “Double integrals” into rectangular and polar.' : 'Where do people usually go wrong here?'}></textarea>
		</label>
		<div data-footer>
			<Button variant="quiet" onclick={close}>Cancel</Button>
			<Button variant="secondary" type="submit" disabled={!valid} {busy}>Start</Button>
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
	.add {
		inline-size: auto;
		min-inline-size: 180px;
		flex: 1;
	}
	[data-footer] {
		display: flex;
		justify-content: flex-end;
		gap: 8px;
	}
</style>
