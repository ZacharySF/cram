<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import Button from '#lib/dx/Button.svelte';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import Loader from '#lib/dx/Loader.svelte';
	import { dissolve } from '#lib/dx/dither.ts';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import Markdown from '#lib/components/Markdown.svelte';
	import CardAsk from '#lib/components/CardAsk.svelte';
	import { asCode, codeTyping, isCode } from '#lib/codetype.ts';
	import SureRail, { nudge, sureLevel } from '#lib/components/study/SureRail.svelte';
	import FlipCard from '#lib/components/study/FlipCard.svelte';
	import { api } from '#lib/api/client.ts';
	import { live, message } from '#lib/api/events.svelte.ts';
	import type { CheckResult, Rating, ReviewItem, ReviewQueue } from '#lib/api/bindings.ts';
	import { RATING_LABEL, clozeAnswers, clozeHide, clozeShow, sameAnswer } from '#lib/model.ts';
	import { until } from '#lib/format.ts';
	import { chooseNext, learnWithTutor, nextUnit } from '#lib/actions.ts';
	import { lastSeen } from '#lib/last.svelte.ts';
	import { ui } from '#lib/ui.svelte.ts';
	import RoomBar from '#lib/components/together/RoomBar.svelte';
	import RoomChat from '#lib/components/together/RoomChat.svelte';
	import StudyTogether from '#lib/components/together/StudyTogether.svelte';
	import { comfort } from '#lib/comfort/comfort.svelte.ts';
	import { bursts } from '#lib/comfort/bursts.svelte.ts';

	/**
	 * Review in focus: the card fills the page, a full-width row of keys runs under it, no chrome but a thin dithered
	 * progress line. Say how sure on the 1–10 rail when asked (1–9, 0 for 10, or ← →), type the answer when the card
	 * wants it, Space turns the card over to the answer, then grade: Again (1) / Good (2), with Hard (Shift 1) and Easy
	 * (Shift 2) one key away; focus goes to the grades.
	 * Lapsed cards come back before the end. The end is in words. Comfort settings: Short bursts break between cards;
	 * Focus mode leaves the card alone (no study-together bar or chat), Esc the way out.
	 */
	const id = $derived(page.params.id ?? '');
	const store = $derived(live.course(id));
	const g = $derived(store.graph.value!);
	const units = $derived(page.url.searchParams.get('units')?.split(',').filter(Boolean) ?? []);
	// from a cram session's recall block: sized to the block, and back to the session runner after
	const fromCram = $derived(page.url.searchParams.get('back') === 'cram');
	const budget = $derived(Number(page.url.searchParams.get('minutes')) || null);
	const leave = $derived(fromCram ? `/c/${id}/cram` : `/c/${id}`);
	const course = $derived(g.course);
	const agentOff = $derived(live.agent.value?.available === false);
	// with nothing due: how many cards there are at all in scope, and the unit to learn instead
	const scopeCards = $derived(g.states.filter((s) => !units.length || units.includes(s.unitId)).reduce((n, s) => n + s.cardsTotal, 0));
	const learnNext = $derived.by(() => {
		const uid = nextUnit(store);
		const u = uid ? g.units.find((x) => x.id === uid) : undefined;
		return u ? { id: u.id, title: u.title } : null;
	});

	let queue = $state<ReviewQueue | null>(null);
	let items = $state<ReviewItem[]>([]);
	let at = $state(0);
	let loadError = $state<string | null>(null);
	let loading = $state(false);
	let extra = $state(false);

	let sure = $state<number | null>(null);
	let response = $state('');
	let checking = $state(false);
	let check = $state<CheckResult | null>(null);
	let checkError = $state<string | null>(null);
	let revealed = $state(false);
	let grading = $state(false);
	let gradeError = $state<string | null>(null);
	let shownAt = Date.now();
	let seen = $state(0);
	let comeBack = $state(0);
	let confidentErrors = $state<ReviewItem[]>([]);
	let answer = $state<HTMLTextAreaElement>();
	// "Change this card" open over the revealed card
	let changing = $state(false);

	async function load(more: boolean) {
		loading = true;
		loadError = null;
		try {
			const q = await api.reviewQueue({ courseId: id, unitIds: units, minutes: budget, extra: more || page.url.searchParams.get('extra') === '1' });
			queue = q;
			items = q.items;
			at = 0;
			extra = more;
			reset();
		} catch (e) {
			loadError = message(e);
		} finally {
			loading = false;
		}
	}
	$effect(() => {
		void id;
		void load(false);
	});

	const item = $derived(items[at] as ReviewItem | undefined);
	const card = $derived(item?.card);
	/** A card with a code block in its question takes its answer like an editor, and shows it back as code. */
	const code = $derived(!!card && isCode(card.front));
	const typed = $derived(!!card && (course.settings.typedAnswers || card.kind === 'explain' || card.kind === 'problem'));
	const askSure = $derived(course.settings.askConfidence);
	const needSure = $derived(askSure && sure === null);
	const done = $derived(queue !== null && at >= items.length);
	const focused = $derived(comfort.focusing(`review:${id}`));
	// Short bursts: reviewing counts as study
	$effect(() => {
		if (comfort.shortBursts && queue !== null && !done) return bursts.study();
	});
	// what the play button's Continue comes back to: this review and how many cards are left in it
	$effect(() => {
		if (queue) lastSeen.mark(id, { kind: 'review', query: page.url.search, left: Math.max(0, items.length - at) });
	});

	function reset() {
		sure = null;
		response = '';
		check = null;
		checkError = null;
		revealed = false;
		gradeError = null;
		shownAt = Date.now();
	}

	function reveal() {
		if (needSure || !card) return;
		revealed = true;
	}

	async function runCheck() {
		if (!card || !response.trim() || needSure) return;
		checkError = null;
		if (card.kind === 'explain' || card.kind === 'problem') {
			checking = true;
			try {
				check = await api.check({ cardId: card.id, response: response.trim() });
			} catch (e) {
				checkError = message(e);
			} finally {
				checking = false;
			}
		} else {
			const want = card.kind === 'cloze' ? clozeAnswers(card.front) : [card.back];
			const ok = want.some((w) => sameAnswer(w, response)) || (card.kind === 'cloze' && sameAnswer(want.join(' '), response));
			check = ok
				? { verdict: 'correct', feedback: 'Matches the answer.', suggested: 'good' }
				: { verdict: 'incorrect', feedback: 'Doesn’t match word for word. Compare below; if you meant the same thing, grade it Good.', suggested: 'again' };
		}
		revealed = true;
	}

	async function grade(rating: Rating) {
		if (!item || !card || !revealed || grading) return;
		grading = true;
		gradeError = null;
		try {
			const confidence = sure === null ? null : sureLevel(sure);
			const r = await api.grade({ cardId: card.id, rating, confidence, response: response.trim(), elapsedMs: Math.min(4_000_000_000, Date.now() - shownAt) });
			seen++;
			if (confidence === 'sure' && rating === 'again') confidentErrors.push(item);
			if (r.requeue) {
				comeBack++;
				items.push({ ...item, card: r.card, reason: 'relearn' });
			}
			if (r.becameLeech) ui.say(comfort.calm ? 'That one comes back often. The tutor can rewrite it from the unit’s card list.' : 'That one keeps slipping. The tutor can rewrite it from the unit’s card list.');
			at++;
			reset();
			bursts.stop();
		} catch (e) {
			gradeError = message(e);
		} finally {
			grading = false;
		}
	}

	function key(e: KeyboardEvent) {
		// already handled where it was typed (the palette's Enter, Esc and Ctrl digits)
		if (e.defaultPrevented || changing) return;
		const t = e.target as HTMLElement;
		const typing = /^(TEXTAREA|INPUT)$/.test(t.tagName);
		if (e.key === 'Escape') {
			if (typing) (t as HTMLElement).blur();
			else void goto(leave);
			return;
		}
		if (typing) {
			if (e.key === 'Enter' && !e.shiftKey && typed && !revealed) {
				e.preventDefault();
				void runCheck();
			}
			return;
		}
		if (!card || done || e.ctrlKey || e.metaKey || e.altKey) return;
		if (!revealed) {
			if (askSure && /^[0-9]$/.test(e.key)) {
				e.preventDefault();
				sure = e.key === '0' ? 10 : Number(e.key);
				return;
			}
			if (askSure && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
				e.preventDefault();
				sure = nudge(sure, e.key === 'ArrowRight' ? 1 : -1);
				return;
			}
			if (e.key === ' ' || (e.key === 'Enter' && !typed)) {
				e.preventDefault();
				if (typed && response.trim()) void runCheck();
				else if (typed) answer?.focus();
				else reveal();
			}
			return;
		}
		const code = e.code;
		if (code === 'Digit1' || code === 'Numpad1') {
			e.preventDefault();
			void grade(e.shiftKey ? 'hard' : 'again');
		} else if (code === 'Digit2' || code === 'Numpad2') {
			e.preventDefault();
			void grade(e.shiftKey ? 'easy' : 'good');
		} else if ((e.key === ' ' || e.key === 'Enter') && check) {
			e.preventDefault();
			void grade(check.suggested);
		}
	}

	const REASON: Record<ReviewItem['reason'], string> = {
		due: 'at the forgetting point',
		relearn: 'once more, to make it stick',
		new: 'new',
		beforeExam: 'pulled forward for the exam',
		extra: 'extra practice'
	};
	const KEYS: { rating: Rating; key: string; minor: boolean }[] = [
		{ rating: 'again', key: '1', minor: false },
		{ rating: 'good', key: '2', minor: false },
		{ rating: 'hard', key: 'shift 1', minor: true },
		{ rating: 'easy', key: 'shift 2', minor: true }
	];
	const progress = $derived(items.length ? Math.min(1, at / items.length) : 0);

	let asking = $state(false);
	async function askTutor() {
		asking = true;
		try {
			const lines = confidentErrors.map((i) => `- ${i.card.front.replace(/\n/g, ' ')} (answer: ${i.card.back.replace(/\n/g, ' ') || clozeAnswers(i.card.front).join(', ')})`);
			const chat = await api.createChat({
				courseId: id,
				role: 'guide',
				unitIds: [...new Set(confidentErrors.map((i) => i.card.unitId))],
				message: `I was sure about these and got them wrong. Help me see why:\n\n${lines.join('\n')}`
			});
			store.upsertChat(chat);
			// the dock lives in the course shell, not on this focus screen
			await goto(`/c/${id}?chat=${chat.id}`);
		} catch (e) {
			ui.say(`Couldn’t start the chat: ${message(e)}`);
		} finally {
			asking = false;
		}
	}
</script>

<svelte:window onkeydown={key} />
<svelte:head><title>Review · {course.title}</title></svelte:head>

<div class="focus review">
	<div class="progress" role="progressbar" aria-label="Session progress" aria-valuemin={0} aria-valuemax={items.length} aria-valuenow={at}>
		<div class="bar" style:inline-size={`${progress * 100}%`}><DitherFill ramp="right" from={0.3} to={1} cell={2} colors={ink.sweep} /></div>
	</div>
	<header class="top">
		<a class="dx-icon" href={leave} aria-label="Leave the review" title="Leave (Esc)"><X /></a>
		{#if focused}
			<span class="dx-label">Esc leaves</span>
		{:else}
			<span class="dx-label">{course.title} · review{units.length ? ` · ${units.length === 1 ? (g.units.find((u) => u.id === units[0])?.title ?? 'one unit') : `${units.length} units`}` : ''}</span>
			<StudyTogether courseId={id} />
		{/if}
	</header>
	{#if !focused}<RoomBar mode="Review" course={course.title} done={at} total={items.length} />{/if}

	<main class="stage">
		{#if loadError}
			<div class="note dx-error" role="alert"><span>Couldn’t build the session: {loadError}</span><button type="button" class="dx-link" onclick={() => load(extra)}>Try again</button></div>
		{:else if !queue || loading}
			<div class="note"><Loader kind="breathe" size={22} label="Choosing what to review" /></div>
		{:else if done}
			<section class="end" in:dissolve={{ duration: 260 }}>
				{#if seen === 0}
					<h1 class="dx-title">{scopeCards === 0 ? 'No cards to review yet' : 'Nothing to review right now'}</h1>
					<p class="dx-soft">
						{scopeCards === 0
							? 'Cards come from learning: the tutor writes them as you go through a unit, and they come back here when they’re ready to review.'
							: `Reviewing now would be early: CRAM asks again right before you’d forget${course.examAt ? ', and before the exam' : ''}.`}
						{#if !fromCram && learnNext}The best use of this time is learning the next unit.{/if}
					</p>
				{:else}
					<h1 class="dx-title">{queue.moreDue > 0 ? 'That’s a good session' : extra ? 'Extra practice done' : 'That’s everything for now'}</h1>
					<p class="dx-soft">
						You went through {seen === 1 ? 'one card' : `${seen} cards`}{comeBack ? `, and the ones that slipped came back until they stuck` : ''}.
						{queue.moreDue > 0 ? 'A few more are ready; they’ll keep until your next session.' : 'Each one comes back right before you’d forget it.'}
					</p>
				{/if}
				{#if confidentErrors.length}
					<div class="errors dx-pane">
						<h2 class="dx-label">You were sure about these</h2>
						<p class="dx-hint">Confident mistakes are the easiest to fix once you see why. They come back within a day.</p>
						<ul>
							{#each confidentErrors as e (e.card.id)}<li><Markdown text={e.card.kind === 'cloze' ? clozeShow(e.card.front) : e.card.front} /></li>{/each}
						</ul>
						<Button variant="secondary" busy={asking} disabled={live.agent.value?.available === false} onclick={askTutor}>Ask the tutor about these</Button>
					</div>
				{/if}
				<div class="row">
					{#if seen === 0 && !fromCram && learnNext}
						<Button
							variant="primary"
							disabled={agentOff}
							onclick={async () => {
								await goto(`/c/${id}`);
								void learnWithTutor(store, learnNext.id);
							}}
							title={agentOff ? 'The agents are off' : `Learn ${learnNext.title} with the tutor`}
						>
							Learn the next unit: {learnNext.title}
						</Button>
						<Button variant="secondary" onclick={() => void chooseNext(id)}>Choose what’s next</Button>
					{:else}
						<Button variant="primary" onclick={() => goto(leave)}>{fromCram ? 'Back to the session' : 'Back to the map'}</Button>
						{#if !fromCram && seen === 0}<Button variant="secondary" onclick={() => void chooseNext(id)}>Choose what’s next</Button>{/if}
					{/if}
					{#if scopeCards > 0}<Button variant="quiet" onclick={() => load(true)}>Practice a few early</Button>{/if}
				</div>
			</section>
		{:else if item && card}
			{#key `${at}-${card.id}`}
				<div class="deck" in:dissolve={{ duration: 200 }}>
					<FlipCard card={`${at}-${card.id}`} {revealed}>
						{#snippet front()}
							<p class="dx-label meta">{item.unitTitle} · {REASON[item.reason]}</p>
							<div class="question"><Markdown text={card.kind === 'cloze' ? clozeHide(card.front) : card.front} /></div>

							{#if askSure}
								<SureRail size="large" bind:value={sure} label="How sure are you, before you look?" />
							{/if}

							{#if typed}
								<div class="answer">
									<textarea
										bind:this={answer}
										class="dx-textarea"
										bind:value={response}
										use:codeTyping={code}
										rows={card.kind === 'basic' || card.kind === 'cloze' ? 2 : 5}
										placeholder={needSure ? 'First, how sure are you?' : code ? 'Write it like code. Ctrl Enter checks.' : card.kind === 'problem' ? 'Work it out. Steps count.' : card.kind === 'explain' ? 'Explain it in your own words' : 'Your answer'}
										disabled={needSure}
										aria-label="Your answer"
									></textarea>
								</div>
							{/if}
						{/snippet}
						{#snippet back()}
							<!-- what was asked stays on top, small; a cloze is its own answer, filled in -->
							{#if card.kind === 'cloze'}
								<div class="question"><Markdown text={clozeShow(card.front)} /></div>
							{:else}
								<div class="asked"><Markdown text={card.front} /></div>
							{/if}
							<!-- a check turns the card over even when it fails, so its error is said here, on the side in view -->
							{#if checkError}
								<div class="dx-error" role="alert">
									<span>Couldn’t check it: {checkError}</span>
									<button type="button" class="dx-link" disabled={checking} onclick={runCheck}>{checking ? 'Checking…' : 'Try again'}</button>
									<button type="button" class="dx-link" onclick={() => (checkError = null)}>Grade it myself</button>
								</div>
							{/if}
							{#if check}
								<p class="verdict {check.verdict}">
									<strong>{check.verdict === 'correct' ? 'Right' : check.verdict === 'partial' ? 'Partly' : 'Not quite'}.</strong>
									{check.feedback}
								</p>
							{/if}
							{#if response.trim() && typed}
								<div class="yours"><span class="dx-label">You wrote</span><Markdown text={code ? asCode(response) : response} /></div>
							{/if}
							{#if card.back}<div class="answertext"><Markdown text={card.back} /></div>{/if}
							{#if card.explanation}<div class="why"><span class="dx-label">Why</span><Markdown text={card.explanation} /></div>{/if}
							{#if card.hint}<div class="why"><span class="dx-label">Remember it by</span><Markdown text={card.hint} /></div>{/if}
						{/snippet}
					</FlipCard>

					<!-- both rows of keys lie in one place, the one for now on top, so the card keeps its height when it turns -->
					<div class="controls">
						<div
							class="keys rate"
							class:unseen={!revealed}
							inert={!revealed}
							role="group"
							aria-label="How well did you remember?"
							tabindex="-1"
							{@attach (n) => {
								if (revealed) n.focus({ preventScroll: true });
							}}
						>
							{#each KEYS as k (k.rating)}
								<button type="button" class="key dx-dith" class:minor={k.minor} class:on={check?.suggested === k.rating} class:suggested={check?.suggested === k.rating} disabled={grading} onclick={() => grade(k.rating)}>
									<span class="name">{RATING_LABEL[k.rating]}</span>
									<kbd>{k.key}</kbd>
									<span class="when dx-label">{k.rating === 'again' ? 'again soon' : `back ${until(item.next[k.rating])}`}</span>
								</button>
							{/each}
						</div>
						{#if typed}
							<div class="keys two" class:unseen={revealed} inert={revealed}>
								<button type="button" class="key dx-dith" disabled={!response.trim() || needSure || checking} aria-busy={checking} onclick={runCheck}>
									<span class="name">{checking ? 'Checking…' : 'Check'}</span>
									<kbd>enter</kbd>
									<span class="when dx-label">{needSure ? 'first, how sure? 1 to 0' : 'compare with the answer'}</span>
								</button>
								<button type="button" class="key minor dx-dith" disabled={needSure} onclick={reveal}>
									<span class="name">Just show me</span>
									<span class="when dx-label">and grade it yourself</span>
								</button>
							</div>
						{:else}
							<div class="keys" class:unseen={revealed} inert={revealed}>
								<button type="button" class="key dx-dith" disabled={needSure} onclick={reveal}>
									<span class="name">Show the answer</span>
									<kbd>space</kbd>
									<span class="when dx-label">{needSure ? 'first, how sure? press 1 to 0' : 'then say how well you knew it'}</span>
								</button>
							</div>
						{/if}
					</div>
					{#if revealed && gradeError}<div class="dx-error" role="alert"><span>Didn’t save the grade: {gradeError}</span><span class="dx-hint">Pick it again to retry.</span></div>{/if}
					<!-- there before the answer too, unseen, for the same reason -->
					<button type="button" class="dx-link change" class:unseen={!revealed} inert={!revealed} onclick={() => (changing = true)}>Change this card</button>
					{#if changing}
						<CardAsk
							{store}
							{card}
							unitTitle={item.unitTitle}
							onclose={() => (changing = false)}
							onsaved={(c) => {
								items[at] = { ...item, card: c };
							}}
						/>
					{/if}
				</div>
			{/key}
		{/if}
	</main>
	{#if !focused}<RoomChat />{/if}
</div>

<style>
	/* a card turning to a shorter or taller side may add or drop the scrollbar: its room stays, so nothing shifts sideways */
	:global(html:has(.focus.review)) {
		scrollbar-gutter: stable;
	}
	.focus {
		min-block-size: 100dvh;
		display: flex;
		flex-direction: column;
	}
	.progress {
		position: relative;
		block-size: 6px;
		background: var(--dx-line);
	}
	.bar {
		position: absolute;
		inset-block: 0;
		inset-inline-start: 0;
		transition: inline-size 300ms var(--dx-ease);
	}
	.top {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 10px 14px;
	}
	.top .dx-label {
		min-inline-size: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	/* the session fills the page: the card spans it up to a reading limit, the keys run its width */
	.stage {
		flex: 1;
		--pad: clamp(12px, 5vw, 96px);
		display: flex;
		flex-direction: column;
		inline-size: 100%;
		max-inline-size: calc(1250px + 2 * var(--pad));
		margin-inline: auto;
		padding: 18px var(--pad) 40px;
	}
	.note {
		align-self: center;
		margin-block-start: 6vh;
	}
	.deck {
		flex: 1;
		display: grid;
		grid-template-rows: 1fr auto;
		gap: 10px;
	}
	.change {
		justify-self: center;
	}
	.controls {
		display: grid;
	}
	.controls > .keys {
		grid-area: 1 / 1;
	}
	.unseen {
		visibility: hidden;
	}
	.rate:focus {
		outline: none;
	}
	.meta {
		margin-block-end: -14px;
	}
	.question {
		font-size: clamp(24px, 2.8vw, 40px);
		line-height: 1.25;
		letter-spacing: -0.01em;
		color: var(--dx-ink);
	}
	.answer {
		display: grid;
		gap: 10px;
	}
	.answer textarea {
		font-size: clamp(16px, 1.6vw, 20px);
		line-height: 1.45;
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 12px;
	}
	.asked {
		padding-block-end: 20px;
		border-block-end: 1px solid var(--dx-line-2);
		font-size: clamp(15px, 1.3vw, 18px);
		line-height: 1.45;
		color: var(--dx-ink-3);
	}
	.answertext {
		font-size: clamp(19px, 2.1vw, 30px);
		line-height: 1.4;
		color: var(--dx-ink);
	}
	.why,
	.yours {
		display: grid;
		gap: 8px;
		font-size: clamp(16px, 1.4vw, 20px);
		line-height: 1.5;
		color: var(--dx-ink-2);
	}
	.yours {
		padding-inline-start: 14px;
		border-inline-start: 1px solid var(--dx-line-3);
		font-style: italic;
	}
	.verdict {
		font-size: clamp(16px, 1.4vw, 20px);
		color: var(--dx-ink-2);
	}
	.verdict strong {
		color: var(--dx-ink);
		font-weight: 650;
	}
	.verdict.correct strong {
		color: var(--dx-right-ink);
	}
	.verdict.partial strong,
	.verdict.incorrect strong {
		color: var(--dx-wrong-ink);
	}
	/* the keys: one full-width row under the card, the same row before and after the answer */
	.keys {
		display: grid;
		grid-template-columns: 1fr;
		gap: 8px;
		padding: 10px;
		border: 1px solid var(--dx-line);
		background: var(--dx-sunk);
	}
	.keys.two {
		grid-template-columns: 1fr 0.6fr;
	}
	.keys.rate {
		grid-template-columns: 1fr 1fr 0.8fr 0.8fr;
	}
	.key {
		position: relative;
		isolation: isolate;
		display: grid;
		justify-items: center;
		align-content: center;
		gap: 8px;
		padding: 16px 10px 14px;
		min-block-size: 116px;
		background: var(--dx-pane-solid);
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		color: inherit;
		font: inherit;
		cursor: pointer;
		transition:
			translate 80ms var(--dx-ease),
			border-color 120ms var(--dx-ease);
	}
	.key:hover:not(:disabled) {
		border-color: var(--dx-line-3);
	}
	.key:active:not(:disabled) {
		translate: 0 2px;
	}
	.key .name {
		font-size: 22px;
		font-weight: 600;
		color: var(--dx-ink);
	}
	.key.minor .name {
		font-weight: 500;
		color: var(--dx-ink-2);
	}
	.key kbd {
		font-size: 13px;
	}
	.key.suggested {
		border-color: var(--dx-accent);
	}
	.key:disabled {
		opacity: 0.5;
		cursor: default;
	}
	.key[aria-busy='true'] {
		cursor: progress;
	}
	.when {
		font-size: 12.5px;
		text-align: center;
	}
	.end {
		align-self: center;
		margin-block-start: 6vh;
		inline-size: min(620px, 100%);
		display: grid;
		gap: 18px;
	}
	.end .dx-title {
		font-size: 30px;
	}
	.errors {
		display: grid;
		gap: 10px;
		padding: 16px;
		justify-items: start;
	}
	.errors ul {
		margin: 0;
		padding-inline-start: 1.1em;
		display: grid;
		gap: 6px;
	}
	@media (max-width: 760px) {
		.stage {
			padding-block: 8px 24px;
		}
		.meta {
			margin-block-end: -8px;
		}
		.asked {
			padding-block-end: 14px;
		}
		.keys {
			gap: 6px;
			padding: 6px;
		}
		.keys.rate {
			grid-template-columns: 1fr 1fr;
		}
		.key {
			min-block-size: 72px;
			gap: 4px;
			padding: 10px 6px 8px;
			border-block-end-width: 3px;
		}
		.key .name {
			font-size: 17px;
		}
		.key kbd {
			font-size: 11px;
		}
		.when {
			font-size: 11.5px;
		}
	}
</style>
