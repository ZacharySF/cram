<script lang="ts">
	import { tick } from 'svelte';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import Square from '@lucide/svelte/icons/square';
	import Wrench from '@lucide/svelte/icons/wrench';
	import CircleAlert from '@lucide/svelte/icons/circle-alert';
	import GitBranch from '@lucide/svelte/icons/git-branch';
	import CornerUpLeft from '@lucide/svelte/icons/corner-up-left';
	import SquarePlus from '@lucide/svelte/icons/square-plus';
	import MessageSquarePlus from '@lucide/svelte/icons/message-square-plus';
	import Quote from '@lucide/svelte/icons/quote';
	import Loader from '#lib/dx/Loader.svelte';
	import Sheet from '#lib/dx/Sheet.svelte';
	import { dissolve } from '#lib/dx/dither.ts';
	import Markdown from '#lib/components/Markdown.svelte';
	import CardEditor from '#lib/components/CardEditor.svelte';
	import WidgetCard from './WidgetCard.svelte';
	import EffortChip from './EffortChip.svelte';
	import LessonCard from './LessonCard.svelte';
	import LessonPlan from './LessonPlan.svelte';
	import Button from '#lib/dx/Button.svelte';
	import { chooseNext, lessonDone, nextStep } from '#lib/actions.ts';
	import { api } from '#lib/api/client.ts';
	import { live, message, type CourseStore } from '#lib/api/events.svelte.ts';
	import type { Chat, ChatMessage, StuckRung } from '#lib/api/bindings.ts';
	import { time } from '#lib/format.ts';
	import { ROLE_LABEL } from '#lib/model.ts';
	import { ui } from '#lib/ui.svelte.ts';

	/**
	 * One chat in a dock tab, as a centred reading column with the input pinned at the foot: agent text unboxed, the
	 * learner's in a bubble of the chat colour, tool activity as single muted lines, inline questions as cards, lesson
	 * steps as cards under the lesson plan pinned on top, streaming text with a loader, Stop. Selecting text in a
	 * message offers "New chat from this" (a branch at that message holding the passage, opened in a new tab with the
	 * cursor in its box; nothing runs until the learner asks), "Quote" (into this chat's input) and "Make a card".
	 */
	let { store, chat }: { store: CourseStore; chat: Chat } = $props();

	const res = $derived(store.messagesOf(chat.id));
	const messages = $derived(res.value ?? []);
	const streaming = $derived(
		Object.entries(store.streaming)
			.filter(([id, s]) => s.chatId === chat.id && !messages.some((m) => m.id === id))
			.map(([id, s]) => ({ id, text: s.text }))
	);
	const working = $derived(chat.status === 'working');
	const parent = $derived(chat.parentId ? store.chats.find((c) => c.id === chat.parentId) : undefined);
	const branches = $derived(store.chats.filter((c) => c.parentId === chat.id));
	const units = $derived(chat.unitIds.map((id) => store.graph.value?.units.find((u) => u.id === id)).filter((u) => u !== undefined));
	const agentOff = $derived(live.agent.value?.available === false);
	// the lesson plan is pinned over the log, not shown in it
	const log = $derived(messages.filter((m) => !m.outline));
	const outline = $derived(messages.findLast((m) => m.outline)?.outline ?? null);
	const openWidget = $derived(messages.some((m) => m.widget && !m.widget.reply));
	// a waiting lesson step still takes words: only an open question holds the composer
	const locked = $derived(agentOff || (chat.status === 'asking' && openWidget));
	const lessonWaits = $derived(chat.status === 'asking' && !openWidget);
	// the step the tutor listens to: the newest, unanswered, with no question open after it
	const liveLesson = $derived.by(() => {
		if (working || openWidget) return null;
		const last = messages.findLast((m) => m.lesson)?.lesson;
		return last && !last.response ? last.id : null;
	});
	// the lesson is over (plan done, or the unit mastered): the Tutor offers what to learn next
	const finished = $derived(chat.role === 'tutor' && !working && chat.status !== 'asking' && lessonDone(store, chat));
	// the stuck ladder climbs across the tutor's retries of a problem: hint, next step, solution, then afresh
	const rungs = $derived.by(() => {
		const out = new Map<string, StuckRung>();
		let prev: StuckRung | null = null;
		for (const m of messages) {
			if (!m.widget) continue;
			out.set(m.widget.id, prev === 'hint' ? 'step' : prev === 'step' ? 'solution' : 'hint');
			prev = m.widget.reply?.stuck ?? null;
		}
		return out;
	});

	let text = $state('');
	let sending = $state(false);
	let sendError = $state<string | null>(null);
	let scroller = $state<HTMLElement>();
	let composer = $state<HTMLTextAreaElement>();
	let pinned = $state(true);

	// keep to the bottom while new words arrive, unless the learner scrolled up to read
	$effect(() => {
		void messages.length;
		void streaming.map((s) => s.text.length).join();
		const el = scroller;
		if (el && pinned) requestAnimationFrame(() => requestAnimationFrame(() => (el.scrollTop = el.scrollHeight)));
	});
	// "New chat from this", `/` and anything opened with `focus`: the cursor goes in this chat's box
	$effect(() => {
		if (ui.dock.focusTab !== chat.id || !composer) return;
		composer.focus();
		ui.dock.focusTab = null;
	});

	async function send(e?: SubmitEvent) {
		e?.preventDefault();
		const t = text.trim();
		if (!t || sending) return;
		sending = true;
		sendError = null;
		try {
			await api.send(chat.id, { text: t });
			text = '';
			pinned = true;
		} catch (err) {
			sendError = message(err);
		} finally {
			sending = false;
		}
	}

	async function stop() {
		try {
			await api.stop(chat.id);
		} catch (err) {
			ui.say(`Couldn’t stop it: ${message(err)}`);
		}
	}

	// ── selection → new chat / quote / card ──
	type Sel = { text: string; messageId: string; x: number; y: number };
	let sel = $state<Sel | null>(null);
	let splitting = $state(false);
	let carding = $state<string | null>(null);

	function readSelection() {
		const s = getSelection();
		if (!s || s.isCollapsed || !scroller) {
			sel = null;
			return;
		}
		const t = s.toString().trim();
		const a = s.anchorNode?.parentElement?.closest<HTMLElement>('[data-mid]');
		const b = s.focusNode?.parentElement?.closest<HTMLElement>('[data-mid]');
		if (!t || !a || a !== b || !scroller.contains(a)) {
			sel = null;
			return;
		}
		const r = s.getRangeAt(0).getBoundingClientRect();
		sel = { text: t.slice(0, 600), messageId: a.dataset.mid ?? '', x: Math.min(innerWidth - 340, Math.max(8, r.left + r.width / 2 - 165)), y: Math.max(8, r.top - 50) };
	}

	/** A new chat (a branch of this one at that message) holding the selection, in a new tab; the learner asks first. */
	async function newChatFrom(s: Sel) {
		if (splitting) return;
		splitting = true;
		sel = null;
		getSelection()?.removeAllRanges();
		try {
			const c = await api.branch(chat.id, { messageId: s.messageId, excerpt: s.text, message: '' });
			store.upsertChat(c);
			ui.dock.open({ courseId: store.id, chatId: c.id, focus: true });
		} catch (err) {
			ui.say(`Couldn’t start a new chat from that: ${message(err)}`);
		} finally {
			splitting = false;
		}
	}

	/** The selection as a Markdown quote at the end of this chat's input, ready for the question about it. */
	async function quote(s: Sel) {
		sel = null;
		getSelection()?.removeAllRanges();
		const q = s.text
			.split('\n')
			.map((l) => `> ${l}`)
			.join('\n');
		text = `${text.trim() ? `${text.trimEnd()}\n\n` : ''}${q}\n\n`;
		await tick();
		composer?.focus();
		composer?.setSelectionRange(text.length, text.length);
	}

	const branchesAt = (m: ChatMessage) => branches.filter((b) => b.branchMessageId === m.id);

	/** "Why does that work?" under a lesson step: a side thread on that step in a new tab; the lesson keeps waiting. */
	async function whyBranch(m: ChatMessage) {
		const l = m.lesson;
		if (!l) return;
		const excerpt = `${l.title}: ${l.explanation}`.slice(0, 600);
		const c = await api.branch(chat.id, { messageId: m.id, excerpt, message: 'Why does that work?' });
		store.upsertChat(c);
		ui.dock.open({ courseId: store.id, chatId: c.id });
	}
</script>

<svelte:document onselectionchange={() => sel && !getSelection()?.toString() && (sel = null)} />

<section class="chat" aria-label={`${ROLE_LABEL[chat.role]} chat: ${chat.title}`}>
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
	<div
		class="log"
		bind:this={scroller}
		onscroll={() => scroller && (pinned = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 40)}
		onpointerup={() => setTimeout(readSelection, 0)}
		onkeyup={(e) => e.shiftKey && readSelection()}
		role="log"
		aria-live="polite"
		aria-relevant="additions"
		tabindex="-1"
	>
		<header class="head">
			<p class="meta">
				<span class="dx-chip">{ROLE_LABEL[chat.role]}</span>
				{#each units as u (u.id)}<a class="dx-label unit" href={`/c/${store.id}?unit=${u.id}`}>{u.title}</a>{/each}
			</p>
			{#if chat.excerpt}
				<blockquote>
					<Markdown text={chat.excerpt} />
					{#if parent}<button type="button" class="src dx-link" onclick={() => ui.dock.show(store.id, parent.id)}><CornerUpLeft size={12} aria-hidden="true" /> from {parent.title}</button>{/if}
				</blockquote>
			{:else if parent}
				<button type="button" class="src dx-link" onclick={() => ui.dock.show(store.id, parent.id)}><CornerUpLeft size={12} aria-hidden="true" /> from {parent.title}</button>
			{/if}
		</header>
		{#if outline}<div class="pinned"><LessonPlan {outline} /></div>{/if}

		{#if res.error && !res.value}
			<div class="dx-error" role="alert"><span>Couldn’t load this chat: {res.error}</span><button type="button" class="dx-link" onclick={() => res.load()}>Try again</button></div>
		{:else if !res.value}
			<div class="wait"><Loader kind="breathe" size={16} label="Loading the chat" /></div>
		{/if}
		{#each log as m (m.id)}
			<article class="msg {m.author}" data-mid={m.id} in:dissolve={{ duration: 200 }}>
				{#if m.author === 'system'}
					<p class="tool" class:bad={m.tool ? !m.tool.ok : false}>
						{#if !m.tool || m.tool.ok}<Wrench size={12} aria-hidden="true" />{:else}<CircleAlert size={12} aria-hidden="true" />{/if}
						<span>{#if m.tool}{m.tool.summary}{/if}{#if m.text}{m.tool ? ' · ' : ''}<Markdown text={m.text} inline />{/if}</span>
						<time class="dx-label" datetime={new Date(m.at).toISOString()}>{time(m.at)}</time>
					</p>
				{:else if m.author === 'learner'}
					<div class="you"><Markdown text={m.text} /></div>
				{:else if m.text}
					<div class="agent"><Markdown text={m.text} /></div>
				{/if}
				{#if m.lesson}<LessonCard lesson={m.lesson} live={m.lesson.id === liveLesson} total={outline?.steps.length ?? 0} onwhy={() => whyBranch(m)} />{/if}
				{#if m.widget}<WidgetCard widget={m.widget} rung={rungs.get(m.widget.id)} />{/if}
				{#each branchesAt(m) as b (b.id)}
					<button type="button" class="branch-chip dx-chip" onclick={() => ui.dock.show(store.id, b.id)}><GitBranch size={12} aria-hidden="true" /> {b.title}</button>
				{/each}
			</article>
		{/each}
		{#each streaming as s (s.id)}
			<article class="msg agent" data-mid={s.id}>
				<div class="agent"><Markdown text={s.text} /></div>
			</article>
		{/each}
		{#if working}
			<p class="working"><Loader kind="spiral" size={14} label="The agent is working" /> <span class="dx-label">Working</span></p>
		{:else if chat.status === 'asking'}
			<p class="working dx-label">{lessonWaits ? 'Waiting for you above: pick how to go on, or write to the tutor' : 'Waiting for your answer above'}</p>
		{:else if chat.status === 'error'}
			<div class="dx-error" role="alert"><span>The agent stopped: {chat.error || 'no reason given'}. Send a message to pick up where it left off.</span></div>
		{/if}
		{#if finished}
			{@const next = nextStep(store, chat.id)}
			<section class="whats-next dx-pane" aria-label="Lesson finished" in:dissolve={{ duration: 200 }}>
				<p class="dx-label">Lesson finished</p>
				<div class="next-row">
					{#if next && !next.chooser}<Button variant="primary" onclick={next.run}>{next.label}</Button>{/if}
					<button type="button" class="dx-link" onclick={() => void chooseNext(store.id)}>{next && !next.chooser ? 'Something else' : 'Choose what’s next'}</button>
				</div>
			</section>
		{/if}
	</div>

	<form class="compose" onsubmit={send}>
		{#if sendError}<div class="dx-error" role="alert"><span>Didn’t send: {sendError}</span><button type="submit" class="dx-link">Try again</button></div>{/if}
		<div class="field">
			<textarea
				bind:this={composer}
				bind:value={text}
				rows="1"
				placeholder={agentOff
					? 'The agents are off'
					: locked
						? 'Answer the question above first'
						: lessonWaits
							? 'Or tell the tutor what’s unclear'
							: working
								? 'Add a follow-up (sent when it’s done)'
								: chat.excerpt && !messages.length
									? 'What do you want to know about this passage?'
									: `Ask the ${ROLE_LABEL[chat.role].toLowerCase()}…`}
				aria-label="Message"
				disabled={locked}
				onkeydown={(e) => {
					if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
						e.preventDefault();
						void send();
					}
				}}
			></textarea>
			{#if working}
				<button type="button" class="dx-icon" aria-label="Stop the agent" title="Stop" onclick={stop}><Square /></button>
			{/if}
			<button type="submit" class="send" aria-label="Send" title="Send (Enter)" disabled={!text.trim() || sending || locked}><ArrowUp /></button>
		</div>
		<div class="under">
			{#if !agentOff}<EffortChip {chat} {store} />{/if}
			<p class="dx-hint keys"><kbd>enter</kbd> send · <kbd>shift enter</kbd> new line · select text to branch</p>
		</div>
	</form>
</section>

{#if sel}
	{@const s = sel}
	<div class="selbar dx-pane dx-raised" style:left={`${s.x}px`} style:top={`${s.y}px`} role="toolbar" aria-label="Selection" transition:dissolve={{ duration: 120 }}>
		<button type="button" class="new" onpointerdown={(e) => e.preventDefault()} onclick={() => newChatFrom(s)} disabled={splitting}><MessageSquarePlus size={14} aria-hidden="true" /> New chat from this</button>
		<button type="button" onpointerdown={(e) => e.preventDefault()} onclick={() => quote(s)} disabled={locked}><Quote size={14} aria-hidden="true" /> Quote</button>
		<button
			type="button"
			onpointerdown={(e) => e.preventDefault()}
			onclick={() => {
				carding = s.text;
				sel = null;
			}}><SquarePlus size={14} aria-hidden="true" /> Make a card</button
		>
	</div>
{/if}

{#if carding !== null}
	<Sheet title="Make a card" about="From the selected text. Edit it into a question you’d want to be asked." onclose={() => (carding = null)} width={760}>
		<CardEditor {store} unitId={chat.unitIds[0]} back={carding} onsaved={() => (carding = null)} oncancel={() => (carding = null)} />
	</Sheet>
{/if}

<style>
	.chat {
		--col: 760px;
		--top: 28px;
		/* the reading column, centred: side padding grows with the pane */
		--side: max(16px, calc((100% - var(--col)) / 2));
		display: grid;
		grid-template-rows: minmax(0, 1fr) auto;
		grid-template-columns: minmax(0, 1fr);
		min-block-size: 0;
		block-size: 100%;
	}
	.log {
		overflow: auto;
		padding: var(--top) var(--side) 12px;
		display: flex;
		flex-direction: column;
		gap: 20px;
		outline: none;
		font-size: 16px;
		line-height: 1.6;
	}
	.head {
		display: grid;
		gap: 12px;
	}
	.meta {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px 12px;
		margin: 0;
	}
	.unit {
		color: var(--dx-ink-3);
	}
	.src {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		justify-self: start;
		font-size: 12.5px;
		font-style: normal;
	}
	blockquote {
		margin: 0;
		padding: 10px 16px;
		border-inline-start: 3px solid var(--dx-chat);
		background: var(--dx-sunk);
		font-style: italic;
		color: var(--dx-ink-2);
		display: grid;
		gap: 4px;
	}
	blockquote :global(p) {
		margin: 0;
		display: -webkit-box;
		-webkit-line-clamp: 4;
		line-clamp: 4;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.pinned {
		position: sticky;
		/* flush with the top of the scrolled area, over its padding */
		inset-block-start: calc(-1 * var(--top));
		z-index: 1;
		background: var(--dx-pane-solid);
		border: 1px solid var(--dx-line);
		border-radius: var(--dx-r);
	}
	.wait {
		display: grid;
		place-items: center;
		padding: 24px;
	}
	.msg {
		display: grid;
		/* wide math scrolls inside its block instead of widening the column */
		grid-template-columns: minmax(0, 1fr);
		gap: 8px;
	}
	/* your side of the chat: a bubble in the chat colour (Profile → Look; the accent unless chosen), its corner by you
	   squared; mixed in oklab so the panes' own hue never bends it */
	.you {
		justify-self: end;
		max-inline-size: 78%;
		padding: 9px 14px;
		border-radius: 12px 12px 3px 12px;
		background: color-mix(in oklab, var(--dx-chat) 18%, var(--dx-pane-2));
		border: 1px solid color-mix(in oklab, var(--dx-chat) 45%, transparent);
		color: var(--dx-ink);
	}
	.you :global(p:first-child) {
		margin-block-start: 0;
	}
	.you :global(p:last-child) {
		margin-block-end: 0;
	}
	.agent {
		color: var(--dx-ink);
	}
	.tool {
		display: flex;
		align-items: center;
		gap: 8px;
		margin: 0;
		font-size: 12.5px;
		line-height: 1.4;
		color: var(--dx-ink-3);
	}
	.tool span {
		flex: 1;
		min-inline-size: 0;
	}
	.tool.bad {
		color: var(--dx-a2);
	}
	.branch-chip {
		justify-self: start;
		color: var(--dx-chat-ink);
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
	.working {
		display: flex;
		align-items: center;
		gap: 8px;
		margin: 0;
	}
	.compose {
		display: grid;
		gap: 6px;
		padding: 10px var(--side) 16px;
	}
	.field {
		display: flex;
		align-items: flex-end;
		gap: 4px;
		padding: 5px 5px 5px 12px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: var(--dx-sunk);
	}
	.field:focus-within {
		border-color: var(--dx-chat);
	}
	.field:has(textarea:disabled) {
		opacity: 0.45;
		border-style: dashed;
	}
	.field textarea {
		flex: 1;
		min-block-size: 36px;
		max-block-size: 220px;
		field-sizing: content;
		resize: none;
		padding: 7px 0;
		background: none;
		border: 0;
		outline: none;
		font: inherit;
		font-size: 15px;
		color: var(--dx-ink);
	}
	.field textarea::placeholder {
		color: var(--dx-ink-3);
	}
	.send {
		display: grid;
		place-items: center;
		flex: none;
		inline-size: 36px;
		block-size: 36px;
		padding: 0;
		border: 0;
		border-radius: 999px;
		background: var(--dx-ink);
		color: var(--dx-ground);
		cursor: pointer;
	}
	.send :global(svg) {
		inline-size: 17px;
		block-size: 17px;
	}
	.send:disabled {
		background: var(--dx-line-2);
		color: var(--dx-ink-3);
		cursor: default;
	}
	.under {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px 12px;
	}
	.keys {
		margin: 0;
		font-family: var(--dx-mono);
		font-size: 11px;
	}
	/* the selection bar: a square toolbar; New chat from this is the inverted one */
	.selbar {
		position: fixed;
		z-index: 70;
		display: flex;
		padding: 3px;
		gap: 2px;
		border-radius: var(--dx-r);
	}
	.selbar button {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		min-block-size: 32px;
		padding: 0 11px;
		background: none;
		border: 0;
		border-radius: 2px;
		font-family: var(--dx-mono);
		font-size: 12px;
		color: var(--dx-ink);
		white-space: nowrap;
		cursor: pointer;
	}
	.selbar button:hover:not(:disabled) {
		background: var(--dx-dot-hover) left bottom / var(--dx-dot-hover-size) repeat-x;
	}
	.selbar button.new {
		background: var(--dx-ink);
		color: var(--dx-ground);
		font-weight: 600;
	}
	.selbar button.new:hover:not(:disabled) {
		background: var(--dx-dot-on) left bottom / var(--dx-dot-on-size) repeat-x, var(--dx-ink);
	}
	.selbar button:disabled {
		opacity: 0.5;
		cursor: default;
	}
	@media (pointer: coarse) {
		.keys {
			display: none;
		}
		.selbar button {
			min-block-size: 44px;
		}
	}
	@media (max-width: 760px) {
		.log {
			--top: 16px;
			font-size: 15.5px;
		}
		.compose {
			padding-block-end: 10px;
		}
		.you {
			max-inline-size: 88%;
		}
		.keys {
			display: none;
		}
	}
</style>
