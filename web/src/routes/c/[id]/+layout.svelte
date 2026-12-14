<script lang="ts">
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import Loader from '#lib/dx/Loader.svelte';
	import { live } from '#lib/api/events.svelte.ts';
	import { lastSeen } from '#lib/last.svelte.ts';
	import { isOpenCram } from '#lib/crunch.ts';
	import { isOpen } from '#lib/priming.ts';
	import { ui } from '#lib/ui.svelte.ts';
	import { viewTab } from '#lib/dock.svelte.ts';
	import { theme } from '#lib/dx/theme.svelte.ts';
	import { lookOf } from '#lib/dx/palettes.ts';
	import CatStage from '#lib/cat/CatStage.svelte';

	/**
	 * Every course screen: the course's live store is loaded here once; screens read it. Where the learner is (a chat
	 * in the Tutor, a quiz, finding what you know, a cram session) is recorded for the play button's Continue; a
	 * review records itself, with its count. While the Cat tutor easter egg is on, a tutor chat opened from anywhere in
	 * the course shows on the cat's stage over it. A course with a look of its own wears it (accent, sweep, field and
	 * every canvas) until you leave.
	 */
	let { children }: { children: Snippet } = $props();

	const store = $derived(live.course(page.params.id ?? ''));
	$effect(() => {
		store.graph.ensure();
		store.plan.ensure();
		// an open "Find what you know" session resumes after a reload
		store.priming.ensure();
		// so does an open cram session
		store.cram.ensure();
	});
	$effect(() => {
		const id = store.id;
		const rest = page.url.pathname.slice(`/c/${id}`.length);
		const quiz = /^\/quiz\/([^/]+)/.exec(rest)?.[1];
		if (quiz) lastSeen.mark(id, { kind: 'quiz', quizId: quiz });
		// the Cram section counts only with a session open in it
		else if (rest === '/cram' && isOpenCram(store.cram.value)) lastSeen.mark(id, { kind: 'cram' });
		// on the course's other screens, what shows in the open dock: Find what you know (while open) or a chat
		else if (!/^\/(review|sheet|building)/.test(rest) && ui.dock.isOpen(id)) {
			if (ui.dock.at(id).active === viewTab('priming')) {
				if (isOpen(store.priming.value)) lastSeen.mark(id, { kind: 'prime' });
			} else {
				const chat = ui.dock.activeChat(id);
				if (chat) lastSeen.mark(id, { kind: 'chat', chatId: chat });
			}
		}
	});
	const title = $derived(store.graph.value?.course.title);
	const staged = $derived(theme.cat && ui.dock.stage?.courseId === store.id ? store.chats.find((c) => c.id === ui.dock.stage?.chatId) : undefined);
	// leaving the course closes its stage: coming back later opens on the course, not on the cat
	$effect(() => {
		const id = store.id;
		return () => {
			if (ui.dock.stage?.courseId === id) ui.dock.stage = null;
		};
	});
	// the course's look stands in for the app's while you're in it; leaving puts the app's back
	$effect(() => {
		theme.course = lookOf(store.graph.value?.course.settings);
		return () => {
			theme.course = null;
		};
	});
</script>

<svelte:head><title>{title ? `${title} · CRAM` : 'CRAM'}</title></svelte:head>

{#if store.graph.value}
	{@render children()}
	{#if staged?.role === 'tutor'}
		{#key staged.id}<CatStage {store} chat={staged} />{/key}
	{/if}
{:else if store.graph.error}
	<main class="gone">
		<h1 class="dx-title">Couldn’t open this course</h1>
		<p class="dx-soft">{store.graph.error}</p>
		<p><button type="button" class="dx-link" onclick={() => store.graph.load()}>Try again</button> · <a href="/">All courses</a></p>
	</main>
{:else}
	<main class="gone"><Loader kind="breathe" size={20} label="Opening the course" /></main>
{/if}

<style>
	.gone {
		display: grid;
		place-content: center;
		justify-items: center;
		gap: 12px;
		min-block-size: 100dvh;
		padding: 24px;
		text-align: center;
	}
</style>
