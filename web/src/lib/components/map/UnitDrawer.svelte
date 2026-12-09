<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Plus from '@lucide/svelte/icons/plus';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import GraduationCap from '@lucide/svelte/icons/graduation-cap';
	import Lock from '@lucide/svelte/icons/lock';
	import ScanSearch from '@lucide/svelte/icons/scan-search';
	import Button from '#lib/dx/Button.svelte';
	import Loader from '#lib/dx/Loader.svelte';
	import Meter from '#lib/dx/Meter.svelte';
	import Segmented from '#lib/dx/Segmented.svelte';
	import { dissolve } from '#lib/dx/dither.ts';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import Markdown from '#lib/components/Markdown.svelte';
	import CardEditor from '#lib/components/CardEditor.svelte';
	import { api } from '#lib/api/client.ts';
	import { live, message, type CourseStore } from '#lib/api/events.svelte.ts';
	import type { Card, Familiarity } from '#lib/api/bindings.ts';
	import { learnWithTutor, newQuiz, reviewUnits, startPriming } from '#lib/actions.ts';
	import { ancestors, dependents, DEPTH_ABOUT, DEPTH_LABEL, STATUS_ABOUT, STATUS_WORD, clozeHide } from '#lib/model.ts';
	import UnitFlags from '#lib/components/crunch/UnitFlags.svelte';
	import { minutes, pct, recallWords, until } from '#lib/format.ts';
	import { LEVELS, priorWords } from '#lib/priming.ts';
	import { ui } from '#lib/ui.svelte.ts';

	/** Everything about one unit, editable, with the ways to learn and prove it. */
	let { store, unitId, onclose, onopen }: { store: CourseStore; unitId: string; onclose: () => void; onopen: (id: string) => void } = $props();

	const g = $derived(store.graph.value!);
	const unit = $derived(g.units.find((u) => u.id === unitId));
	const st = $derived(g.states.find((s) => s.unitId === unitId));
	const cards = $derived(store.cardsOf(unitId));
	const needs = $derived(g.prereqs.filter((p) => p.to === unitId).map((p) => p.from));
	const unlocks = $derived(dependents(g.prereqs, unitId));
	const agentOff = $derived(live.agent.value?.available === false);
	const exam = $derived(g.course.examAt !== null);
	const prior = $derived(unit ? priorWords(unit) : null);
	const proven = $derived(!!unit && (unit.testedOut || unit.masteredAt !== null));
	const branch = $derived(ancestors(g.prereqs, unitId));
	// what the plan does with this unit before the exam: its depth, skipped, or left out
	const planned = $derived.by(() => {
		const units = store.plan.value?.units;
		if (!exam || !units || !unit) return null;
		if (unit.flag === 'excluded') return { head: 'Not on your exam', text: 'Left out of the plan and the cram sheet.' };
		const c = units.find((u) => u.unitId === unitId);
		if (!c) return { head: 'Not planned', text: proven ? 'Mastered; its cards keep it fresh.' : 'You already know it; its cards keep it fresh.' };
		if (!c.depth) return { head: 'Skipped for now', text: 'Not enough time before the exam. Must cover puts it in.' };
		const refresh = c.refreshers.length ? ` Starts with a short refresher on ${c.refreshers.map(title).join(', ')}.` : '';
		return { head: `${DEPTH_LABEL[c.depth]}, about ${minutes(c.minutes)}`, text: `${DEPTH_ABOUT[c.depth]}${refresh}` };
	});

	let priorBusy = $state(false);
	async function setPrior(level: Familiarity) {
		if (!unit) return;
		priorBusy = true;
		try {
			const u = await api.patchPrior(unit.id, { level });
			const i = g.units.findIndex((x) => x.id === u.id);
			if (i >= 0) g.units[i] = u;
		} catch (err) {
			ui.say(`Couldn’t change it: ${message(err)}`);
		} finally {
			priorBusy = false;
		}
	}

	// "Check what I still know": this unit alone, or with everything it builds on
	let checking = $state(false);
	async function check(ids: string[]) {
		checking = false;
		onclose();
		await startPriming(store, ids);
	}

	let editing = $state(false);
	let f = $state({ title: '', summary: '', objectives: '', module: '', estMinutes: 45, weight: 2 });
	let saving = $state(false);
	let error = $state<string | null>(null);
	let adding = $state(false);
	let editingCard = $state<string | null>(null);
	let confirmDelete = $state<string | null>(null);
	let addNeed = $state('');

	function edit() {
		if (!unit) return;
		f = { title: unit.title, summary: unit.summary, objectives: unit.objectives.join('\n'), module: unit.module, estMinutes: unit.estMinutes, weight: unit.weight };
		editing = true;
	}

	async function save(e: SubmitEvent) {
		e.preventDefault();
		if (!unit || !f.title.trim()) return;
		saving = true;
		error = null;
		try {
			const u = await api.patchUnit(unit.id, {
				title: f.title.trim(),
				summary: f.summary.trim(),
				objectives: f.objectives
					.split('\n')
					.map((s) => s.trim())
					.filter(Boolean),
				module: f.module.trim(),
				estMinutes: Math.max(5, Math.round(f.estMinutes)),
				weight: f.weight
			});
			const i = g.units.findIndex((x) => x.id === u.id);
			if (i >= 0) g.units[i] = u;
			editing = false;
		} catch (err) {
			error = message(err);
		} finally {
			saving = false;
		}
	}

	async function addPrereq() {
		const from = addNeed;
		addNeed = '';
		if (!from) return;
		g.prereqs.push({ from, to: unitId });
		try {
			await api.addPrereq({ from, to: unitId });
		} catch (err) {
			const i = g.prereqs.findIndex((p) => p.from === from && p.to === unitId);
			if (i >= 0) g.prereqs.splice(i, 1);
			ui.say(message(err));
		}
	}
	async function removePrereq(from: string) {
		const i = g.prereqs.findIndex((p) => p.from === from && p.to === unitId);
		if (i < 0) return;
		const [p] = g.prereqs.splice(i, 1);
		try {
			await api.removePrereq(p);
		} catch (err) {
			g.prereqs.push(p);
			ui.say(`Couldn’t remove it: ${message(err)}`);
		}
	}

	async function suspend(c: Card) {
		const before = c.suspended;
		c.suspended = !before;
		try {
			await api.patchCard(c.id, { suspended: !before });
		} catch (err) {
			c.suspended = before;
			ui.say(`Couldn’t change it: ${message(err)}`);
		}
	}
	async function removeCard(c: Card) {
		const list = cards.value;
		if (!list) return;
		const i = list.findIndex((x) => x.id === c.id);
		list.splice(i, 1);
		confirmDelete = null;
		try {
			await api.deleteCard(c.id);
		} catch (err) {
			list.splice(i, 0, c);
			ui.say(`Couldn’t delete it: ${message(err)}`);
		}
	}
	let deletingUnit = $state(false);
	async function removeUnit() {
		if (!unit) return;
		try {
			await api.deleteUnit(unit.id);
			onclose();
			void store.graph.load();
		} catch (err) {
			ui.say(`Couldn’t delete the unit: ${message(err)}`);
		}
	}

	const title = (id: string) => g.units.find((u) => u.id === id)?.title ?? 'Unit';
	const cardState = (c: Card) =>
		c.suspended ? 'suspended' : c.leech ? 'keeps slipping' : c.memory.phase === 'new' ? 'new' : c.memory.due <= Date.now() ? 'due now' : `back ${until(c.memory.due)}`;
	const sourceName = (id: string) => g.sources.find((s) => s.id === id)?.name ?? 'Source';
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<aside
	class="drawer dx-pane dx-raised"
	aria-label={unit ? `Unit: ${unit.title}` : 'Unit'}
	transition:dissolve={{ duration: 180 }}
	onkeydown={(e) => e.key === 'Escape' && !editing && onclose()}
>
	{#if !unit}
		<p class="pad dx-soft">This unit was removed.</p>
	{:else}
		<header class="head">
			<div class="row">
				{#if st}
					<span class="dx-chip status {st.status}" title={STATUS_ABOUT[st.status]}>
						{#if st.status === 'locked'}<Lock size={11} aria-hidden="true" />{/if}{STATUS_WORD[st.status]}
					</span>
				{/if}
				<span class="dx-label">{unit.module || 'No module'} · {minutes(unit.estMinutes)} · {['', 'minor', 'important', 'central'][unit.weight] ?? ''} on the exam</span>
				<span class="grow"></span>
				{#if !editing}<button type="button" class="dx-icon" aria-label="Edit this unit" title="Edit" onclick={edit}><Pencil /></button>{/if}
				<button type="button" class="dx-icon" aria-label="Close" title="Close (Esc)" onclick={onclose}><X /></button>
			</div>
			{#if !editing}<h2 class="dx-title">{unit.title}</h2>{/if}
		</header>

		<div class="scroll">
			{#if editing}
				<form class="edit" onsubmit={save}>
					<label class="dx-field"><span class="dx-label">Title</span><input class="dx-input" bind:value={f.title} required /></label>
					<label class="dx-field"><span class="dx-label">Summary</span><textarea class="dx-textarea" bind:value={f.summary} rows="3"></textarea></label>
					<label class="dx-field"
						><span class="dx-label">Objectives, one per line</span><textarea class="dx-textarea" bind:value={f.objectives} rows="4" placeholder="By the end you can…"></textarea></label
					>
					<div class="three">
						<label class="dx-field"><span class="dx-label">Module</span><input class="dx-input" bind:value={f.module} /></label>
						<label class="dx-field"><span class="dx-label">Minutes to learn</span><input class="dx-input num" type="number" min="5" max="600" step="5" bind:value={f.estMinutes} /></label>
					</div>
					<div class="dx-field">
						<span class="dx-label">Exam weight</span>
						<Segmented
							options={[
								{ value: '1', label: 'Minor' },
								{ value: '2', label: 'Important' },
								{ value: '3', label: 'Central' }
							]}
							value={String(f.weight) as '1' | '2' | '3'}
							onchange={(v) => (f.weight = Number(v))}
							label="Exam weight"
						/>
					</div>
					{#if error}<div class="dx-error" role="alert"><span>Didn’t save: {error}</span><button type="submit" class="dx-link">Try again</button></div>{/if}
					<footer class="end">
						<Button variant="quiet" onclick={() => (editing = false)}>Cancel</Button>
						<Button variant="secondary" type="submit" busy={saving}>Save</Button>
					</footer>
				</form>
			{:else}
				{#if unit.summary}<div class="summary"><Markdown text={unit.summary} /></div>{/if}
				{#if unit.objectives.length}
					<section>
						<h3 class="dx-label">By the end you can</h3>
						<ul class="objectives">
							{#each unit.objectives as o, i (i)}<li><Markdown text={o} inline /></li>{/each}
						</ul>
					</section>
				{/if}
			{/if}

			{#if prior && unit.prior}
				<section class="prior {unit.prior.level}" aria-labelledby="prior-head">
					<h3 id="prior-head" class="dx-label">What you already knew</h3>
					<p>{prior.text}</p>
					{#if prior.objectives.length}
						<ul class="objectives">
							{#each prior.objectives as o, i (i)}<li><Markdown text={o} inline /></li>{/each}
						</ul>
					{/if}
					{#if !proven}
						<div class="change" aria-busy={priorBusy || undefined}>
							<Segmented options={LEVELS} value={unit.prior.level} onchange={setPrior} label="What you know of this unit" />
						</div>
					{/if}
				</section>
			{/if}

			{#if planned}
				<section class="planned" aria-labelledby="planned-head">
					<h3 id="planned-head" class="dx-label">Before the exam</h3>
					<p><strong>{planned.head}.</strong> {planned.text}</p>
					<UnitFlags {store} {unitId} />
				</section>
			{/if}

			{#if st}
				<section class="stats">
					<div class="stat">
						<span class="dx-label">Mastery</span>
						<Meter value={st.mastery} color={st.status === 'fading' ? ink.a2 : undefined} label={`Mastery ${pct(st.mastery)}`} />
						<span class="dx-soft small">{pct(st.mastery)}{st.bestCheckpoint !== null ? ` · best checkpoint ${pct(st.bestCheckpoint)}` : ' · no checkpoint yet'}</span>
					</div>
					<div class="stat">
						<span class="dx-label">Recall now</span>
						<span>{recallWords(st.recall)}{st.recall !== null ? ` (${pct(st.recall)})` : ''}</span>
					</div>
					{#if exam}
						<div class="stat">
							<span class="dx-label">On exam day, without review</span>
							<span>{recallWords(st.recallAtExam)}{st.recallAtExam !== null ? ` (${pct(st.recallAtExam)})` : ''}</span>
						</div>
					{/if}
				</section>
			{/if}

			<section class="actions">
				<Button variant="secondary" disabled={agentOff} onclick={() => learnWithTutor(store, unitId)} title={agentOff ? 'The agents are off' : 'Learn it with the tutor'}>
					{#snippet icon()}<GraduationCap />{/snippet}
					Learn with tutor
				</Button>
				<Button variant="secondary" disabled={agentOff} onclick={() => newQuiz(store, 'checkpoint', [unitId])}>Checkpoint quiz</Button>
				<Button variant="quiet" disabled={agentOff} onclick={() => newQuiz(store, 'pretest', [unitId])}>Pretest</Button>
				<Button variant="quiet" disabled={agentOff} onclick={() => newQuiz(store, 'placement', [unitId])}>I already know this</Button>
				<Button variant="quiet" disabled={!st?.cardsTotal} onclick={() => reviewUnits(store.id, [unitId, ...ancestors(g.prereqs, unitId)], true)}>Review this branch</Button>
				<Button variant="quiet" onclick={() => newQuiz(store, 'practice', [unitId])} disabled={agentOff}>Practice</Button>
				<Button variant="quiet" onclick={() => (branch.length ? (checking = !checking) : check([unitId]))} aria-expanded={branch.length ? checking : undefined}>
					{#snippet icon()}<ScanSearch />{/snippet}
					Check what I still know
				</Button>
				{#if checking}
					<div class="scope dx-pane" transition:dissolve={{ duration: 140 }}>
						<span class="dx-label">Check</span>
						<button type="button" class="dx-link" onclick={() => check([unitId])}>Just this unit</button>
						<button type="button" class="dx-link" onclick={() => check([unitId, ...branch])}>This unit and the {branch.length} {branch.length === 1 ? 'unit' : 'units'} it builds on</button>
					</div>
				{/if}
			</section>

			<section>
				<h3 class="dx-label">Needs first</h3>
				{#if st?.blockedBy.length}<p class="dx-hint">Still waiting on {st.blockedBy.map(title).join(', ')}.</p>{/if}
				<ul class="links">
					{#each needs as id (id)}
						<li>
							<button type="button" class="dx-link" onclick={() => onopen(id)}>{title(id)}</button>
							{#if st?.blockedBy.includes(id)}<span class="dx-label">not mastered yet</span>{/if}
							<button type="button" class="dx-icon small" aria-label={`Remove ${title(id)} as a prerequisite`} onclick={() => removePrereq(id)}><X /></button>
						</li>
					{:else}
						<li class="dx-hint">Nothing. It can be learned first.</li>
					{/each}
				</ul>
				<select class="dx-select" bind:value={addNeed} onchange={addPrereq} aria-label="Add a prerequisite">
					<option value="">Add a prerequisite…</option>
					{#each g.units.filter((u) => u.id !== unitId && !needs.includes(u.id)) as u (u.id)}<option value={u.id}>{u.title}</option>{/each}
				</select>
				{#if unlocks.length}
					<p class="dx-hint">Unlocks {unlocks.map(title).join(', ')}.</p>
				{/if}
			</section>

			{#if unit.sourceRefs.length}
				<section>
					<h3 class="dx-label">Where it’s taught</h3>
					<ul class="links">
						{#each unit.sourceRefs as r, i (i)}
							<li>
								<a href={api.sourceUrl(r.sourceId)} target="_blank" rel="noreferrer">{sourceName(r.sourceId)} <ExternalLink size={11} aria-hidden="true" /></a>
								<span class="dx-soft small">{r.locator}</span>
							</li>
						{/each}
					</ul>
				</section>
			{/if}

			<section>
				<div class="row">
					<h3 class="dx-label">Cards{cards.value ? ` · ${cards.value.length}` : ''}</h3>
					<span class="grow"></span>
					{#if !adding}<Button variant="quiet" onclick={() => (adding = true)}>{#snippet icon()}<Plus />{/snippet}Add a card</Button>{/if}
				</div>
				{#if adding}
					<div class="editor dx-pane"><CardEditor {store} {unitId} sourceLocator={unit.sourceRefs[0]?.locator ?? ''} onsaved={() => (adding = false)} oncancel={() => (adding = false)} /></div>
				{/if}
				{#if cards.error && !cards.value}
					<div class="dx-error" role="alert"><span>Couldn’t load the cards: {cards.error}</span><button type="button" class="dx-link" onclick={() => cards.load()}>Try again</button></div>
				{:else if !cards.value}
					<Loader kind="breathe" size={14} label="Loading cards" />
				{:else}
					<ul class="cards">
						{#each cards.value as c (c.id)}
							<li class:off={c.suspended}>
								{#if editingCard === c.id}
									<CardEditor {store} card={c} onsaved={() => (editingCard = null)} oncancel={() => (editingCard = null)} />
								{:else}
									<div class="front"><Markdown text={c.kind === 'cloze' ? clozeHide(c.front) : c.front} /></div>
									<div class="meta">
										<span class="dx-chip">{c.kind}</span>
										<span class="dx-label">{cardState(c)}</span>
										<span class="grow"></span>
										<button type="button" class="dx-link" onclick={() => (editingCard = c.id)}>Edit</button>
										<button type="button" class="dx-link" onclick={() => suspend(c)}>{c.suspended ? 'Resume' : 'Suspend'}</button>
										{#if confirmDelete === c.id}
											<button type="button" class="dx-link warn" onclick={() => removeCard(c)}>Delete it</button>
										{:else}
											<button type="button" class="dx-link" onclick={() => (confirmDelete = c.id)}>Delete</button>
										{/if}
									</div>
								{/if}
							</li>
						{:else}
							<li class="dx-hint">No cards yet. The tutor writes them as you learn, or add your own.</li>
						{/each}
					</ul>
				{/if}
			</section>

			<section class="danger">
				{#if deletingUnit}
					<p class="dx-hint">Its cards and links go too. Chats stay.</p>
					<div class="row">
						<Button variant="quiet" onclick={() => (deletingUnit = false)}>Keep it</Button>
						<Button variant="secondary" onclick={removeUnit}>Delete this unit</Button>
					</div>
				{:else}
					<button type="button" class="dx-link" onclick={() => (deletingUnit = true)}>Delete this unit…</button>
				{/if}
			</section>
		</div>
	{/if}
</aside>

<style>
	.drawer {
		position: absolute;
		inset-block: 8px;
		inset-inline-end: 8px;
		inline-size: min(440px, calc(100% - 16px));
		display: grid;
		grid-template-rows: auto minmax(0, 1fr);
		z-index: 5;
	}
	.pad {
		padding: 20px;
	}
	.head {
		display: grid;
		gap: 8px;
		padding: 10px 10px 14px 18px;
		border-block-end: 1px solid var(--dx-line);
	}
	.row {
		display: flex;
		align-items: center;
		gap: 8px;
		flex-wrap: wrap;
	}
	.grow {
		flex: 1;
	}
	.head .dx-title {
		font-size: 24px;
		padding-inline-end: 12px;
	}
	.status.mastered {
		color: var(--dx-accent-ink);
		border-color: var(--dx-accent);
	}
	.status.fading {
		color: var(--dx-a2);
		border-color: var(--dx-a2);
	}
	.status.learning {
		color: var(--dx-a3);
		border-color: var(--dx-a3);
	}
	.scroll {
		overflow: auto;
		padding: 16px 18px 24px;
		display: grid;
		gap: 22px;
		align-content: start;
	}
	section {
		display: grid;
		gap: 8px;
	}
	h3 {
		font-weight: 400;
	}
	.summary {
		font-size: 14.5px;
		color: var(--dx-ink-2);
	}
	.objectives {
		margin: 0;
		padding-inline-start: 1.1em;
		display: grid;
		gap: 4px;
		font-size: 14px;
	}
	.planned {
		padding: 12px;
		border: 1px solid var(--dx-line-2);
		font-size: 14px;
		color: var(--dx-ink-2);
	}
	.planned strong {
		color: var(--dx-ink);
		font-weight: 600;
	}
	.prior {
		padding: 12px;
		border: 1px solid var(--dx-line-2);
		font-size: 14px;
	}
	.prior.known {
		border-style: dashed;
		border-color: var(--dx-accent);
	}
	.prior.partial {
		border-color: var(--dx-a3);
	}
	.change[aria-busy='true'] {
		opacity: 0.6;
		pointer-events: none;
	}
	.scope {
		flex-basis: 100%;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 16px;
		padding: 10px 12px;
	}
	.stats {
		grid-template-columns: 1fr 1fr;
		gap: 14px 18px;
		padding: 12px;
		border: 1px solid var(--dx-line);
		background: var(--dx-sunk);
	}
	.stat {
		display: grid;
		gap: 4px;
		font-size: 13.5px;
	}
	.stat:first-child {
		grid-column: 1 / -1;
	}
	.small {
		font-size: 12.5px;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.links {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 2px;
	}
	.links li {
		display: flex;
		align-items: center;
		gap: 10px;
		flex-wrap: wrap;
		min-block-size: 28px;
	}
	.links a {
		display: inline-flex;
		align-items: center;
		gap: 4px;
	}
	.dx-icon.small {
		inline-size: 24px;
		block-size: 24px;
		margin-inline-start: auto;
	}
	.cards {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 6px;
	}
	.cards li {
		display: grid;
		gap: 6px;
		padding: 10px 12px;
		border: 1px solid var(--dx-line);
		background: var(--dx-pane-solid);
	}
	.cards li.off {
		opacity: 0.6;
	}
	.cards li.dx-hint {
		border-style: dashed;
		background: none;
	}
	.front {
		font-size: 14px;
	}
	.meta {
		display: flex;
		align-items: center;
		gap: 10px;
		flex-wrap: wrap;
	}
	.warn {
		color: var(--dx-a2);
	}
	.editor {
		padding: 12px;
	}
	.edit {
		display: grid;
		gap: 12px;
	}
	.three {
		display: grid;
		grid-template-columns: 1.4fr 1fr;
		gap: 10px;
	}
	.end {
		display: flex;
		justify-content: flex-end;
		gap: 8px;
	}
	.danger {
		padding-block-start: 10px;
		border-block-start: 1px solid var(--dx-line);
	}
	@media (max-width: 760px) {
		.drawer {
			position: fixed;
			inset: 0;
			inline-size: 100%;
			z-index: 45;
			border: 0;
		}
	}
</style>
