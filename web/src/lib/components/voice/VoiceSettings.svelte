<script lang="ts">
	import Button from '#lib/dx/Button.svelte';
	import Loader from '#lib/dx/Loader.svelte';
	import Select from '#lib/dx/Select.svelte';
	import Toggle from '#lib/dx/Toggle.svelte';
	import { api } from '#lib/api/client.ts';
	import { live, message, type CourseStore } from '#lib/api/events.svelte.ts';
	import type { CourseVoice } from '#lib/api/bindings.ts';
	import { ui } from '#lib/ui.svelte.ts';
	import { canSave, isBook } from './voice.ts';

	/**
	 * Settings › Voice: the course's voice card (voice.ts). Off, it offers the course's PDF books; writing, it says so;
	 * written, the card is a plain text field to fix, with Rewrite, Turn off, and a switch for each place that follows
	 * it. Everything saves as soon as it changes; the card's own edit has its Save.
	 */
	let { store }: { store: CourseStore } = $props();

	$effect(() => store.voice.ensure());
	const v = $derived(store.voice.value);
	const books = $derived((store.graph.value?.sources ?? []).filter(isBook));
	const agentOff = $derived(live.agent.value?.available === false);
	const writing = $derived(v?.status === 'writing');

	// the book picked to turn Voice on with
	let pick = $state('');
	const chosen = $derived(books.some((b) => b.id === pick) ? pick : (books[0]?.id ?? ''));

	// the card being edited: follows the server's card until the learner changes it
	let draft = $state('');
	let base = '';
	$effect(() => {
		const card = v?.card ?? '';
		if (card === base) return;
		if (draft.trim() === base.trim()) draft = card;
		base = card;
	});

	// a clock for "40 s" while the writer works
	let now = $state(Date.now());
	$effect(() => {
		if (!writing) return;
		const t = setInterval(() => (now = Date.now()), 1000);
		return () => clearInterval(t);
	});
	const elapsed = $derived.by(() => {
		const s = Math.max(0, Math.round((now - (v?.startedAt ?? now)) / 1000));
		return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min`;
	});

	let busy = $state<'write' | 'save' | 'off' | null>(null);
	let confirmOff = $state(false);
	async function run(what: 'write' | 'save' | 'off', f: () => Promise<typeof v>, failed: string) {
		busy = what;
		try {
			store.voice.value = await f();
		} catch (err) {
			ui.say(`${failed}: ${message(err)}`);
		} finally {
			busy = null;
		}
	}
	const write = (sourceId: string) => run('write', () => api.writeVoice(store.id, sourceId), 'Couldn’t write the card');
	const save = () => run('save', () => api.patchVoice(store.id, { card: draft }), 'Couldn’t save the card');
	const off = () => run('off', () => api.voiceOff(store.id), 'Couldn’t turn Voice off').then(() => (confirmOff = false));

	/** Flips a switch at once, back again if the server says no. */
	async function flip(patch: Pick<CourseVoice, 'tutor'> | Pick<CourseVoice, 'notes'> | Pick<CourseVoice, 'quizzes'>) {
		const before = v;
		if (!before) return;
		store.voice.value = { ...before, ...patch };
		try {
			store.voice.value = await api.patchVoice(store.id, patch);
		} catch (err) {
			store.voice.value = before;
			ui.say(`Couldn’t change it: ${message(err)}`);
		}
	}
</script>

{#if !v}
	<p class="dx-hint">{store.voice.error ?? 'Loading…'}</p>
{:else if v.status === 'off'}
	{#if books.length}
		<div class="row">
			{#if books.length > 1}
				<Select options={books.map((b) => ({ value: b.id, label: b.name }))} value={chosen} label="Book" onchange={(id) => (pick = id)} />
			{:else}
				<span class="book">{books[0].name}</span>
			{/if}
			<Button busy={busy === 'write'} disabled={agentOff || busy !== null} title={agentOff ? 'The agents are off' : undefined} onclick={() => write(chosen)}>Turn on</Button>
		</div>
		<p class="dx-hint">CRAM reads 15–20 pages and writes a short card: symbols, example layout, tone, names for rules.</p>
	{:else}
		<p class="dx-hint">Add a PDF of your book on <a href="/c/{store.id}/sources">Sources</a> first.</p>
	{/if}
{:else}
	<div class="row">
		<span class="book">{v.sourceName}</span>
		{#if v.read && !writing}<span class="dx-faint small">{v.read}</span>{/if}
		<span class="end">
			<Button variant="quiet" busy={busy === 'write'} disabled={writing || agentOff || busy !== null} title={agentOff ? 'The agents are off' : 'Write the card again from the book'} onclick={() => v.sourceId && write(v.sourceId)}>Rewrite</Button>
			{#if confirmOff}
				<button type="button" class="dx-link warn" disabled={busy !== null} onclick={off}>Turn off and drop the card</button>
				<button type="button" class="dx-link" onclick={() => (confirmOff = false)}>Keep</button>
			{:else}
				<button type="button" class="dx-link" onclick={() => (confirmOff = true)}>Turn off</button>
			{/if}
		</span>
	</div>

	{#if writing}
		<div class="state" role="status">
			<Loader kind="scan" size={18} label="Writing the card" />
			<b>Writing the card</b>
			<span class="dx-faint">{elapsed} · usually 1–3 min</span>
		</div>
	{:else if v.status === 'failed'}
		<div class="state failed" role="alert">
			<span><b>The card wasn’t written.</b> {v.error}</span>
			<Button disabled={agentOff || busy !== null} busy={busy === 'write'} onclick={() => v.sourceId && write(v.sourceId)}>Try again</Button>
		</div>
	{/if}

	{#if v.card || !writing}
		<label class="dx-field">
			<span class="dx-label">Card</span>
			<textarea class="dx-textarea card" bind:value={draft} rows="12" maxlength="3000" disabled={writing} aria-label="Voice card"></textarea>
		</label>
		<div class="row">
			<Button variant="secondary" busy={busy === 'save'} disabled={!canSave(v, draft) || busy !== null} onclick={save}>Save card</Button>
			{#if canSave(v, draft)}<button type="button" class="dx-link" onclick={() => (draft = v.card)}>Undo edits</button>{/if}
		</div>
		<p class="dx-hint">Your study recipe still sets the teaching order; the card only changes wording, symbols and example layout.</p>
	{/if}

	<div class="places">
		<span class="dx-label">Followed by</span>
		<Toggle checked={v.tutor} label="Tutor" hint="Tutor and guide chats" onchange={(on) => flip({ tutor: on })} />
		<Toggle checked={v.notes} label="Notes" hint="Notes written from now on" onchange={(on) => flip({ notes: on })} />
		<Toggle checked={v.quizzes} label="Quizzes" hint="New quizzes and New one like this" onchange={(on) => flip({ quizzes: on })} />
	</div>
{/if}

<style>
	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 12px;
	}
	.book {
		font-weight: 500;
		color: var(--dx-ink);
	}
	.small {
		font: 12px var(--dx-mono);
	}
	.end {
		display: flex;
		align-items: center;
		gap: 12px;
		margin-inline-start: auto;
	}
	.warn {
		color: var(--dx-a2);
	}
	.state {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 12px;
		font-size: 14px;
	}
	.failed {
		padding: 10px 14px;
		border: 1px dashed var(--dx-line-3);
	}
	.card {
		font: 13px/1.5 var(--dx-mono);
		resize: vertical;
	}
	.places {
		display: grid;
		gap: 10px;
		padding-block-start: 12px;
		border-block-start: 1px solid var(--dx-line);
	}
</style>
