<script lang="ts">
	import { untrack } from 'svelte';
	import Button from '#lib/dx/Button.svelte';
	import Share2 from '@lucide/svelte/icons/share-2';
	import { message, type CourseStore } from '#lib/api/events.svelte.ts';
	import { ago } from '#lib/format.ts';
	import { changeWords } from '#lib/share.ts';
	import { ui } from '#lib/ui.svelte.ts';

	/**
	 * Where the course came from and sharing it on. A course from a share link checks for a newer revision by itself
	 * (here on open, on the map and from the bell); this row says how that stands, with Update when there is one and
	 * Check now to ask the share at once.
	 */
	let { store }: { store: CourseStore } = $props();
	const course = $derived(store.graph.value!.course);

	$effect(() => {
		if (course.origin?.shareId) untrack(() => store.checkForUpdate());
	});

	let updating = $state(false);
	async function update() {
		updating = true;
		try {
			const words = changeWords(await store.applyUpdate());
			ui.say(`Updated${words ? `: ${words}` : ''}.`);
		} catch (e) {
			ui.say(`Couldn’t update: ${message(e)}`);
		} finally {
			updating = false;
		}
	}
</script>

{#if course.origin}
	{@const o = course.origin}
	{@const check = store.update.value}
	<div class="dx-field">
		<span class="dx-label">Where it came from</span>
		{#if o.shareId}
			<span class="dx-hint">
				{o.author ? `${o.author}’s` : 'A'} <a href={o.url} target="_blank" rel="noopener noreferrer">share link</a>, {ago(o.importedAt)}; revision {o.revision}.
			</span>
			<div class="row" role="status">
				{#if store.update.error || check?.error}
					<span class="dx-hint">Couldn’t check: {store.update.error || check?.error}</span>
					<button type="button" class="dx-link" onclick={() => store.checkForUpdate(true)}>Check now</button>
				{:else if check?.available}
					<span class="dx-hint">Update available: revision {check.latest}{check.changes && changeWords(check.changes) ? ` (${changeWords(check.changes)})` : ''}.</span>
					<Button variant="secondary" busy={updating} onclick={update}>Update</Button>
				{:else if check}
					<span class="dx-hint">Up to date · checked {ago(check.checkedAt)}</span>
					<button type="button" class="dx-link" disabled={store.update.loading} onclick={() => store.checkForUpdate(true)}>Check now</button>
				{:else}
					<span class="dx-hint">Checking for updates…</span>
				{/if}
			</div>
		{:else}
			<span class="dx-hint">A <code>.cram</code> file{o.author ? ` from ${o.author}` : ''}, {ago(o.importedAt)}. Files don’t bring updates.</span>
		{/if}
	</div>
{/if}
<div class="dx-field">
	<span class="dx-label">Share this course</span>
	<span class="dx-hint">
		{#if course.share}
			Published as a link, revision {course.share.revision}, {ago(course.share.publishedAt)}.{course.share.stale ? ' Changed since; publish an update to send it.' : ''}
		{:else}
			As a <code>.cram</code> file or a link. Others start fresh; your progress stays here.
		{/if}
	</span>
	<div class="row">
		<Button variant="secondary" onclick={() => (ui.share = store.id)}>
			{#snippet icon()}<Share2 />{/snippet}
			{course.share ? 'Link and updates…' : 'Share…'}
		</Button>
	</div>
</div>

<style>
	.row {
		display: flex;
		align-items: center;
		gap: 12px;
		flex-wrap: wrap;
	}
	code {
		font-family: var(--dx-mono);
		font-size: 12px;
		color: var(--dx-ink-2);
	}
</style>
