<script lang="ts">
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import Square from '@lucide/svelte/icons/square';
	import { goto } from '$app/navigation';
	import Button from '#lib/dx/Button.svelte';
	import Logo from '#lib/dx/Logo.svelte';
	import DotField from '#lib/dx/DotField.svelte';
	import { dissolve } from '#lib/dx/dither.ts';
	import { api } from '#lib/api/client.ts';
	import { message, type CourseStore } from '#lib/api/events.svelte.ts';
	import { ui } from '#lib/ui.svelte.ts';
	import { buildState, watchBuild } from './building.svelte.ts';

	/**
	 * While omp builds: full screen and quiet. The dithered field with a living band of dots across the middle, one
	 * status line from the builder's own progress (its tool lines and the growing map), a time estimate, and "We'll
	 * let you know" with the way home; the build goes on either way. It runs on its own, but the learner can tell the
	 * builder something mid-build (it reads it next) or stop it, and go on again after a stop. When it ends, the way
	 * into the map.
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

	let note = $state('');
	let sending = $state(false);
	/** The last thing told to the builder, shown back once it's sent. */
	let told = $state<string | null>(null);
	let failed = $state<string | null>(null);
	/** Stop was pressed once: the button asks to be pressed again. */
	let sure = $state(false);
	let stopped = $state(false);
	/** Stopped by the learner and not going again: a stop, not a finished map. */
	const halted = $derived(stopped && chat?.status !== 'working');
	$effect(() => {
		if (!sure) return;
		const t = setTimeout(() => (sure = false), 4000);
		return () => clearTimeout(t);
	});

	async function say(text: string): Promise<boolean> {
		if (!chat || sending) return false;
		sending = true;
		failed = null;
		try {
			await api.send(chat.id, { text });
			return true;
		} catch (err) {
			failed = message(err);
			return false;
		} finally {
			sending = false;
		}
	}

	async function tell(e: SubmitEvent) {
		e.preventDefault();
		const text = note.trim();
		if (!text) return;
		if (await say(text)) {
			told = text;
			note = '';
		}
	}

	async function stop() {
		if (!chat) return;
		if (!sure) {
			sure = true;
			return;
		}
		sure = false;
		failed = null;
		try {
			await api.stop(chat.id);
			stopped = true;
		} catch (err) {
			failed = message(err);
		}
	}

	async function goOn() {
		if (!chat || !(await say('Go on building the map from where you stopped.'))) return;
		stopped = false;
		// "We'll let you know" again for this run
		watchBuild(store.id, chat.id, course?.title ?? 'Your course');
	}

	function key(e: KeyboardEvent) {
		if (e.key === 'Escape' && st.phase !== 'ready' && !(e.target instanceof HTMLInputElement)) void goto('/');
	}
</script>

<svelte:window onkeydown={key} />

<div class="quiet">
	<header class="top"><a href="/" class="mark" aria-label="CRAM, all courses"><Logo size={28} /></a></header>

	<div class="drift" aria-hidden="true"><DotField energy={st.phase === 'ready' || halted ? 0.08 : 0.35} pitch={4} /></div>

	<main class="centre">
		{#if course}<span class="dx-label">{course.title}{course.subject ? ` · ${course.subject}` : ''}</span>{/if}
		{#if halted}
			<p class="status" aria-live="polite">You stopped the build{st.units ? `: ${st.units} units${st.cards ? `, ${st.cards} cards` : ''} so far` : ''}.</p>
			<div class="acts">
				<Button variant="primary" size="lg" onclick={goOn} busy={sending}>Go on building</Button>
				<Button variant="quiet" size="lg" onclick={() => goto(`/c/${store.id}`)}>Open the map</Button>
			</div>
		{:else}
			<p class="status" aria-live="polite">{st.line}</p>
		{/if}
		{#if !halted && (st.phase === 'working' || st.phase === 'starting')}
			{#if st.left !== null}
				<p class="eta"><span class="unit">About</span><span class="dx-figure">{st.left}</span><span class="unit">{st.left === 1 ? 'minute' : 'minutes'} left</span></p>
			{:else}
				<p class="eta"><span class="unit">Almost there</span></p>
			{/if}
			{#if st.units}<p class="dx-faint grown">{st.units} units{st.cards ? `, ${st.cards} cards` : ''} on the map so far</p>{/if}

			{#if chat}
				<form class="tell" onsubmit={tell}>
					<input class="dx-input" bind:value={note} placeholder="Tell the builder anything" aria-label="Tell the builder anything" autocomplete="off" enterkeyhint="send" maxlength="2000" />
					<button type="submit" class="send" aria-label="Send to the builder" disabled={!note.trim() || sending}><ArrowUp /></button>
				</form>
				{#if told}<p class="dx-faint told" transition:dissolve={{ duration: 160 }}>Sent. omp reads it next: “{told}”</p>{/if}
			{/if}

			<p class="note dx-soft">We’ll let you know when it’s ready. You can leave.</p>
			<div class="acts">
				<Button size="lg" onclick={() => goto('/')}>Back to my courses</Button>
				{#if chat}
					<Button variant="quiet" size="lg" onclick={stop}>
						{#snippet icon()}<Square />{/snippet}
						{sure ? 'Stop now?' : 'Stop'}
					</Button>
				{/if}
			</div>
		{:else if !halted && st.phase === 'ready'}
			<div class="acts">
				<Button variant="primary" size="lg" onclick={() => goto(`/c/${store.id}`)}>Open the map</Button>
				<Button variant="quiet" size="lg" onclick={() => goto('/')}>Back to my courses</Button>
			</div>
		{:else if chat && !halted}
			{@const c = chat}
			<div class="acts">
				<Button variant="primary" size="lg" onclick={() => ui.dock.open({ courseId: store.id, chatId: c.id })}>{st.phase === 'asking' ? 'Answer it' : 'Open the chat'}</Button>
				<Button variant="quiet" size="lg" onclick={() => goto(`/c/${store.id}`)}>Open the map</Button>
			</div>
		{/if}
		{#if failed}<p class="dx-error" role="alert">{failed}</p>{/if}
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
		mask-image: radial-gradient(ellipse 400px 230px at 50% 50%, transparent 58%, #000 100%);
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
	.tell {
		display: flex;
		align-items: center;
		gap: 6px;
		inline-size: min(440px, 100%);
		margin-block-start: 10px;
		padding: 4px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: var(--dx-pane-solid);
		transition: border-color 140ms var(--dx-ease);
	}
	.tell:focus-within {
		border-color: var(--dx-accent);
	}
	.tell .dx-input {
		flex: 1;
		border: 0;
		background: none;
		font-size: 15px;
	}
	/* the box around it shows the focus */
	.tell .dx-input:focus-visible {
		outline: none;
	}
	.send {
		display: grid;
		place-items: center;
		inline-size: 32px;
		block-size: 32px;
		flex: none;
		padding: 0;
		border: 0;
		border-radius: var(--dx-r);
		background: var(--dx-ink);
		color: var(--dx-ground);
		cursor: pointer;
	}
	.send:disabled {
		background: var(--dx-line-2);
		color: var(--dx-ink-3);
		cursor: default;
	}
	.send :global(svg) {
		inline-size: 16px;
		block-size: 16px;
	}
	.told {
		max-inline-size: 44ch;
		margin: 0;
		font-size: 13px;
		overflow-wrap: anywhere;
	}
	.note {
		margin: 4px 0 10px;
		font-size: 15px;
	}
	.acts {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 10px;
		margin-block-start: 4px;
	}
	.dx-error {
		justify-content: center;
		margin: 0;
	}
	@media (max-width: 760px) {
		.top {
			inset-block-start: 10px;
			inset-inline-start: 16px;
		}
		.status {
			font-size: 19px;
		}
		.drift {
			block-size: 560px;
			mask-image: radial-gradient(ellipse 220px 220px at 50% 50%, transparent 58%, #000 100%);
		}
		.send {
			inline-size: 40px;
			block-size: 40px;
		}
	}
</style>
