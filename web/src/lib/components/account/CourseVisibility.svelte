<script lang="ts">
	import { untrack } from 'svelte';
	import { api } from '#lib/api/client.ts';
	import { live, message, type CourseStore } from '#lib/api/events.svelte.ts';
	import type { Visibility } from '#lib/api/bindings.ts';
	import { ui } from '#lib/ui.svelte.ts';
	import PrivacyChoice from './PrivacyChoice.svelte';

	/**
	 * Who can see a course, in its settings: saves on its own, right away. Going to Only me takes it off the profile
	 * first and fails closed: if the account service can't be reached the old choice stays and the line says why.
	 * Friends or Everyone on a course with no share link yet offers to share it.
	 */
	let { store }: { store: CourseStore } = $props();

	const course = $derived(store.graph.value!.course);
	let value = $state<Visibility>(untrack(() => store.graph.value!.course.visibility ?? 'private'));
	let busy = $state(false);
	let error = $state<string | null>(null);
	let saved = $state(false);

	async function save(v: Visibility) {
		const was = course.visibility ?? 'private';
		busy = true;
		error = null;
		saved = false;
		try {
			const c = await api.patchCourse(store.id, { visibility: v });
			const g = store.graph.value;
			if (g) g.course = c;
			saved = true;
			void live.courses.load();
		} catch (err) {
			value = was;
			error = message(err);
		} finally {
			busy = false;
		}
	}
</script>

<div class="vis">
	<PrivacyChoice bind:value disabled={busy} shared={!!course.share} onchange={save} />
	{#if error}
		<p class="dx-error" role="alert">Couldn’t change who can see it, so it stays as it was. {error}</p>
	{:else if value !== 'private' && !course.share}
		<button type="button" class="dx-link" onclick={() => (ui.share = store.id)}>Share it now</button>
	{:else if saved}
		<p class="dx-hint" role="status">Saved.</p>
	{/if}
</div>

<style>
	.vis {
		display: grid;
		justify-items: start;
		gap: 8px;
	}
	p {
		margin: 0;
	}
</style>
