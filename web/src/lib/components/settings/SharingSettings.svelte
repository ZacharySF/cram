<script lang="ts">
	import Button from '#lib/dx/Button.svelte';
	import Share2 from '@lucide/svelte/icons/share-2';
	import type { CourseStore } from '#lib/api/events.svelte.ts';
	import { ago } from '#lib/format.ts';
	import { changeWords } from '#lib/share.ts';
	import { ui } from '#lib/ui.svelte.ts';

	/** Where the course came from (with its update check) and sharing it on. */
	let { store }: { store: CourseStore } = $props();
	const course = $derived(store.graph.value!.course);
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
			<div class="row">
				<Button variant="secondary" busy={store.update.loading} onclick={() => store.checkForUpdate(true)}>Check for updates</Button>
				{#if store.update.error}
					<span class="dx-hint" role="status">Couldn’t check: {store.update.error}</span>
				{:else if check?.error}
					<span class="dx-hint" role="status">Couldn’t check: {check.error}</span>
				{:else if check?.available}
					<span class="dx-hint" role="status">
						Revision {check.latest} is ready{check.changes && changeWords(check.changes) ? ` (${changeWords(check.changes)})` : ''}. <a href={`/c/${store.id}`} onclick={() => (store.updateLater = 0)}>Apply it from the map</a>.
					</span>
				{:else if check}
					<span class="dx-hint" role="status">Up to date.</span>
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
