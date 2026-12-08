<script lang="ts">
	import Send from '@lucide/svelte/icons/send-horizontal';
	import Square from '@lucide/svelte/icons/square';
	import Wrench from '@lucide/svelte/icons/wrench';
	import CircleAlert from '@lucide/svelte/icons/circle-alert';
	import GitBranch from '@lucide/svelte/icons/git-branch';
	import CornerUpLeft from '@lucide/svelte/icons/corner-up-left';
	import SquarePlus from '@lucide/svelte/icons/square-plus';
	import Button from '#lib/dx/Button.svelte';
	import Loader from '#lib/dx/Loader.svelte';
	import Sheet from '#lib/dx/Sheet.svelte';
	import { dissolve } from '#lib/dx/dither.ts';
	import Markdown from '#lib/components/Markdown.svelte';
	import CardEditor from '#lib/components/CardEditor.svelte';
	import WidgetCard from './WidgetCard.svelte';
	import LessonCard from './LessonCard.svelte';
	import LessonPlan from './LessonPlan.svelte';
	import { api } from '#lib/api/client.ts';
	import { live, message, type CourseStore } from '#lib/api/events.svelte.ts';
	import type { Chat, ChatMessage, StuckRung } from '#lib/api/bindings.ts';
	import { time } from '#lib/format.ts';
	import { ROLE_LABEL } from '#lib/model.ts';
	import { ui } from '#lib/ui.svelte.ts';

	/**
	 * One chat: agent text unboxed, the learner's in a quiet pane, tool activity as single muted lines, inline
	 * questions as cards, lesson steps as cards with their controls under the lesson plan pinned on top, streaming
	 * text with a loader, Stop. Selecting text in any message offers "Branch from here" (a side thread forked at that
	 * message) and "Make a card".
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
	$effect(() => {
		if (ui.focusComposer) composer?.focus();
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

	// ── selection → branch / card ──
	let sel = $state<{ text: string; messageId: string; x: number; y: number } | null>(null);
	let branching = $state<{ text: string; messageId: string } | null>(null);
	let question = $state('');
	let branchBusy = $state(false);
	let branchError = $state<string | null>(null);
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
		sel = { text: t.slice(0, 600), messageId: a.dataset.mid ?? '', x: Math.min(innerWidth - 230, Math.max(8, r.left + r.width / 2 - 110)), y: Math.max(8, r.top - 46) };
	}

	async function branch(e: SubmitEvent) {
		e.preventDefault();
		if (!branching || branchBusy) return;
		branchBusy = true;
		branchError = null;
		try {
			const c = await api.branch(chat.id, { messageId: branching.messageId, excerpt: branching.text, message: question.trim() });
			store.upsertChat(c);
			ui.openChat(store.id, c.id);
			branching = null;
			question = '';
		} catch (err) {
			branchError = message(err);
		} finally {
			branchBusy = false;
		}
	}

	const branchesAt = (m: ChatMessage) => branches.filter((b) => b.branchMessageId === m.id);

	/** "Why does that work?" under a lesson step: a side thread on that step; the lesson keeps waiting. */
	async function whyBranch(m: ChatMessage) {
		const l = m.lesson;
		if (!l) return;
		const excerpt = `${l.title}: ${l.explanation}`.slice(0, 600);
		const c = await api.branch(chat.id, { messageId: m.id, excerpt, message: 'Why does that work?' });
		store.upsertChat(c);
		ui.openChat(store.id, c.id);
	}
</script>

<svelte:document onselectionchange={() => sel && !getSelection()?.toString() && (sel = null)} />

<section class="chat" aria-label={`${ROLE_LABEL[chat.role]} chat: ${chat.title}`}>
	<header class="head">
		<div class="meta">
			<span class="dx-chip">{ROLE_LABEL[chat.role]}</span>
			<h3 class="title">{chat.title}</h3>
		</div>
		{#if units.length}
			<p class="units dx-label">
				{#each units as u, i (u.id)}{#if i}, {/if}<a href={`/c/${store.id}?unit=${u.id}`}>{u.title}</a>{/each}
			</p>
		{/if}
		{#if parent}
			<div class="from">
				<button type="button" class="dx-link" onclick={() => ui.openChat(store.id, parent.id)}><CornerUpLeft size={12} aria-hidden="true" /> from {parent.title}</button>
				{#if chat.excerpt}<blockquote><Markdown text={chat.excerpt} inline /></blockquote>{/if}
			</div>
		{/if}
	</header>
	<div class="pinned">{#if outline}<LessonPlan {outline} />{/if}</div>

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
					<div class="you dx-pane"><Markdown text={m.text} /></div>
				{:else if m.text}
					<div class="agent"><Markdown text={m.text} /></div>
				{/if}
				{#if m.lesson}<LessonCard lesson={m.lesson} live={m.lesson.id === liveLesson} total={outline?.steps.length ?? 0} onwhy={() => whyBranch(m)} />{/if}
				{#if m.widget}<WidgetCard widget={m.widget} rung={rungs.get(m.widget.id)} />{/if}
				{#each branchesAt(m) as b (b.id)}
					<button type="button" class="branch-chip dx-chip" onclick={() => ui.openChat(store.id, b.id)}><GitBranch size={12} aria-hidden="true" /> {b.title}</button>
				{/each}
			</article>
		{/each}
		{#each streaming as s (s.id)}
			<article class="msg agent" data-mid={s.id}>
				<div class="agent"><Markdown text={s.text} /></div>
			</article>
		{/each}
		{#if working}
			<p class="working"><Loader kind="spiral" size={14} label="The agent is working" /> <span class="dx-label">working</span></p>
		{:else if chat.status === 'asking'}
			<p class="working dx-label">{lessonWaits ? 'Waiting for you above: pick how to go on, or write to the tutor' : 'Waiting for your answer above'}</p>
		{:else if chat.status === 'error'}
			<div class="dx-error" role="alert"><span>The agent stopped: {chat.error || 'no reason given'}. Send a message to pick up where it left off.</span></div>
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
								: `Message the ${ROLE_LABEL[chat.role].toLowerCase()}`}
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
			<button type="submit" class="dx-icon send" aria-label="Send" title="Send (Enter)" disabled={!text.trim() || sending || locked}><Send /></button>
		</div>
		<p class="dx-label keys"><kbd>enter</kbd> send · <kbd>shift enter</kbd> new line · select text to branch</p>
	</form>
</section>

{#if sel}
	<div class="selbar dx-pane dx-raised" style:left={`${sel.x}px`} style:top={`${sel.y}px`} role="toolbar" aria-label="Selection" transition:dissolve={{ duration: 120 }}>
		<button
			type="button"
			onpointerdown={(e) => e.preventDefault()}
			onclick={() => {
				if (!sel) return;
				branching = { text: sel.text, messageId: sel.messageId };
				sel = null;
			}}><GitBranch size={13} aria-hidden="true" /> Branch from here</button
		>
		<button
			type="button"
			onpointerdown={(e) => e.preventDefault()}
			onclick={() => {
				if (!sel) return;
				carding = sel.text;
				sel = null;
			}}><SquarePlus size={13} aria-hidden="true" /> Make a card</button
		>
	</div>
{/if}

{#if branching}
	<Sheet title="Branch from here" about="A side thread that starts from this point. The main chat stays as it is." onclose={() => (branching = null)} width={520}>
		<form class="branchform" onsubmit={branch}>
			<blockquote><Markdown text={branching.text} /></blockquote>
			<label class="dx-field">
				<span class="dx-label">Your question <span class="dx-faint">(optional)</span></span>
				<!-- svelte-ignore a11y_autofocus -->
				<textarea class="dx-textarea" bind:value={question} rows="2" placeholder="Why does this hold?" autofocus></textarea>
			</label>
			{#if branchError}<div class="dx-error" role="alert"><span>{branchError}</span><button type="submit" class="dx-link">Try again</button></div>{/if}
			<footer>
				<Button variant="quiet" onclick={() => (branching = null)}>Cancel</Button>
				<Button variant="secondary" type="submit" busy={branchBusy}>Open the branch</Button>
			</footer>
		</form>
	</Sheet>
{/if}

{#if carding !== null}
	<Sheet title="Make a card" about="From the selected text. Edit it into a question you’d want to be asked." onclose={() => (carding = null)} width={760}>
		<CardEditor {store} unitId={chat.unitIds[0]} back={carding} onsaved={() => (carding = null)} oncancel={() => (carding = null)} />
	</Sheet>
{/if}

<style>
	.chat {
		display: grid;
		/* header, the pinned lesson plan (empty without one), the log, the composer */
		grid-template-rows: auto auto minmax(0, 1fr) auto;
		grid-template-columns: minmax(0, 1fr);
		min-block-size: 0;
		block-size: 100%;
	}
	.head {
		display: grid;
		gap: 6px;
		padding: 10px 14px;
		border-block-end: 1px solid var(--dx-line);
	}
	.meta {
		display: flex;
		align-items: center;
		gap: 10px;
		min-inline-size: 0;
	}
	.title {
		font-size: 14px;
		font-weight: 600;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.from {
		display: grid;
		gap: 4px;
	}
	.from button {
		display: inline-flex;
		align-items: center;
		gap: 4px;
	}
	blockquote {
		margin: 0;
		padding-inline-start: 10px;
		border-inline-start: 1px solid var(--dx-line-3);
		font-size: 12.5px;
		font-style: italic;
		color: var(--dx-ink-3);
		display: -webkit-box;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.log {
		overflow: auto;
		padding: 14px 14px 8px;
		display: flex;
		flex-direction: column;
		gap: 12px;
		outline: none;
		font-size: 14.5px;
		line-height: 1.55;
	}
	.wait {
		display: grid;
		place-items: center;
		padding: 24px;
	}
	.msg {
		display: grid;
		/* wide math scrolls inside its block instead of widening the dock */
		grid-template-columns: minmax(0, 1fr);
		gap: 6px;
	}
	.you {
		padding: 8px 12px;
		background: var(--dx-sunk);
		color: var(--dx-ink-2);
		margin-inline-start: 12%;
	}
	.agent {
		color: var(--dx-ink);
	}
	.tool {
		display: flex;
		align-items: center;
		gap: 8px;
		font-family: var(--dx-mono);
		font-size: 11.5px;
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
		color: var(--dx-accent-ink);
	}
	.working {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.compose {
		display: grid;
		gap: 6px;
		padding: 10px;
		border-block-start: 1px solid var(--dx-line);
	}
	.field {
		display: flex;
		align-items: flex-end;
		gap: 4px;
		padding: 4px 4px 4px 12px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-sunk);
	}
	.field:focus-within {
		border-color: var(--dx-accent);
	}
	.field:has(textarea:disabled) {
		opacity: 0.45;
		border-style: dashed;
	}
	.field textarea {
		flex: 1;
		min-block-size: 32px;
		max-block-size: 180px;
		field-sizing: content;
		resize: none;
		padding: 6px 0;
		background: none;
		border: 0;
		outline: none;
		font: inherit;
		color: var(--dx-ink);
	}
	.field textarea::placeholder {
		color: var(--dx-ink-3);
	}
	.send:not(:disabled) {
		color: var(--dx-accent-ink);
	}
	.keys {
		padding-inline: 2px;
	}
	.selbar {
		position: fixed;
		z-index: 70;
		display: flex;
		padding: 3px;
		gap: 2px;
	}
	.selbar button {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-block-size: var(--dx-tap);
		padding: 0 10px;
		background: none;
		border: 0;
		font-family: var(--dx-mono);
		font-size: 12px;
		color: var(--dx-ink);
		cursor: pointer;
	}
	.selbar button:hover {
		background: var(--dx-line);
	}
	.branchform {
		display: grid;
		gap: 14px;
	}
	.branchform footer {
		display: flex;
		justify-content: flex-end;
		gap: 8px;
	}
	@media (pointer: coarse) {
		.keys {
			display: none;
		}
	}
</style>
