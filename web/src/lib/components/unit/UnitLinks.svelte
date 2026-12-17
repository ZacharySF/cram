<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import Select from '#lib/dx/Select.svelte';
	import { api } from '#lib/api/client.ts';
	import { message, type CourseStore } from '#lib/api/events.svelte.ts';
	import type { Prereq } from '#lib/api/bindings.ts';
	import { ancestors } from '#lib/model.ts';
	import { chapterTitle } from '#lib/format.ts';
	import { ui } from '#lib/ui.svelte.ts';

	/**
	 * A unit's place in the map, editable: what it needs first and what it unlocks, each linked unit removable (its ×,
	 * or Delete on it), an Add at the end of each side offering only units that wouldn't make a loop.
	 */
	let { store, unitId, onopen }: { store: CourseStore; unitId: string; onopen: (id: string) => void } = $props();
	const uid = $props.id();

	const g = $derived(store.graph.value!);
	const blockers = $derived(g.states.find((s) => s.unitId === unitId)?.blockedBy ?? []);
	const needs = $derived(g.prereqs.filter((p) => p.to === unitId).map((p) => p.from));
	const unlocks = $derived(g.prereqs.filter((p) => p.from === unitId).map((p) => p.to));
	/** Units that may be added on a side: not this one, not already there, and not one that would make a loop. */
	const addable = $derived.by(() => {
		const after = new Set(ancestors(g.prereqs.map((p) => ({ from: p.to, to: p.from })), unitId));
		const before = new Set(ancestors(g.prereqs, unitId));
		const groups = (skip: Set<string>, have: string[]) => {
			const by = new Map<string, { id: string; title: string }[]>();
			for (const u of g.units)
				if (u.id !== unitId && !have.includes(u.id) && !skip.has(u.id)) {
					const m = u.module ? chapterTitle(u.module) : 'No module';
					by.set(m, [...(by.get(m) ?? []), { id: u.id, title: u.title }]);
				}
			return [...by].map(([module, units]) => ({ module, units }));
		};
		return { needs: groups(after, needs), unlocks: groups(before, unlocks) };
	});
	const title = (id: string) => g.units.find((u) => u.id === id)?.title ?? 'Unit';

	async function link(p: Prereq) {
		if (g.prereqs.some((x) => x.from === p.from && x.to === p.to)) return;
		g.prereqs.push(p);
		try {
			await api.addPrereq(p);
		} catch (err) {
			const i = g.prereqs.findIndex((x) => x.from === p.from && x.to === p.to);
			if (i >= 0) g.prereqs.splice(i, 1);
			ui.say(`Couldn’t link them: ${message(err)}`);
		}
	}
	async function unlink(p: Prereq, focusAfter?: HTMLElement | null) {
		const i = g.prereqs.findIndex((x) => x.from === p.from && x.to === p.to);
		if (i < 0) return;
		g.prereqs.splice(i, 1);
		focusAfter?.focus();
		try {
			await api.removePrereq(p);
		} catch (err) {
			g.prereqs.push(p);
			ui.say(`Couldn’t remove that link: ${message(err)}`);
		}
	}
	function picked(id: string, side: 'needs' | 'unlocks') {
		void link(side === 'needs' ? { from: id, to: unitId } : { from: unitId, to: id });
	}
	/** Delete or Backspace on a linked unit removes it; focus moves to the next one, else the side's Add. */
	function chipKey(e: KeyboardEvent, p: Prereq) {
		if (e.key !== 'Delete' && e.key !== 'Backspace') return;
		e.preventDefault();
		e.stopPropagation();
		const li = (e.currentTarget as HTMLElement).closest('li');
		const next = (li?.nextElementSibling ?? li?.previousElementSibling)?.querySelector<HTMLElement>('button');
		void unlink(p, next);
	}
</script>

{#snippet side(label: string, ids: string[], groups: { module: string; units: { id: string; title: string }[] }[], kind: 'needs' | 'unlocks')}
	<div class="side">
		<span class="dx-label side-name" id={`${uid}-${kind}`}>{label}</span>
		<ul class="linked" aria-labelledby={`${uid}-${kind}`}>
			{#each ids as id (id)}
				{@const p = kind === 'needs' ? { from: id, to: unitId } : { from: unitId, to: id }}
				{@const waiting = kind === 'needs' && blockers.includes(id)}
				<li class="link-chip" class:waiting>
					<button
						type="button"
						class="go dx-dith"
						title={waiting ? `Not mastered yet. Open ${title(id)}` : `Open ${title(id)}`}
						aria-keyshortcuts="Delete"
						onclick={() => onopen(id)}
						onkeydown={(e) => chipKey(e, p)}
					>
						{#if waiting}<span class="dx-dot" aria-hidden="true"></span>{/if}<span class="chip-name">{title(id)}</span>
						{#if waiting}<span class="sr-only">, not mastered yet</span>{/if}
					</button>
					<button type="button" class="x" aria-label={`Remove ${title(id)} from ${label}`} title="Remove" onclick={(e) => unlink(p, e.currentTarget.closest('.side')?.querySelector<HTMLElement>('[role="combobox"]'))}><X /></button>
				</li>
			{/each}
			{#if groups.length}
				<li>
					<Select
						look="add"
						reset
						options={groups.flatMap((m) => m.units.map((u) => ({ value: u.id, label: u.title, group: m.module })))}
						placeholder={ids.length ? 'Add' : 'Add one'}
						label={kind === 'needs' ? 'Add a unit this one needs first' : 'Add a unit this one unlocks'}
						onchange={(id) => picked(id, kind)}
					/>
				</li>
			{/if}
			{#if !ids.length}
				<li class="none dx-hint">{kind === 'needs' ? 'Nothing: it can come first.' : 'Nothing yet.'}</li>
			{/if}
		</ul>
	</div>
{/snippet}

<section class="map-links" aria-label="Where it sits in the map">
	{@render side('Needs first', needs, addable.needs, 'needs')}
	{@render side('Unlocks', unlocks, addable.unlocks, 'unlocks')}
</section>

<style>
	.map-links {
		display: grid;
		border-block: 1px solid var(--dx-line);
	}
	.side {
		display: grid;
		grid-template-columns: 88px minmax(0, 1fr);
		align-items: start;
		gap: 10px;
		padding-block: 10px;
	}
	.side + .side {
		border-block-start: 1px solid var(--dx-line);
	}
	.side-name {
		padding-block-start: 5px;
	}
	.linked {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
	}
	.link-chip {
		position: relative;
		display: inline-flex;
		align-items: center;
		max-inline-size: 100%;
		min-block-size: 26px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r-sm);
		background: var(--dx-sunk);
	}
	.link-chip.waiting {
		border-style: dashed;
	}
	.go {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-inline-size: 0;
		min-block-size: 24px;
		padding: 0 4px 0 8px;
		border: 0;
		border-radius: var(--dx-r-sm) 0 0 var(--dx-r-sm);
		background: none;
		font-size: 13px;
		color: var(--dx-ink);
		cursor: pointer;
		text-align: start;
	}
	.go .dx-dot {
		--tone: var(--dx-a2);
	}
	.chip-name {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.x {
		display: inline-grid;
		place-items: center;
		flex: none;
		inline-size: 24px;
		block-size: 24px;
		padding: 0;
		border: 0;
		border-inline-start: 1px solid var(--dx-line);
		border-radius: 0 var(--dx-r-sm) var(--dx-r-sm) 0;
		background: none;
		color: var(--dx-ink-3);
		cursor: pointer;
	}
	.x:hover {
		color: var(--dx-ink);
		background: var(--dx-dot-hover-flat) left top / var(--dx-dot-flat-size);
	}
	.x :global(svg) {
		inline-size: 12px;
		block-size: 12px;
	}
	.none {
		align-self: center;
		padding-inline-start: 4px;
	}
	@media (pointer: coarse) {
		.link-chip {
			min-block-size: 40px;
		}
		.go {
			min-block-size: 38px;
		}
		.x {
			inline-size: 40px;
			block-size: 38px;
		}
	}
	@media (max-width: 760px) {
		.side {
			grid-template-columns: minmax(0, 1fr);
			gap: 6px;
		}
		.side-name {
			padding: 0;
		}
	}
</style>
