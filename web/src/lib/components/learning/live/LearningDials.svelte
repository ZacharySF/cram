<script lang="ts">
	import DialRow from './DialRow.svelte';
	import { learning } from '#lib/learning.svelte.ts';
	import { groupsOf } from '#lib/learning.ts';
	import { message } from '#lib/api/events.svelte.ts';
	import type { DialId, Dials, LearningCatalog } from '#lib/api/bindings.ts';

	/**
	 * The learner's dials in the catalog's groups (How it teaches, checks, talks), always adjustable: drag one (or
	 * arrow it) and on release it saves with the why "You moved it" (the first save makes the profile), showing
	 * from → to until the next move; under them the evidence for the dial last touched. The groups sit side by side
	 * when there's room, else stacked with two dials a row, one in a narrow panel.
	 */
	let { catalog, dials }: { catalog: LearningCatalog; dials: Dials } = $props();

	/** the dial in hand (or last moved), its value before and now */
	let moving = $state<{ id: DialId; from: number; to: number; live: boolean } | null>(null);
	let busy = $state(false);
	let error = $state<string | null>(null);

	const groups = $derived(groupsOf(catalog));
	const focus = $derived(catalog.dials.find((d) => d.id === (moving?.id ?? catalog.dials[0]?.id)));
	const valueOf = (id: DialId) => (moving?.id === id ? moving.to : dials[id]);

	function start(id: DialId) {
		if (moving?.id === id && moving.live) return;
		moving = { id, from: dials[id], to: dials[id], live: true };
	}

	async function commit(id: DialId, v: number) {
		const from = moving?.id === id ? moving.from : dials[id];
		moving = { id, from, to: v, live: false };
		if (v === dials[id]) return;
		busy = true;
		error = null;
		try {
			await learning.patch({ dials: { ...dials, [id]: v }, why: 'You moved it' });
		} catch (e) {
			error = `Couldn’t save that dial: ${message(e)}`;
			moving = null;
		} finally {
			busy = false;
		}
	}
</script>

<div class="dials">
	<div class="groups">
		{#each groups as g (g.name)}
			<section class="group" aria-label={g.name}>
				<h4 class="gname dx-label">{g.name}</h4>
				<div class="grid">
					{#each g.dials as d (d.id)}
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
			</section>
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
	.groups {
		display: grid;
		gap: 18px 20px;
	}
	.group {
		display: grid;
		align-content: start;
		gap: 2px;
	}
	.gname {
		margin: 0;
		padding: 0 14px 4px;
		border-block-end: 1px solid var(--dx-line);
	}
	.grid {
		display: grid;
		grid-template-columns: 1fr;
		gap: 2px 20px;
		align-content: start;
	}
	@container (min-inline-size: 560px) {
		.grid {
			grid-template-columns: 1fr 1fr;
		}
	}
	@container (min-inline-size: 960px) {
		.groups {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
		.grid {
			grid-template-columns: 1fr;
		}
	}
	.cell {
		padding: 8px 14px 10px;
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
