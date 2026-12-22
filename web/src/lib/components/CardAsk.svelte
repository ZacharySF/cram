<script lang="ts">
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import Button from '#lib/dx/Button.svelte';
	import Loader from '#lib/dx/Loader.svelte';
	import Sheet from '#lib/dx/Sheet.svelte';
	import CardEditor from '#lib/components/CardEditor.svelte';
	import Markdown from '#lib/components/Markdown.svelte';
	import { api } from '#lib/api/client.ts';
	import { live, message, type CourseStore } from '#lib/api/events.svelte.ts';
	import type { Card, CardDraft } from '#lib/api/bindings.ts';
	import { cardChanges, changedSay, type CardPart } from '#lib/cardask.ts';
	import { CARD_KINDS, clozeShow } from '#lib/model.ts';
	import { ui } from '#lib/ui.svelte.ts';

	/**
	 * "Change this card": pick a change (or say one) and omp rewrites the card; the old and the new sit side by side
	 * with the parts it changed marked. Nothing is saved until "Use the new one". "Edit by hand" opens the editor on
	 * the new card when there is one (else the old), or hands that to `onedit` when the sheet was opened from the editor.
	 */
	let {
		store,
		card,
		unitTitle,
		onclose,
		onsaved,
		onedit
	}: {
		store: CourseStore;
		card: Card;
		unitTitle?: string;
		onclose: () => void;
		onsaved?: (c: Card) => void;
		onedit?: (start: CardDraft) => void;
	} = $props();

	const ASKS = ['Make this easier', 'Add a worked example', 'Make it shorter', 'Ask it another way'];

	const unit = $derived(unitTitle ?? store.graph.value?.units.find((u) => u.id === card.unitId)?.title ?? 'Card');
	const agentOff = $derived(live.agent.value?.available === false);
	const before = $derived<CardDraft>({ kind: card.kind, front: card.front, back: card.back, explanation: card.explanation, hint: card.hint });

	let asked = $state<string | null>(null);
	let said = $state('');
	let busy = $state(false);
	let error = $state<string | null>(null);
	let draft = $state<CardDraft | null>(null);
	let saving = $state(false);
	let editing = $state(false);
	// a later ask replaces an earlier one still running
	let turn = 0;

	const changed = $derived(draft ? cardChanges(before, draft) : []);

	async function rewrite(ask: string) {
		ask = ask.trim();
		if (!ask || agentOff) return;
		const mine = ++turn;
		asked = ask;
		busy = true;
		error = null;
		draft = null;
		try {
			const d = await api.rewriteCard(card.id, { ask });
			if (mine === turn) draft = d;
		} catch (e) {
			if (mine === turn) error = message(e);
		} finally {
			if (mine === turn) busy = false;
		}
	}

	function send(e: SubmitEvent) {
		e.preventDefault();
		void rewrite(said);
	}

	function saved(c: Card) {
		const r = store.cards.get(c.unitId);
		if (r?.value) {
			const i = r.value.findIndex((x) => x.id === c.id);
			if (i >= 0) r.value[i] = c;
		}
		onsaved?.(c);
		onclose();
	}

	async function use() {
		if (!draft || saving) return;
		saving = true;
		error = null;
		try {
			const c = await api.patchCard(card.id, { ...draft });
			ui.say('Card changed. The new one comes up from now on.');
			saved(c);
		} catch (e) {
			error = `Didn’t save: ${message(e)}`;
		} finally {
			saving = false;
		}
	}

	function byHand() {
		if (onedit) {
			onedit(draft ?? before);
			onclose();
		} else editing = true;
	}
</script>

{#snippet face(c: CardDraft, marks: CardPart[])}
	<article class="card dx-pane">
		<span class="dx-label">{unit} · <span class:mark={marks.includes('kind')}>{CARD_KINDS.find((k) => k.value === c.kind)?.label ?? c.kind}</span></span>
		<div class="front" class:changed={marks.includes('front')}><Markdown text={c.kind === 'cloze' ? clozeShow(c.front) : c.front} /></div>
		<div class="back">
			{#if c.back || marks.includes('back')}<div class="answer" class:changed={marks.includes('back')}><Markdown text={c.back || ' '} /></div>{/if}
			{#if c.explanation || marks.includes('why')}<div class="why" class:changed={marks.includes('why')}><span class="dx-label">Why</span><Markdown text={c.explanation || ' '} /></div>{/if}
			{#if c.hint || marks.includes('hint')}<div class="why" class:changed={marks.includes('hint')}><span class="dx-label">Remember it by</span><Markdown text={c.hint || ' '} /></div>{/if}
		</div>
	</article>
{/snippet}

<Sheet title={`Change this card · ${unit}`} onclose={editing ? () => (editing = false) : onclose} width={editing ? 760 : 980}>
	{#if editing}
		<CardEditor {store} card={draft ? { ...card, ...draft } : card} onsaved={saved} oncancel={() => (editing = false)} />
	{:else}
		<section class="ask">
			<div class="chips" role="group" aria-label="What to change">
				{#each ASKS as a (a)}
					<button type="button" class="dx-chip" aria-pressed={asked === a} disabled={agentOff || busy} onclick={() => rewrite(a)}>{a}</button>
				{/each}
			</div>
			<form class="field" onsubmit={send}>
				<input class="dx-input" bind:value={said} placeholder="Or say what to change…" aria-label="Say what to change" maxlength="1000" disabled={agentOff} />
				<button type="submit" class="dx-icon send" aria-label="Rewrite it" title="Rewrite it" disabled={agentOff || busy || !said.trim()}><ArrowUp /></button>
			</form>
			{#if agentOff}<p class="dx-hint">The agents are off, so the card can’t be rewritten right now. You can still edit it by hand.</p>{/if}
		</section>

		<section class="compare">
			<div class="side">
				<span class="dx-label">Before</span>
				{@render face(before, [])}
			</div>
			<div class="side" aria-live="polite">
				{#if draft}
					<span class="dx-label after"><Sparkles aria-hidden="true" />After · {changedSay(changed)}</span>
					{@render face(draft, changed)}
				{:else}
					<span class="dx-label">After</span>
					<div class="empty dx-pane">
						{#if busy}
							<Loader label="CRAM is rewriting the card" />
							<p class="dx-hint">CRAM is rewriting it: {asked?.toLowerCase()}.</p>
						{:else if error}
							<div class="dx-error" role="alert"><span>Couldn’t rewrite it: {error}</span>{#if asked}<button type="button" class="dx-link" onclick={() => asked && rewrite(asked)}>Try again</button>{/if}</div>
						{:else}
							<p class="dx-hint">Pick a change above and CRAM writes the new card here. Nothing changes until you use it.</p>
						{/if}
					</div>
				{/if}
				{#if draft && error}<div class="dx-error" role="alert"><span>{error}</span></div>{/if}
			</div>
		</section>
	{/if}

	{#snippet footer()}
		{#if !editing}
			<Button variant="quiet" onclick={byHand}>Edit by hand</Button>
			<span class="grow"></span>
			<Button variant="secondary" onclick={onclose}>Keep mine</Button>
			<Button variant="primary" disabled={!draft || !changed.length} busy={saving} onclick={use}>Use the new one</Button>
		{/if}
	{/snippet}
</Sheet>

<style>
	.ask {
		display: grid;
		gap: 12px;
		padding-block-end: 18px;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.chips .dx-chip {
		min-block-size: 28px;
		padding: 0 12px;
		font-size: 12px;
	}
	.field {
		display: flex;
		gap: 6px;
		align-items: center;
	}
	.send :global(svg) {
		inline-size: 16px;
		block-size: 16px;
	}
	.compare {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 24px;
		align-items: start;
	}
	.side {
		display: grid;
		align-content: start;
		gap: 10px;
		min-inline-size: 0;
	}
	.after {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		color: var(--dx-ink);
	}
	.after :global(svg) {
		inline-size: 13px;
		block-size: 13px;
		color: var(--dx-accent);
	}
	.card {
		display: grid;
		gap: 16px;
		padding: 20px 22px 22px;
		min-inline-size: 0;
	}
	.front {
		font-size: 17px;
		line-height: 1.45;
		color: var(--dx-ink);
	}
	.back {
		display: grid;
		gap: 14px;
		padding-block-start: 16px;
		border-block-start: 1px solid var(--dx-line-2);
	}
	.answer {
		font-size: 15px;
		line-height: 1.5;
	}
	.why {
		display: grid;
		gap: 4px;
		font-size: 13.5px;
		line-height: 1.55;
		color: var(--dx-ink-2);
	}
	.changed {
		margin-inline-start: -12px;
		padding-inline-start: 10px;
		border-inline-start: 2px solid var(--dx-accent);
	}
	.mark {
		color: var(--dx-accent);
	}
	.empty {
		display: grid;
		place-items: center;
		align-content: center;
		gap: 12px;
		min-block-size: 220px;
		padding: 22px;
		text-align: center;
	}
	.grow {
		flex: 1;
	}
	@media (max-width: 760px) {
		.compare {
			grid-template-columns: 1fr;
		}
	}
</style>
