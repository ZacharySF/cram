<script lang="ts">
	import DialRow from './DialRow.svelte';
	import { learning } from '#lib/learning.svelte.ts';
	import { message } from '#lib/api/events.svelte.ts';
	import type { DialId, LearningCatalog, LearningProfile } from '#lib/api/bindings.ts';

	/**
	 * The learner's six dials, always adjustable: drag one (or arrow it) and on release it saves with the why "You
	 * moved it", showing from → to until the next move; under them the evidence for the dial last touched. Two columns
	 * when there's room, one in a narrow panel.
	 */
	let { catalog, profile, onchange }: { catalog: LearningCatalog; profile: LearningProfile; onchange?: (p: LearningProfile) => void } = $props();

	/** the dial in hand (or last moved), its value before and now */
	let moving = $state<{ id: DialId; from: number; to: number; live: boolean } | null>(null);
	let busy = $state(false);
	let error = $state<string | null>(null);

	const focus = $derived(catalog.dials.find((d) => d.id === (moving?.id ?? catalog.dials[0]?.id)));
	const valueOf = (id: DialId) => (moving?.id === id ? moving.to : profile.dials[id]);

	function start(id: DialId) {
		if (moving?.id === id && moving.live) return;
		moving = { id, from: profile.dials[id], to: profile.dials[id], live: true };
	}

	async function commit(id: DialId, v: number) {
		const from = moving?.id === id ? moving.from : profile.dials[id];
		moving = { id, from, to: v, live: false };
		if (v === profile.dials[id]) return;
		busy = true;
		error = null;
		try {
			const p = await learning.patch({ dials: { ...profile.dials, [id]: v }, why: 'You moved it' });
			onchange?.(p);
		} catch (e) {
			error = `Couldn’t save that dial: ${message(e)}`;
			moving = null;
		} finally {
			busy = false;
		}
	}
</script>

<div class="dials">
	<div class="grid">
		{#each catalog.dials as d (d.id)}
			{@const on = moving?.id === d.id}
			<div class="cell" class:drag={on}>
				<DialRow
					dial={d}
					value={valueOf(d.id)}
					from={on ? moving?.from : undefined}
					state={on && moving?.live ? 'drag' : 'rest'}
					does
					disabled={busy}
					onstart={() => start(d.id)}
					oninput={(v) => moving?.id === d.id && (moving.to = v)}
					oncommit={(v) => commit(d.id, v)}
				/>
			</div>
		{/each}
	</div>
	{#if error}<p class="dx-error" role="alert">{error}</p>{/if}
	{#if focus}
		<footer class="why">
			<p><span class="dx-label">Why “{focus.name}”</span>{focus.evidence}</p>
		</footer>
	{/if}
</div>

<style>
	.dials {
		container-type: inline-size;
		display: grid;
		gap: 14px;
	}
	.grid {
		display: grid;
		grid-template-columns: 1fr;
		gap: 4px 20px;
		align-content: start;
	}
	@container (min-inline-size: 560px) {
		.grid {
			grid-template-columns: 1fr 1fr;
		}
	}
	.cell {
		padding: 10px 14px 12px;
		border: 1px solid transparent;
	}
	.cell.drag {
		border-color: var(--dx-line-2);
		background: var(--dx-sunk);
	}
	.why {
		padding-block-start: 14px;
		border-block-start: 1px solid var(--dx-line);
	}
	.why p {
		margin: 0;
		font-size: 13.5px;
		line-height: 1.45;
		color: var(--dx-ink-2);
	}
	.why .dx-label {
		margin-inline-end: 10px;
	}
</style>
