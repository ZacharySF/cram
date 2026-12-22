<script lang="ts">
	import Button from '#lib/dx/Button.svelte';
	import Segmented from '#lib/dx/Segmented.svelte';
	import Select from '#lib/dx/Select.svelte';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import Markdown from '#lib/components/Markdown.svelte';
	import CardAsk from '#lib/components/CardAsk.svelte';
	import { api } from '#lib/api/client.ts';
	import { live, message, type CourseStore } from '#lib/api/events.svelte.ts';
	import type { Card, CardDraft, CardKind } from '#lib/api/bindings.ts';
	import { CARD_KINDS, clozeShow, unitChoices } from '#lib/model.ts';
	import { ui } from '#lib/ui.svelte.ts';

	/**
	 * Write or edit one card: kind, front and back with a live KaTeX preview, the why, an optional hint. New cards
	 * pick their unit; edits keep it.
	 */
	let {
		store,
		card,
		unitId,
		front: front0 = '',
		back: back0 = '',
		explanation: explanation0 = '',
		sourceLocator = '',
		onsaved,
		oncancel
	}: {
		store: CourseStore;
		card?: Card;
		unitId?: string;
		front?: string;
		back?: string;
		explanation?: string;
		sourceLocator?: string;
		onsaved?: (c: Card) => void;
		oncancel?: () => void;
	} = $props();

	const uid = $props.id();
	const units = $derived(store.graph.value?.units ?? []);
	// svelte-ignore state_referenced_locally
	let unit = $state(card?.unitId ?? unitId ?? units[0]?.id ?? '');
	// svelte-ignore state_referenced_locally
	let kind = $state<CardKind>(card?.kind ?? 'basic');
	// svelte-ignore state_referenced_locally
	let front = $state(card?.front ?? front0);
	// svelte-ignore state_referenced_locally
	let back = $state(card?.back ?? back0);
	// svelte-ignore state_referenced_locally
	let explanation = $state(card?.explanation ?? explanation0);
	// svelte-ignore state_referenced_locally
	let hint = $state(card?.hint ?? '');
	let busy = $state(false);
	let error = $state<string | null>(null);
	// "Ask omp to change it": the rewrite sheet over the editor; its Edit by hand comes back here with the new card
	let asking = $state(false);
	const agentOff = $derived(live.agent.value?.available === false);

	function startFrom(d: CardDraft) {
		({ kind, front, back, explanation, hint } = d);
	}

	const valid = $derived(unit !== '' && front.trim() !== '' && (kind === 'cloze' ? /\{\{[^}]+\}\}/.test(front) : back.trim() !== ''));

	async function save(e: SubmitEvent) {
		e.preventDefault();
		if (!valid || busy) return;
		busy = true;
		error = null;
		try {
			const saved = card
				? await api.patchCard(card.id, { kind, front, back, explanation, hint })
				: await api.createCard({ unitId: unit, kind, front, back, explanation, hint, sourceLocator });
			const r = store.cards.get(saved.unitId);
			if (r?.value) {
				const i = r.value.findIndex((c) => c.id === saved.id);
				if (i >= 0) r.value[i] = saved;
				else r.value.push(saved);
			}
			if (!card) ui.say('Card added. It comes up in your next review.');
			onsaved?.(saved);
		} catch (err) {
			error = message(err);
		} finally {
			busy = false;
		}
	}
</script>

<form class="editor" onsubmit={save}>
	<div class="row">
		{#if !card}
			<div class="dx-field unit">
				<span class="dx-label" id={`${uid}-unit`}>Unit</span>
				<Select options={unitChoices(units)} bind:value={unit} labelledby={`${uid}-unit`} placeholder="Pick a unit" />
			</div>
		{/if}
		<div class="dx-field">
			<span class="dx-label">Kind</span>
			<Segmented options={CARD_KINDS} bind:value={kind} label="Card kind" />
		</div>
	</div>
	<p class="dx-hint">{CARD_KINDS.find((k) => k.value === kind)?.about} Math goes between <code>$…$</code>.</p>

	<div class="side">
		<label class="dx-field">
			<span class="dx-label">{kind === 'cloze' ? 'Passage with {{blanks}}' : 'Front'}</span>
			<textarea class="dx-textarea" bind:value={front} rows="3"></textarea>
		</label>
		<div class="preview" aria-label="Front preview"><Markdown text={kind === 'cloze' ? clozeShow(front) : front || ' '} /></div>
	</div>
	{#if kind !== 'cloze'}
		<div class="side">
			<label class="dx-field">
				<span class="dx-label">{kind === 'problem' ? 'Worked solution' : 'Back'}</span>
				<textarea class="dx-textarea" bind:value={back} rows={kind === 'basic' ? 2 : 4}></textarea>
			</label>
			<div class="preview" aria-label="Back preview"><Markdown text={back || ' '} /></div>
		</div>
	{/if}
	<div class="row">
		<label class="dx-field grow">
			<span class="dx-label">Why it’s right <span class="dx-faint">(shown after grading)</span></span>
			<textarea class="dx-textarea" bind:value={explanation} rows="2"></textarea>
		</label>
		<label class="dx-field grow">
			<span class="dx-label">Hint or example <span class="dx-faint">(optional)</span></span>
			<textarea class="dx-textarea" bind:value={hint} rows="2"></textarea>
		</label>
	</div>
	{#if error}<div class="dx-error" role="alert"><span>Didn’t save: {error}</span><button type="submit" class="dx-link">Try again</button></div>{/if}
	<div data-footer>
		{#if card && !agentOff}
			<Button variant="quiet" onclick={() => (asking = true)}>
				{#snippet icon()}<Sparkles size={14} aria-hidden="true" />{/snippet}
				Ask CRAM to change it
			</Button>
			<span class="grow"></span>
		{/if}
		{#if oncancel}<Button variant="quiet" onclick={oncancel}>Cancel</Button>{/if}
		<Button variant="secondary" type="submit" disabled={!valid} {busy}>{card ? 'Save card' : 'Add card'}</Button>
	</div>
</form>
{#if asking && card}
	<CardAsk {store} {card} onclose={() => (asking = false)} onsaved={(c) => onsaved?.(c)} onedit={startFrom} />
{/if}

<style>
	.editor {
		display: grid;
		gap: 14px;
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		gap: 12px;
		align-items: end;
	}
	.unit {
		flex: 1 1 220px;
	}
	.grow {
		flex: 1 1 240px;
	}
	.side {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 12px;
		align-items: end;
	}
	.preview {
		min-block-size: 72px;
		padding: 8px 10px;
		border: 1px dashed var(--dx-line-2);
		font-size: 14px;
		overflow: auto;
	}
	code {
		font-family: var(--dx-mono);
		font-size: 11.5px;
	}
	[data-footer] {
		display: flex;
		justify-content: flex-end;
		gap: 8px;
	}
	@media (max-width: 600px) {
		.side {
			grid-template-columns: 1fr;
		}
	}
</style>
