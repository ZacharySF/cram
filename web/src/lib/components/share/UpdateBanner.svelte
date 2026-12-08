<script lang="ts">
	import { untrack } from 'svelte';
	import X from '@lucide/svelte/icons/x';
	import Button from '#lib/dx/Button.svelte';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { dissolve } from '#lib/dx/dither.ts';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import { api } from '#lib/api/client.ts';
	import { UPDATE_EVERY, live, message, type CourseStore } from '#lib/api/events.svelte.ts';
	import type { MergeReport } from '#lib/api/bindings.ts';
	import { changeWords, keptWords } from '#lib/share.ts';

	/**
	 * Top of the map, for a course imported from a share link: a quiet line when the sharer published a newer
	 * revision (checked on open and at most every ten minutes), with Apply and Later; after applying, what changed
	 * and what of yours was kept. `onapplied` lets the map bring back its "Find what you know" offer. The map's top
	 * layer places it.
	 */
	let { store, onapplied }: { store: CourseStore; onapplied?: () => void } = $props();

	const g = $derived(store.graph.value!);
	const shareId = $derived(g.course.origin?.shareId ?? '');
	const who = $derived(g.course.origin?.author || 'The sharer');

	$effect(() => {
		if (!shareId) return;
		untrack(() => store.checkForUpdate());
		const t = setInterval(() => store.checkForUpdate(), UPDATE_EVERY);
		return () => clearInterval(t);
	});

	const check = $derived(store.update.value);
	const offered = $derived(!!check?.available && check.latest > store.updateLater);
	const changes = $derived(check?.changes ? changeWords(check.changes) : '');

	let busy = $state(false);
	let error = $state<string | null>(null);
	let applied = $state<{ report: MergeReport; revision: number } | null>(null);

	async function apply() {
		const c = check;
		if (!c) return;
		busy = true;
		error = null;
		try {
			const report = await api.applyUpdate(store.id);
			applied = { report, revision: c.latest };
			store.update.value = { ...c, available: false, current: c.latest, changes: null };
			void store.graph.load();
			void store.plan.load();
			void live.courses.load();
			onapplied?.();
		} catch (e) {
			error = message(e);
		} finally {
			busy = false;
		}
	}
</script>

{#if applied}
	{@const words = changeWords(applied.report)}
	<div class="update dx-pane dx-raised" role="status" transition:dissolve={{ duration: 180 }}>
		<span class="mark" aria-hidden="true"><DitherFill ramp="flat" from={0.6} to={0.6} cell={2} fill={1} colors={[ink.accent]} /></span>
		<div class="text">
			<p><strong>Updated to revision {applied.revision}</strong>{words ? `: ${words}.` : '.'}</p>
			{#each keptWords(applied.report, g.course.origin?.author || 'the sharer') as line (line)}<p class="dx-hint">{line}</p>{/each}
		</div>
		<button type="button" class="dx-icon" aria-label="Dismiss" title="Dismiss" onclick={() => (applied = null)}><X /></button>
	</div>
{:else if offered && check}
	<div class="update offer dx-pane dx-raised" role="status" transition:dissolve={{ duration: 180 }}>
		<span class="mark" aria-hidden="true"><DitherFill ramp="flat" from={0.6} to={0.6} cell={2} fill={1} colors={[ink.accent]} /></span>
		<div class="text">
			<p><strong>{who} updated this course</strong>{changes ? `: ${changes}.` : '.'}</p>
			{#if error}
				<p class="dx-hint" role="alert">Couldn’t apply it: {error}</p>
			{:else}
				<p class="dx-hint">Revision {check.latest}. Your progress and your own edits stay as they are.</p>
			{/if}
		</div>
		<div class="actions">
			<Button variant="secondary" {busy} onclick={apply}>{error ? 'Try again' : 'Apply'}</Button>
			<Button variant="quiet" disabled={busy} onclick={() => (store.updateLater = check.latest)}>Later</Button>
		</div>
	</div>
{/if}

<style>
	.update {
		inline-size: 100%;
		max-inline-size: 760px;
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 8px 8px 8px 14px;
		font-size: 13.5px;
	}
	.mark {
		position: relative;
		flex: none;
		align-self: flex-start;
		margin-block-start: 5px;
		inline-size: 10px;
		block-size: 10px;
	}
	.text {
		flex: 1;
		min-inline-size: 0;
		display: grid;
		gap: 2px;
	}
	strong {
		font-weight: 600;
		color: var(--dx-ink);
	}
	.actions {
		display: flex;
		gap: 4px;
		flex: none;
	}
	@media (max-width: 600px) {
		.update {
			flex-wrap: wrap;
		}
		.offer .text {
			flex-basis: calc(100% - 30px);
		}
		.actions {
			margin-inline-start: auto;
		}
	}
</style>
