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

	/**
	 * Every course screen: the course's live store is loaded here once; screens read it. Where the learner is (a chat
	 * in the Tutor, a quiz, finding what you know, a cram session) is recorded for the play button's Continue; a
	 * review records itself, with its count.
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
</script>

<svelte:head><title>{title ? `${title} · CRAM` : 'CRAM'}</title></svelte:head>

{#if store.graph.value}
	{@render children()}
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
