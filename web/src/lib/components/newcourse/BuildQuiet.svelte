<script lang="ts">
	import { goto } from '$app/navigation';
	import Button from '#lib/dx/Button.svelte';
	import Logo from '#lib/dx/Logo.svelte';
	import DotField from '#lib/dx/DotField.svelte';
	import type { CourseStore } from '#lib/api/events.svelte.ts';
	import { ui } from '#lib/ui.svelte.ts';
	import { buildState } from './building.svelte.ts';

	/**
	 * q12 B, while omp builds: full screen and quiet. The dithered field with a living band of dots across the
	 * middle, one status line from the builder's own progress (its tool lines and the growing map), a time estimate,
	 * and "We'll let you know" with the way home; the build goes on either way. When it ends, the way into the map.
	 */
	let { store }: { store: CourseStore } = $props();

	let now = $state(Date.now());
	$effect(() => {
		const t = setInterval(() => (now = Date.now()), 5000);
		return () => clearInterval(t);
	});

	const course = $derived(store.graph.value?.course);
	const chat = $derived(store.chats.filter((c) => c.role === 'builder').sort((a, b) => a.createdAt - b.createdAt).at(-1));
	const messages = $derived(chat ? store.messagesOf(chat.id) : null);
	$effect(() => messages?.ensure());
	const st = $derived(buildState(chat, store.graph.value, messages?.value ?? [], now));

	function key(e: KeyboardEvent) {
		if (e.key === 'Escape' && st.phase !== 'ready') void goto('/');
	}
</script>

<svelte:window onkeydown={key} />

<div class="quiet">
	<header class="top"><a href="/" class="mark" aria-label="CRAM, all courses"><Logo size={28} /></a></header>

	<div class="drift" aria-hidden="true"><DotField energy={st.phase === 'ready' ? 0.08 : 0.35} pitch={4} /></div>

	<main class="centre">
		{#if course}<span class="dx-label">{course.title}{course.subject ? ` · ${course.subject}` : ''}</span>{/if}
		<p class="status" aria-live="polite">{st.line}</p>
		{#if st.phase === 'working' || st.phase === 'starting'}
			{#if st.left !== null}
				<p class="eta"><span class="unit">About</span><span class="dx-figure">{st.left}</span><span class="unit">{st.left === 1 ? 'minute' : 'minutes'} left</span></p>
			{:else}
				<p class="eta"><span class="unit">Almost there</span></p>
			{/if}
			{#if st.units}<p class="dx-faint grown">{st.units} units{st.cards ? `, ${st.cards} cards` : ''} on the map so far</p>{/if}
			<p class="note dx-soft">We’ll let you know when it’s ready. You can leave.</p>
			<Button size="lg" onclick={() => goto('/')}>Back to my courses</Button>
		{:else if st.phase === 'ready'}
			<div class="acts">
				<Button variant="primary" size="lg" onclick={() => goto(`/c/${store.id}`)}>Open the map</Button>
				<Button variant="quiet" size="lg" onclick={() => goto('/')}>Back to my courses</Button>
			</div>
		{:else if chat}
			{@const c = chat}
			<div class="acts">
				<Button variant="primary" size="lg" onclick={() => ui.dock.open({ courseId: store.id, chatId: c.id })}>{st.phase === 'asking' ? 'Answer it' : 'Open the chat'}</Button>
				<Button variant="quiet" size="lg" onclick={() => goto(`/c/${store.id}`)}>Open the map</Button>
			</div>
		{/if}
	</main>
</div>

<style>
	.quiet {
		position: fixed;
		z-index: 40;
		inset: 0;
		overflow: hidden;
	}
	.top {
		position: absolute;
		z-index: 2;
		inset-block-start: 18px;
		inset-inline-start: 28px;
		display: flex;
		align-items: center;
		min-block-size: 44px;
	}
	.mark {
		display: inline-flex;
		color: var(--dx-ink);
		text-decoration: none;
	}
	/* the living band across the whole screen, cleared in a soft oval where the words sit */
	.drift {
		position: absolute;
		inset-inline: 0;
		inset-block-start: 50%;
		block-size: 640px;
		transform: translateY(-50%);
		opacity: 0.8;
		pointer-events: none;
		mask-image: radial-gradient(ellipse 380px 190px at 50% 50%, transparent 55%, #000 100%);
	}
	.centre {
		position: relative;
		z-index: 1;
		display: grid;
		place-content: center;
		justify-items: center;
		gap: 14px;
		block-size: 100%;
		padding: 24px;
		text-align: center;
	}
	.status {
		max-inline-size: 30ch;
		margin: 0;
		font: 500 22px / 1.3 var(--dx-sans);
		letter-spacing: -0.01em;
		text-wrap: balance;
	}
	.eta {
		display: flex;
		align-items: baseline;
		gap: 10px;
		margin: 6px 0 0;
	}
	.unit {
		color: var(--dx-ink-2);
		font-size: 16px;
	}
	.grown {
		margin: 0;
		font-size: 13.5px;
	}
	.note {
		margin: 0 0 18px;
		font-size: 15px;
	}
	.acts {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 10px;
		margin-block-start: 12px;
	}
	@media (max-width: 760px) {
		.top {
			inset-block-start: 10px;
			inset-inline-start: 16px;
		}
		.mark {
			font-size: 26px;
		}
		.status {
			font-size: 19px;
		}
		.drift {
			block-size: 520px;
			mask-image: radial-gradient(ellipse 200px 170px at 50% 50%, transparent 55%, #000 100%);
		}
	}
</style>
