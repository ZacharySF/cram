<script lang="ts">
	import Keyboard from '@lucide/svelte/icons/keyboard';
	import Mic from '@lucide/svelte/icons/mic';
	import { dissolve } from '#lib/dx/dither.ts';
	import Loader from '#lib/dx/Loader.svelte';
	import HeardChip from './HeardChip.svelte';
	import MicButton from './MicButton.svelte';
	import Wave from './Wave.svelte';
	import { examWords, type Chip, type Draft } from './draft.svelte.ts';
	import { Speech } from './speech.svelte.ts';

	/**
	 * The first step: "Tell omp about this course". The big mic and the words arriving live, then the chips omp picked
	 * out of them (course, subject, exam, minutes a day, topics, worries, material) to tick or fix. Typing works the
	 * same and is all there is where the browser can't listen. On a phone the mic sits under the thumb. omp hears the
	 * words when the learner pauses (a little longer while the mic is on, so a breath doesn't start it).
	 */
	let { draft }: { draft: Draft } = $props();

	const speech = new Speech((s) => (draft.transcript = [draft.transcript.trim(), s].filter(Boolean).join(' ')));
	let typing = $state(!speech.supported);
	/** Typing was chosen just now (not the browser's only way): its field takes the focus. */
	let switched = $state(false);
	let editing = $state<string | null>(null);
	let edit = $state('');
	let editDay = $state('');
	let editTime = $state('');
	let fresh = $state<Record<string, boolean>>({});

	$effect(() => () => speech.close());

	// what was said, heard again once the learner pauses
	$effect(() => {
		draft.transcript;
		const t = setTimeout(() => void draft.hear(), speech.listening ? 2000 : 800);
		return () => clearTimeout(t);
	});

	// chips that just arrived get a dither wash (not the ones already there when the step opens)
	let seen: Set<string> | null = null;
	let washing: ReturnType<typeof setTimeout> | undefined;
	$effect(() => {
		const c = draft.chips;
		const now = [...c.main, ...c.topics, ...c.worries, ...c.material].map((x) => x.id);
		const added = seen ? now.filter((id) => !seen!.has(id)) : [];
		seen = new Set(now);
		if (!added.length) return;
		fresh = Object.fromEntries(added.map((id) => [id, true]));
		clearTimeout(washing);
		washing = setTimeout(() => (fresh = {}), 1600);
	});
	$effect(() => () => clearTimeout(washing));

	const chips = $derived(draft.chips);
	const anything = $derived(chips.main.length + chips.topics.length + chips.worries.length + chips.material.length > 0);
	const clock = $derived(`${Math.floor(speech.seconds / 60)}:${String(speech.seconds % 60).padStart(2, '0')}`);

	function toggle(c: Chip) {
		draft.off[c.id] = c.on;
	}

	function open(c: Chip) {
		editing = c.id;
		edit = c.value;
		if (c.id === 'exam') {
			editDay = draft.fixed.examDay ?? draft.heard?.examDay ?? draft.examDay;
			editTime = draft.fixed.examTime ?? draft.heard?.examTime ?? draft.examTime;
		}
		if (c.id === 'minutes') edit = String(Number.parseInt(c.value, 10) || draft.minutes);
	}

	function save(e?: SubmitEvent) {
		e?.preventDefault();
		const id = editing;
		if (!id) return;
		if (id === 'exam') {
			draft.fixed.examDay = editDay;
			draft.fixed.examTime = editTime;
			draft.fixed.exam = examWords({ examLabel: draft.heard?.examLabel ?? '', examDay: editDay, examTime: editTime });
		} else if (id === 'minutes') {
			const n = Number.parseInt(edit, 10);
			if (n > 0) draft.fixed.minutes = `${n} min`;
		} else if (edit.trim()) draft.fixed[id] = edit.trim();
		draft.off[id] = false;
		editing = null;
	}

	function key(e: KeyboardEvent) {
		if (e.key === 'Escape') {
			e.stopPropagation();
			editing = null;
		}
	}
</script>

{#snippet chip(c: Chip, size: 'sm' | 'md' = 'md')}
	{#if editing === c.id}
		<!-- Esc inside the small form drops the fix -->
		<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
		<form class="fix" onsubmit={save} onkeydown={key} transition:dissolve={{ duration: 140 }}>
			{#if c.id === 'exam'}
				<input class="dx-input" type="date" bind:value={editDay} aria-label="Exam day" />
				<input class="dx-input time" type="time" bind:value={editTime} aria-label="Exam time" />
			{:else if c.id === 'minutes'}
				<input class="dx-input num" type="number" min="5" max="600" step="5" bind:value={edit} aria-label="Minutes a day" />
				<span class="dx-faint">min a day</span>
			{:else}
				<!-- svelte-ignore a11y_autofocus -->
				<input class="dx-input" bind:value={edit} aria-label={`Fix ${c.label || 'topic'}`} autofocus />
			{/if}
			<button type="submit" class="dx-link">Done</button>
		</form>
	{:else}
		<HeardChip label={c.label} value={c.value || 'add it'} on={c.on} fresh={fresh[c.id]} {size} ontoggle={() => toggle(c)} onedit={() => open(c)} />
	{/if}
{/snippet}

<div class="tell" class:typing>
	{#if !typing}
		<section class="talk">
			<div class="stage">
				{#if speech.listening}<div class="wave" transition:dissolve={{ duration: 200 }}><Wave energy={speech.arriving ? 0.9 : 0.45} /></div>{/if}
				<MicButton listening={speech.listening} ontoggle={(on) => (on ? speech.start() : speech.stop())} />
			</div>
			<p class="status" aria-live="polite">
				{#if speech.listening}
					<span class="listening"><i class="dot"></i>Listening…<span class="time">{clock}</span></span>
					<span class="dx-faint">Tap to stop</span>
				{:else}
					<span class="dx-faint">{draft.transcript ? 'Tap to add more' : 'Tap to talk'}</span>
				{/if}
			</p>
		</section>
	{/if}

	{#if typing}
		<label class="dx-field typed">
			<span class="dx-label">{speech.supported ? 'Type it instead' : 'Voice isn’t available in this browser, so type it'}</span>
			<!-- svelte-ignore a11y_autofocus -->
			<textarea
				class="dx-textarea"
				rows="5"
				bind:value={draft.transcript}
				autofocus={switched}
				placeholder="MATH 251, Calc III. The final is Dec 18 at 9 am. It covers vectors, partial derivatives and the chain rule. I’m worried about Lagrange multipliers. I can do about 45 minutes a day."
			></textarea>
		</label>
	{:else if draft.transcript || speech.arriving}
		<p class="words">
			{draft.transcript}{#if speech.arriving}
				<span class="arriving"> {speech.arriving}</span><i class="caret"></i>{/if}
		</p>
	{/if}

	{#if speech.error}<p class="dx-error" role="alert">{speech.error}</p>{/if}
	{#if draft.hearError && !draft.hearing}
		<p class="dx-hint" role="alert">omp couldn’t pick things out just now. Nothing is lost: your words go to the builder, and the next steps ask for the rest.</p>
	{/if}

	{#if anything}
		<section class="heard" aria-label="What omp heard" transition:dissolve={{ duration: 180 }}>
			<header>
				<h2 class="h">What omp heard</h2>
				{#if draft.hearing}
					<span class="busy dx-label" aria-live="polite"><Loader kind="pulse" size={12} label="" />Reading it again</span>
				{:else}
					<p class="dx-faint">Untick what’s wrong, tap the pencil to fix it.</p>
				{/if}
			</header>
			<div class="chips">
				{#each chips.main as c (c.id)}{@render chip(c)}{/each}
				{#each chips.worries as c (c.id)}{@render chip(c)}{/each}
				{#if chips.topics.length}
					<div class="group">
						<span class="dx-label">Topics</span>
						<div class="topics">
							{#each chips.topics as c (c.id)}{@render chip(c, 'sm')}{/each}
						</div>
					</div>
				{/if}
				{#if chips.material.length}
					<div class="group">
						<span class="dx-label">Material you mentioned</span>
						<div class="topics">
							{#each chips.material as c (c.id)}{@render chip(c, 'sm')}{/each}
						</div>
					</div>
				{/if}
			</div>
		</section>
	{:else if draft.hearing}
		<p class="busy dx-label first" aria-live="polite" transition:dissolve={{ duration: 160 }}>
			<Loader kind="pulse" size={12} label="" />omp is picking out the course, the exam and what worries you
		</p>
	{/if}

	{#if speech.supported}
		<button type="button" class="dx-link switch" onclick={() => (speech.close(), (typing = !typing), (switched = true))}>
			{#if typing}<Mic size={14} aria-hidden="true" /> Talk instead{:else}<Keyboard size={14} aria-hidden="true" /> Type instead{/if}
		</button>
	{/if}
</div>

<style>
	.tell {
		display: flex;
		flex-direction: column;
		gap: 18px;
	}
	.talk {
		display: grid;
		justify-items: center;
		gap: 10px;
	}
	.stage {
		position: relative;
		display: grid;
		place-items: center;
		inline-size: 100%;
		block-size: 190px;
	}
	.wave {
		position: absolute;
		inset: 30px 0;
		mask: radial-gradient(circle at center, transparent 80px, #000 140px);
		pointer-events: none;
	}
	.status {
		display: flex;
		align-items: center;
		gap: 14px;
		margin: 0;
		min-block-size: 22px;
		font-size: 14px;
	}
	.listening {
		display: inline-flex;
		align-items: center;
		gap: 0.55em;
		color: var(--dx-ink-2);
		font-weight: 500;
	}
	.dot {
		inline-size: 0.55em;
		block-size: 0.55em;
		border-radius: 1px;
		background: var(--dx-accent);
		animation: beat 1.4s steps(2, jump-none) infinite;
	}
	.time {
		font-family: var(--dx-mono);
		color: var(--dx-ink);
		font-variant-numeric: tabular-nums;
	}
	@keyframes beat {
		50% {
			opacity: 0.35;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.dot {
			animation: none;
		}
	}
	.words {
		margin: 0;
		font: 400 20px / 1.55 var(--dx-sans);
		letter-spacing: -0.005em;
		text-wrap: pretty;
	}
	.arriving {
		color: var(--dx-ink-3);
	}
	.caret {
		display: inline-block;
		inline-size: 2px;
		block-size: 1.05em;
		margin-inline-start: 3px;
		vertical-align: -0.15em;
		background: var(--dx-accent);
	}
	.typed textarea {
		font-size: 16px;
	}
	.heard {
		display: grid;
		gap: 12px;
		padding-block-start: 16px;
		border-block-start: 1px solid var(--dx-line);
	}
	.heard header {
		display: grid;
		gap: 4px;
	}
	.h {
		margin: 0;
		font: 600 16px / 1.2 var(--dx-sans);
	}
	.heard p {
		margin: 0;
		font-size: 13.5px;
	}
	.busy {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		margin: 0;
		min-block-size: 18px;
		color: var(--dx-ink-2);
	}
	.busy.first {
		padding-block-start: 16px;
		border-block-start: 1px solid var(--dx-line);
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-start;
		gap: 8px;
	}
	.group {
		display: grid;
		gap: 6px;
		inline-size: 100%;
	}
	.topics {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		padding-inline-start: 14px;
		border-inline-start: 1px solid var(--dx-line-2);
	}
	.fix {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		padding: 4px 6px 4px 4px;
		border: 1px solid var(--dx-accent);
		border-radius: var(--dx-r);
		background: var(--dx-sunk);
	}
	.fix .dx-input {
		inline-size: auto;
		min-inline-size: 0;
		max-inline-size: 260px;
		border-radius: var(--dx-r-sm);
		min-block-size: 30px;
	}
	.fix .num {
		inline-size: 76px;
	}
	.fix .time {
		inline-size: 110px;
	}
	.switch {
		align-self: center;
		display: inline-flex;
		align-items: center;
		gap: 6px;
	}
	/* on a phone the mic sits under the thumb: last, held just above the foot */
	@media (max-width: 760px) {
		.tell {
			flex: 1;
		}
		.talk {
			order: 10;
			margin-block-start: auto;
			position: sticky;
			z-index: 2;
			inset-block-end: 76px;
			padding-block: 8px 4px;
			background: linear-gradient(to top, var(--dx-ground) 70%, transparent);
		}
		.stage {
			block-size: 150px;
		}
		.switch {
			order: 9;
		}
		.words {
			font-size: 18px;
		}
	}
</style>
