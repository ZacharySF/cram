<script lang="ts">
	import Segmented from '#lib/dx/Segmented.svelte';
	import NotesBody from '#lib/components/unit/NotesBody.svelte';
	import type { Form } from '#lib/components/unit/notes.ts';
	import { coverage } from '#lib/components/unit/notes.ts';
	import { NOTES, PARSED, STORE, SUMMARY, UNIT } from './data.ts';
	import { getView } from './view.ts';

	/**
	 * The unit's notes as the page shows them (`#notes`): the bar (Notes, the form switch, the checker's line) over the
	 * real notes body, Detailed or Summary; as a picture, only its first part (about all the first screen shows).
	 */
	let { bar = true, title = true }: { bar?: boolean; title?: boolean } = $props();
	const view = getView();

	const FORMS: { value: Form; label: string }[] = [
		{ value: 'detailed', label: 'Detailed' },
		{ value: 'summary', label: 'Summary' },
		{ value: 'interactive', label: 'Interactive' }
	];
	let form = $state<Form>('detailed');
	const notes = $derived.by(() => {
		const n = form === 'summary' ? SUMMARY : PARSED;
		return view.full ? n : { lead: n.lead, parts: n.parts.slice(0, 1) };
	});
	const cov = NOTES.check ? coverage(NOTES.check) : null;
</script>

<section id="notes" class="notes" aria-label="Notes">
	{#if bar}
		<div class="bar">
			{#if title}<h2 class="dx-label">Notes</h2>{/if}
			<Segmented options={FORMS} bind:value={form} label="Notes form" />
			{#if cov}<span class="cov dx-faint">{cov.line} · {NOTES.check?.quotesFound}/{NOTES.check?.quotes} quotes on their pages</span>{/if}
		</div>
	{/if}
	<NotesBody {notes} {form} courseId={STORE.id} unitId={UNIT.id} />
</section>

<style>
	.notes {
		display: grid;
		gap: 16px;
		min-inline-size: 0;
	}
	.bar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px 16px;
		padding-block-end: 12px;
		border-block-end: 1px solid var(--dx-line);
	}
	h2 {
		margin: 0;
	}
	.cov {
		font: 12px var(--dx-mono);
	}
</style>
