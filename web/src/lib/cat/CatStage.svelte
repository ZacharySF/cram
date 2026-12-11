<script lang="ts">
	import { untrack } from 'svelte';
	import { asset } from '$app/paths';
	import X from '@lucide/svelte/icons/x';
	import History from '@lucide/svelte/icons/history';
	import FastForward from '@lucide/svelte/icons/fast-forward';
	import Button from '#lib/dx/Button.svelte';
	import Segmented from '#lib/dx/Segmented.svelte';
	import Loader from '#lib/dx/Loader.svelte';
	import { dissolve, reducedMotion } from '#lib/dx/dither.ts';
	import Markdown from '#lib/components/Markdown.svelte';
	import WidgetCard from '#lib/components/dock/WidgetCard.svelte';
	import LessonCard from '#lib/components/dock/LessonCard.svelte';
	import Composer from '#lib/components/dock/Composer.svelte';
	import MessagePictures from '#lib/components/dock/MessagePictures.svelte';
	import { ChatSession } from '#lib/components/dock/chat-session.svelte.ts';
	import { chooseNext, nextStep } from '#lib/actions.ts';
	import type { CourseStore } from '#lib/api/events.svelte.ts';
	import type { Chat, ChatMessage } from '#lib/api/bindings.ts';
	import { ui } from '#lib/ui.svelte.ts';
	import CatBoard from './CatBoard.svelte';
	import { MODES, Teacher } from './teacher.svelte.ts';

	/**
	 * The Cat tutor's stage: a tutor chat shown over the whole course as a cat in glasses at a whiteboard. The board
	 * holds the tutor's latest words, written as the cat says them (it hops as it talks): in meows, in a real voice
	 * (Piper on the server, else the browser's) or silently, as the switch in the bar says. The lesson step or question
	 * it asks, what's next and the message box sit on the desk beside it. It is the same chat as in the dock, so
	 * answering here is answering there. Esc or the close button goes back to the dock on this chat; Earlier shows the
	 * whole conversation.
	 */
	let { store, chat }: { store: CourseStore; chat: Chat } = $props();

	const session = new ChatSession(
		() => store,
		() => chat
	);
	const teacher = new Teacher();
	const still = reducedMotion();

	/** what a message puts on the board: its words, else its lesson step or its question */
	const boardText = (m: ChatMessage) => m.text.trim() || (m.lesson ? `### ${m.lesson.title}\n\n${m.lesson.explanation}` : '') || (m.widget?.prompt ?? '');
	const items = $derived(
		session.log
			.filter((m) => m.author === 'agent' && boardText(m))
			.slice(-3)
			.map((m) => ({ id: m.id, text: boardText(m) }))
	);
	const thinking = $derived(session.working || session.streaming.length > 0);
	/** on the desk: an open question first, else the newest lesson step or question */
	const desk = $derived(session.log.findLast((m) => m.widget && !m.widget.reply) ?? session.log.findLast((m) => m.author === 'agent' && (m.lesson || m.widget)));
	const transcript = $derived(session.log.filter((m) => m.author !== 'system' && (m.text.trim() || m.lesson || m.widget || m.images?.length)));

	let root = $state<HTMLElement>();
	let earlier = $state(false);
	let flip = $state(false);
	let hopping = $state(false);

	/** The board laid out the newest message: say it, unless it was said already. */
	function onwords(id: string, total: number) {
		const text = items.at(-1)?.text ?? '';
		if (teacher.saidAlready(id)) {
			teacher.stop();
			teacher.total = total;
			teacher.shown = total;
		} else teacher.say(id, text, total);
	}

	// a hop on every word the cat says (a highlight instead when motion is reduced)
	$effect(() => {
		if (!teacher.hops || still) return;
		untrack(() => {
			flip = !flip;
			hopping = true;
		});
	});

	$effect(() => {
		root?.focus();
		return () => teacher.stop();
	});

	function close() {
		teacher.stop();
		ui.dock.focusTab = chat.id;
		ui.dock.stage = null;
	}

	function key(e: KeyboardEvent) {
		if (e.key !== 'Escape' || e.defaultPrevented || ui.palette) return;
		e.preventDefault();
		if (earlier) earlier = false;
		else close();
	}
</script>

<svelte:window onkeydown={key} />

<div
	class="stage"
	class:still
	bind:this={root}
	role="dialog"
	aria-modal="true"
	aria-label={`Cat tutor: ${chat.title}`}
	tabindex="-1"
	ondragover={(e) => session.dragOver(e)}
	ondragleave={(e) => session.dragLeave(e)}
	ondrop={(e) => session.drop(e)}
	transition:dissolve={{ duration: 200 }}
>
	<header class="bar">
		<span class="dx-label who">Cat tutor</span>
		<span class="title">{chat.title}</span>
		<span class="grow"></span>
		{#if teacher.mode === 'voice' && teacher.voice}<span class="voice" title="Whose voice the cat speaks with">Voice: {teacher.voice}</span>{/if}
		<span class="switch"><Segmented options={MODES} value={teacher.mode} label="How the cat talks" onchange={(m) => teacher.setMode(m)} /></span>
		<button type="button" class="dx-icon" aria-pressed={earlier} aria-label="Earlier: the whole conversation" title="Earlier" onclick={() => (earlier = !earlier)}><History /></button>
		<button type="button" class="dx-icon" aria-label="Back to the dock" title="Back to the dock (Esc)" onclick={close}><X /></button>
	</header>

	<div class="main">
		<div class="room-col">
			<div class="scene">
				<img class="room" src={asset('cat/room.png')} alt="" draggable="false" />
				<img class="board" src={asset('cat/board.png')} alt="" draggable="false" />
				<div class="writing">
					<CatBoard {items} shown={teacher.shown} {thinking} {onwords} />
				</div>
				<img
					class="cat"
					class:talking={teacher.talking}
					class:hop-a={hopping && flip}
					class:hop-b={hopping && !flip}
					onanimationend={() => (hopping = false)}
					data-hops={teacher.hops}
					src={asset('cat/cat.png')}
					alt="An orange cat in glasses, lying on an open book"
					draggable="false"
				/>
			</div>
			{#if teacher.talking}
				<div class="under-board">
					<button type="button" class="dx-chip" onclick={() => teacher.skip()}><FastForward size={12} aria-hidden="true" /> Skip ahead</button>
				</div>
			{/if}
		</div>

		<section class="desk" aria-label="Your turn">
			<div class="desk-body">
				{#if earlier}
					<div class="transcript" role="log" aria-label="Earlier in this chat">
						<p class="dx-label">Earlier</p>
						{#each transcript as m (m.id)}
							<article class="msg {m.author}">
								{#if m.images?.length}<MessagePictures chatId={chat.id} images={m.images} />{/if}
								{#if m.text.trim()}<div class={m.author === 'learner' ? 'you' : 'agent'}><Markdown text={m.text} /></div>{/if}
								{#if m.lesson}<LessonCard lesson={m.lesson} live={m.lesson.id === session.liveLesson} total={session.outline?.steps.length ?? 0} onwhy={() => session.whyBranch(m)} />{/if}
								{#if m.widget}<WidgetCard widget={m.widget} rung={session.rungs.get(m.widget.id)} />{/if}
							</article>
						{/each}
					</div>
				{:else}
					{#if session.res.error && !session.res.value}
						<div class="dx-error" role="alert"><span>Couldn’t load this chat: {session.res.error}</span><button type="button" class="dx-link" onclick={() => session.res.load()}>Try again</button></div>
					{:else if !session.res.value}
						<div class="wait"><Loader kind="breathe" size={16} label="Loading the chat" /></div>
					{/if}
					{#if desk}
						{#key desk.id}
							<div class="card" in:dissolve={{ duration: 200 }}>
								{#if desk.lesson}<LessonCard lesson={desk.lesson} live={desk.lesson.id === session.liveLesson} total={session.outline?.steps.length ?? 0} onwhy={() => session.whyBranch(desk)} />{/if}
								{#if desk.widget}<WidgetCard widget={desk.widget} rung={session.rungs.get(desk.widget.id)} />{/if}
							</div>
						{/key}
					{/if}
					{#if session.working}
						<p class="status"><Loader kind="spiral" size={14} label="The cat is thinking" /> <span class="dx-label">Thinking</span></p>
					{:else if chat.status === 'asking'}
						<p class="status dx-label">{session.lessonWaits ? 'Your turn: pick how to go on, or write to the cat' : 'Your turn: answer the question'}</p>
					{:else if chat.status === 'error'}
						<div class="dx-error" role="alert"><span>The tutor stopped: {chat.error || 'no reason given'}. Send a message to pick up where it left off.</span></div>
					{/if}
					{#if session.finished}
						{@const next = nextStep(store, chat.id)}
						<section class="whats-next dx-pane" aria-label="Lesson finished">
							<p class="dx-label">Lesson finished</p>
							<div class="next-row">
								{#if next && !next.chooser}<Button variant="primary" onclick={next.run}>{next.label}</Button>{/if}
								<button type="button" class="dx-link" onclick={() => void chooseNext(store.id)}>{next && !next.chooser ? 'Something else' : 'Choose what’s next'}</button>
							</div>
						</section>
					{/if}
				{/if}
			</div>
			<Composer {session} branching={false} />
		</section>
	</div>
</div>

<style>
	.stage {
		position: fixed;
		inset: 0;
		z-index: 80;
		display: grid;
		grid-template-rows: auto minmax(0, 1fr);
		grid-template-columns: minmax(0, 1fr);
		background: var(--dx-ground);
		outline: none;
	}
	.bar {
		display: flex;
		align-items: center;
		gap: 6px;
		min-block-size: 44px;
		padding: 4px 8px 4px 16px;
		border-block-end: 1px solid var(--dx-line);
		background: var(--dx-pane-solid);
	}
	.who {
		color: var(--dx-accent-ink);
	}
	.title {
		min-inline-size: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 13.5px;
		color: var(--dx-ink-2);
	}
	.voice {
		flex: none;
		font-family: var(--dx-mono);
		font-size: 11px;
		color: var(--dx-ink-3);
		white-space: nowrap;
	}
	.switch {
		display: flex;
		flex: none;
	}
	.grow {
		flex: 1;
	}
	.main {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(340px, 420px);
		min-block-size: 0;
	}
	.room-col {
		display: grid;
		align-content: center;
		justify-items: center;
		gap: 10px;
		padding: 20px;
		min-block-size: 0;
		overflow: hidden;
	}
	/* Michael's scene, 550 × 290: the room behind, the board left, the cat over the board's lower right; scaled up soft */
	.scene {
		position: relative;
		container-type: inline-size;
		inline-size: min(100%, calc((100dvh - 150px) * 550 / 290));
		aspect-ratio: 550 / 290;
		overflow: hidden;
		border: 1px solid var(--dx-line-2);
		background: #f1efeb;
	}
	.scene img {
		position: absolute;
		max-inline-size: none;
		image-rendering: auto;
		user-select: none;
		pointer-events: none;
	}
	.room {
		left: calc(-55 / 550 * 100%);
		top: calc(-2 / 290 * 100%);
		width: calc(605 / 550 * 100%);
		height: calc(320 / 290 * 100%);
	}
	.board {
		left: calc(11 / 550 * 100%);
		top: calc(6 / 290 * 100%);
		width: calc(421 / 550 * 100%);
		height: calc(260 / 290 * 100%);
	}
	/* the board's whole white (measured from board.png: x 22 to 414, y 14 to 250 in the scene), inset a little; the
	   cat may sit over the lower right of the writing, which is fine */
	.writing {
		position: absolute;
		left: calc(30 / 550 * 100%);
		top: calc(20 / 290 * 100%);
		width: calc(378 / 550 * 100%);
		height: calc(222 / 290 * 100%);
		font-size: clamp(10px, 2.6cqi, 30px);
	}
	.cat {
		left: calc(259 / 550 * 100%);
		top: calc(102 / 290 * 100%);
		width: calc(263 / 550 * 100%);
		height: calc(188 / 290 * 100%);
		transform-origin: 60% 100%;
	}
	.cat.hop-a {
		animation: hop-a 300ms cubic-bezier(0.3, 0.7, 0.4, 1);
	}
	.cat.hop-b {
		animation: hop-b 300ms cubic-bezier(0.3, 0.7, 0.4, 1);
	}
	@keyframes hop-a {
		0% {
			transform: none;
		}
		35% {
			transform: translateY(-7%) scale(0.97, 1.04);
		}
		65% {
			transform: translateY(0) scale(1.05, 0.93);
		}
		85% {
			transform: scale(0.99, 1.01);
		}
		100% {
			transform: none;
		}
	}
	@keyframes hop-b {
		0% {
			transform: none;
		}
		35% {
			transform: translateY(-7%) scale(0.97, 1.04);
		}
		65% {
			transform: translateY(0) scale(1.05, 0.93);
		}
		85% {
			transform: scale(0.99, 1.01);
		}
		100% {
			transform: none;
		}
	}
	/* reduced motion: no hops; a soft glow while the cat talks */
	.still .cat.talking {
		filter: drop-shadow(0 0 0.6cqi oklch(0.9 0.12 90));
	}
	.under-board {
		display: flex;
		justify-content: center;
	}
	.desk {
		display: grid;
		grid-template-rows: minmax(0, 1fr) auto;
		min-block-size: 0;
		border-inline-start: 1px solid var(--dx-line);
		background: var(--dx-pane-solid);
		--side: 16px;
	}
	.desk-body {
		display: flex;
		flex-direction: column;
		gap: 14px;
		padding: 16px;
		overflow: auto;
		font-size: 15px;
		line-height: 1.55;
	}
	.wait {
		display: grid;
		place-items: center;
		padding: 24px;
	}
	.card {
		display: grid;
		gap: 10px;
	}
	.status {
		display: flex;
		align-items: center;
		gap: 8px;
		margin: 0;
	}
	.whats-next {
		display: grid;
		gap: 10px;
		padding: 14px;
	}
	.whats-next > .dx-label {
		margin: 0;
	}
	.next-row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 14px;
	}
	.transcript {
		display: grid;
		gap: 14px;
	}
	.transcript > .dx-label {
		margin: 0;
	}
	.msg {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 8px;
	}
	.you {
		justify-self: end;
		max-inline-size: 88%;
		padding: 8px 12px;
		border-radius: 12px 12px 3px 12px;
		background: color-mix(in oklab, var(--dx-chat) 18%, var(--dx-pane-2));
		border: 1px solid color-mix(in oklab, var(--dx-chat) 45%, transparent);
	}
	.you :global(p) {
		margin: 0;
	}
	@media (max-width: 980px) {
		.main {
			grid-template-columns: minmax(0, 1fr);
			grid-template-rows: auto minmax(0, 1fr);
		}
		.room-col {
			padding: 10px 10px 4px;
		}
		.scene {
			inline-size: min(100%, calc(46dvh * 550 / 290));
		}
		.desk {
			border-inline-start: 0;
			border-block-start: 1px solid var(--dx-line);
		}
	}
	@media (max-width: 760px) {
		.bar {
			padding-inline-start: 12px;
		}
		/* the switch needs the room; the dialog's name still says Cat tutor */
		.who {
			display: none;
		}
		.room-col {
			padding: 0;
		}
		.scene {
			inline-size: 100%;
			border-inline: 0;
		}
		.under-board {
			display: none;
		}
		.desk-body {
			padding: 12px;
		}
	}
</style>
