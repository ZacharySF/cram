<script lang="ts">
	import { goto } from '$app/navigation';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import GraduationCap from '@lucide/svelte/icons/graduation-cap';
	import Layers from '@lucide/svelte/icons/layers';
	import Lock from '@lucide/svelte/icons/lock';
	import ScanSearch from '@lucide/svelte/icons/scan-search';
	import BadgeCheck from '@lucide/svelte/icons/badge-check';
	import Flag from '@lucide/svelte/icons/flag';
	import PencilLine from '@lucide/svelte/icons/pencil-line';
	import Lightbulb from '@lucide/svelte/icons/lightbulb';
	import Repeat from '@lucide/svelte/icons/repeat';
	import BookOpen from '@lucide/svelte/icons/book-open';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Waypoints from '@lucide/svelte/icons/waypoints';
	import Plus from '@lucide/svelte/icons/plus';
	import LifeBuoy from '@lucide/svelte/icons/life-buoy';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import Route from '@lucide/svelte/icons/route';
	import Button from '#lib/dx/Button.svelte';
	import Meter from '#lib/dx/Meter.svelte';
	import Segmented from '#lib/dx/Segmented.svelte';
	import Sheet from '#lib/dx/Sheet.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import Markdown from '#lib/components/Markdown.svelte';
	import UnitFlags from '#lib/components/crunch/UnitFlags.svelte';
	import { api } from '#lib/api/client.ts';
	import { live, message, type CourseStore } from '#lib/api/events.svelte.ts';
	import type { Familiarity, UnitStatus } from '#lib/api/bindings.ts';
	import { learnWithTutor, newQuiz, reviewUnits, startPriming } from '#lib/actions.ts';
	import { ancestors, DEPTH_ABOUT, DEPTH_LABEL, STATUS_ABOUT, STATUS_WORD } from '#lib/model.ts';
	import { minutes, pct, recallWords } from '#lib/format.ts';
	import { LEVELS, priorWords } from '#lib/priming.ts';
	import { studies } from '#lib/options.ts';
	import { ui } from '#lib/ui.svelte.ts';
	import UnitMenu, { type MenuItem } from './UnitMenu.svelte';
	import UnitCards from './UnitCards.svelte';
	import UnitForm from './UnitForm.svelte';
	import UnitLinks from './UnitLinks.svelte';
	import SourceMark from './SourceMark.svelte';
	import UnitNotes from './UnitNotes.svelte';
	import UnitOutline from './UnitOutline.svelte';
	import UnitMistakes from './UnitMistakes.svelte';
	import { parseNotes, type Form } from './notes.ts';
	import Staircase from '#lib/components/levels/Staircase.svelte';
	import { aboutLine, recallNote, unitHref } from './unit.ts';

	/**
	 * A unit's own page. The head names it, says where it stands and offers Review (its due cards) and Learn. Under it,
	 * an outline (its notes' parts, its cards, its goals ticked as the notes cover them) beside what it covers, its notes
	 * (`#notes`) and its cards (`#cards`); on the right your recall, what you knew before, what the plan does with it
	 * before the exam, its sources with where in each, and its place on the map. Study holds every other way to learn,
	 * check or prove it; Edit changes the unit itself (details, needs and unlocks, a new card, the struggling mark,
	 * delete). The route keys it on the unit, so another unit starts fresh.
	 */
	let { store, unitId }: { store: CourseStore; unitId: string } = $props();
	const hid = $props.id();

	const g = $derived(store.graph.value!);
	const unit = $derived(g.units.find((u) => u.id === unitId));
	const st = $derived(g.states.find((s) => s.unitId === unitId));
	const status = $derived<UnitStatus>(st?.status ?? 'ready');
	const blockers = $derived(st?.blockedBy ?? []);
	const agentOff = $derived(live.agent.value?.available === false);
	const exam = $derived(g.course.examAt !== null);
	const quick = $derived(g.course.quick ?? false);
	const opts = $derived(studies(g.course));
	// what you knew before, and checking or proving it: not on a quick cram, nor with the pretest off
	const placing = $derived(!quick && opts.pretest);
	const proven = $derived(!!unit && (unit.testedOut || unit.masteredAt !== null));
	const knewIt = $derived(placing && !proven && unit?.prior?.level === 'known');
	const prior = $derived(unit ? priorWords(unit) : null);
	const branch = $derived(ancestors(g.prereqs, unitId));
	const needs = $derived(g.prereqs.filter((p) => p.to === unitId).map((p) => p.from));
	const unlocks = $derived(g.prereqs.filter((p) => p.from === unitId).map((p) => p.to));
	// a lesson on it was started: Learn goes back to it
	const tutorChat = $derived(g.chats.some((c) => c.role === 'tutor' && c.parentId === null && c.unitIds.includes(unitId)));
	const started = $derived(status === 'learning' || tutorChat);
	const refs = $derived((unit?.sourceRefs ?? []).map((r) => ({ ...r, source: g.sources.find((s) => s.id === r.sourceId) })));
	const target = $derived(g.course.settings.targetRetention);

	// ── its notes: the form read last is kept for every unit ──
	const FORM_KEY = 'cram.notes.form';
	const FORMS: readonly string[] = ['detailed', 'summary', 'interactive'];
	let form = $state<Form>((() => {
		const v = localStorage.getItem(FORM_KEY);
		return v && FORMS.includes(v) ? (v as Form) : 'detailed';
	})());
	$effect(() => localStorage.setItem(FORM_KEY, form));
	const notesRes = $derived(store.notesOf(unitId));
	const notes = $derived(notesRes.value);
	const text = $derived(notes ? (form === 'summary' ? notes.summary : notes.detailed) : '');
	const parsed = $derived(text ? parseNotes(text) : null);
	// the outline lists the Detailed parts whichever form shows: Summary keeps their headings
	const outlined = $derived.by(() => {
		if (!notes?.detailed) return null;
		const p = parseNotes(form === 'summary' && notes.summary ? notes.summary : notes.detailed);
		return p.ok ? p.notes : null;
	});
	// as many as the cards list under the notes shows
	const cardList = $derived(store.cardsOf(unitId));
	const cardCount = $derived(opts.flashcards ? (cardList.value?.length ?? st?.cardsTotal ?? 0) : null);

	const title = (id: string) => g.units.find((u) => u.id === id)?.title ?? 'Unit';
	const mapHref = $derived(`/c/${store.id}?from=${encodeURIComponent(unitId)}`);
	const TONE: Record<UnitStatus, string> = {
		locked: 'var(--dx-ink-3)',
		ready: 'var(--dx-accent-ink)',
		learning: 'var(--dx-a3)',
		mastered: 'var(--dx-accent-ink)',
		fading: 'var(--dx-a2)'
	};

	// ── the head's two steps ──
	const due = $derived(st?.cardsDue ?? 0);
	function review() {
		if (due) reviewUnits(store.id, [unitId]);
		else reviewUnits(store.id, [unitId, ...branch], true);
	}

	// ── Study: every other way, in the order you'd reach for them ──
	/** Find what you know runs beside the map, so the map colours in as you answer. */
	async function check(ids: string[]) {
		await goto(mapHref);
		await startPriming(store, ids);
	}
	const study = $derived.by((): MenuItem[] => {
		const agents = agentOff ? 'The agents are off' : undefined;
		const out: MenuItem[] = [
			{ key: 'path', label: 'Notes → Quiz → Fix → Level', about: 'Work through it one screen at a time.', icon: Route, run: () => void goto(`${unitHref(store.id, unitId)}/path`) }
		];
		// a quick cram is one thing gone over with the tutor: nothing to place or prove
		if (placing) {
			out.push({ key: 'check', label: 'Check what I still know', about: 'A few quick questions; the map colours in what you know.', icon: ScanSearch, run: () => void check([unitId]) });
			if (branch.length)
				out.push({
					key: 'check-branch',
					label: 'Check it with what it builds on',
					about: `This unit and the ${branch.length} ${branch.length === 1 ? 'unit' : 'units'} under it.`,
					icon: ScanSearch,
					run: () => void check([unitId, ...branch])
				});
		}
		if (!proven && placing) out.push({ key: 'prove', label: 'Prove it', about: 'Already know it? Pass a short quiz and it counts as mastered.', icon: BadgeCheck, run: () => newQuiz(store, 'placement', [unitId]), off: agents });
		if (!proven)
			out.push({
				key: 'checkpoint',
				label: quick ? 'Check yourself' : 'Checkpoint quiz',
				about: quick ? 'A short quiz on it; passing marks it learned.' : 'Passing masters it and opens what it unlocks.',
				icon: Flag,
				run: () => newQuiz(store, 'checkpoint', [unitId]),
				off: agents
			});
		out.push({ key: 'practice', label: 'Practice quiz', about: 'Questions on it whenever you like.', icon: PencilLine, run: () => newQuiz(store, 'practice', [unitId]), off: agents });
		if (!started && !proven && placing)
			out.push({ key: 'pretest', label: 'Pretest', about: 'Before the lesson: shows what to look out for. The score doesn’t count.', icon: Lightbulb, run: () => newQuiz(store, 'pretest', [unitId]), off: agents });
		if (opts.flashcards)
			out.push({
				key: 'review-all',
				label: 'Review all its cards',
				about: branch.length ? 'Its cards and those of what it builds on, ready or not.' : 'Its cards, ready or not.',
				icon: Repeat,
				run: () => reviewUnits(store.id, [unitId, ...branch], true),
				off: st?.cardsTotal ? undefined : 'No cards yet',
				rule: true
			});
		return out;
	});

	// ── Edit: the unit itself ──
	let editing = $state(false);
	let linking = $state(false);
	let adding = $state(false);
	let deleting = $state(false);
	const edits = $derived.by((): MenuItem[] => {
		if (!unit) return [];
		return [
			{ key: 'details', label: 'Edit details', about: 'Title, summary, objectives, module, time, weight.', icon: Pencil, run: () => (editing = true) },
			...(g.units.length > 1 ? [{ key: 'links', label: 'Needs and unlocks', about: 'Its place on the map.', icon: Waypoints, run: () => (linking = true) }] : []),
			...(opts.flashcards ? [{ key: 'card', label: 'Add a card', icon: Plus, run: () => (adding = true) }] : []),
			{
				key: 'struggling',
				label: 'I’m struggling with this',
				about: unit.struggling ? 'The plan teaches it earlier and the tutor starts here. Turn it off once it clicks.' : 'The plan teaches it earlier, and the tutor starts here.',
				icon: LifeBuoy,
				checked: unit.struggling,
				off: struggleBusy ? 'Saving…' : undefined,
				run: () => void setStruggling(!unit.struggling),
				rule: true
			},
			{ key: 'delete', label: 'Delete this unit…', icon: Trash2, run: () => (deleting = true), warn: true, rule: true }
		];
	});

	// "I'm struggling with this" on the whole unit: the plan teaches it earlier and the tutor starts here; off clears it
	let struggleBusy = $state(false);
	async function setStruggling(on: boolean) {
		if (!unit) return;
		struggleBusy = true;
		try {
			const u = await api.setStruggling(unit.id, { struggling: on });
			const i = g.units.findIndex((x) => x.id === u.id);
			if (i >= 0) g.units[i] = u;
			void store.plan.load();
		} catch (err) {
			ui.say(`Couldn’t change it: ${message(err)}`);
		} finally {
			struggleBusy = false;
		}
	}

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

	let removing = $state(false);
	async function removeUnit() {
		if (!unit) return;
		removing = true;
		try {
			await api.deleteUnit(unit.id);
			deleting = false;
			await goto(`/c/${store.id}`);
			void store.graph.load();
		} catch (err) {
			ui.say(`Couldn’t delete the unit: ${message(err)}`);
		} finally {
			removing = false;
		}
	}

	// what the plan does with this unit before the exam: its depth, skipped, or left out
	const planned = $derived.by(() => {
		const units = store.plan.value?.units;
		if (!exam || !units || !unit) return null;
		if (unit.flag === 'excluded') return { head: 'Not on your exam', text: 'Left out of the plan and the cram sheet.' };
		const c = units.find((u) => u.unitId === unitId);
		const fresh = opts.flashcards ? '; its cards keep it fresh.' : '.';
		if (!c) return { head: 'Not planned', text: proven ? `Mastered${fresh}` : `You already know it${fresh}` };
		if (!c.depth) return { head: 'Skipped for now', text: 'Not enough time before the exam. Must cover puts it in.' };
		const refresh = c.refreshers.length ? ` Starts with a short refresher on ${c.refreshers.map(title).join(', ')}.` : '';
		return { head: `${DEPTH_LABEL[c.depth]}, about ${minutes(c.minutes)}`, text: `${DEPTH_ABOUT[c.depth]}${refresh}` };
	});
</script>

{#snippet unitLinks(ids: string[], waitingOn: string[] = [])}
	{#each ids as id, i (id)}{i > 0 ? (i === ids.length - 1 ? ' and ' : ', ') : ''}<a href={unitHref(store.id, id)} class:waiting={waitingOn.includes(id)} title={waitingOn.includes(id) ? 'Not mastered yet' : undefined}>{title(id)}</a>{/each}
{/snippet}

<section class="screen dx-pane" aria-label={unit ? `Unit: ${unit.title}` : 'Unit'}>
	<div class="top">
		<a class="back dx-soft" href={mapHref}><ArrowLeft aria-hidden="true" />Map</a>
		{#if unit}
			<span class="tools">
				<UnitMenu label="Study" icon={BookOpen} items={study} />
				<UnitMenu label="Edit" icon={Pencil} items={edits} />
			</span>
		{/if}
	</div>

	{#if !unit}
		<div class="gone">
			<h1 class="dx-title">This unit was removed</h1>
			<p class="dx-soft">It isn’t on the map any more. <a href={`/c/${store.id}`}>Back to the map</a></p>
		</div>
	{:else}
		<header class="hero">
			<div class="words">
				<span class="chips">
					<span class="dx-chip" style:--tone={TONE[status]} title={STATUS_ABOUT[status]}>
						{#if status === 'locked'}<Lock size={11} aria-hidden="true" />{:else}<span class="dx-dot" aria-hidden="true"></span>{/if}{STATUS_WORD[status]}
					</span>
					{#if knewIt}<span class="dx-chip" style:--tone="var(--dx-accent-ink)" title="You said you know it; Prove it confirms it">knew it</span>{/if}
					{#if unit.struggling}
						<span class="dx-chip" style:--tone="var(--dx-a2)" title="You said this one is hard for you: the plan teaches it earlier and the tutor starts here"
							><span class="dx-dot" aria-hidden="true"></span>struggling</span
						>
					{/if}
				</span>
				<h1 class="dx-title name">{unit.title}</h1>
				<span class="dx-faint line">{aboutLine(unit, quick)}</span>
			</div>
			<div class="go">
				{#if opts.flashcards}
					<Button size="lg" disabled={!st?.cardsTotal} title={st?.cardsTotal ? (due ? 'Its cards ready to review' : 'Its cards, ready or not') : 'No cards yet'} onclick={review}>
						{#snippet icon()}<Layers />{/snippet}
						{due ? 'Review · ready' : 'Review'}
					</Button>
				{/if}
				{#if knewIt}
					<!-- you said you know it: proving it is the step, the lesson the other way -->
					<Button variant="primary" size="lg" disabled={agentOff} title={agentOff ? 'The agents are off' : 'Pass a short quiz and it counts as mastered'} onclick={() => newQuiz(store, 'placement', [unitId])}>
						{#snippet icon()}<BadgeCheck />{/snippet}
						Prove it
					</Button>
				{/if}
				<Button
					variant={knewIt ? 'secondary' : 'primary'}
					size="lg"
					disabled={agentOff && !tutorChat}
					title={agentOff && !tutorChat ? 'The agents are off' : tutorChat ? 'Back to your lesson on it, in the dock' : 'A lesson in the dock, at your pace'}
					onclick={() => void learnWithTutor(store, unitId)}
				>
					{#snippet icon()}<GraduationCap />{/snippet}
					{tutorChat ? 'Continue' : 'Learn'}
				</Button>
			</div>
		</header>
		<Staircase {store} unitId={unit.id} />

		<div class="cols">
			<UnitOutline notes={outlined} goals={unit.objectives} covered={notes?.check?.covered ?? null} cards={cardCount} read={notes?.check?.read ?? []} />
			<div class="main">
				{#if status === 'locked' && blockers.length}
					<section class="why" aria-labelledby={`${hid}-why`}>
						<p id={`${hid}-why`}><Lock size={13} aria-hidden="true" /><strong>Locked until you master {@render unitLinks(blockers)}.</strong></p>
						<p class="dx-soft">
							Pass {blockers.length === 1 ? 'its' : 'their'} checkpoint to open it{#if placing}, or Prove it if you already know {blockers.length === 1 ? 'it' : 'them'}{/if}.{#if g.course.settings.gating === 'auto' && exam}
								If time gets short before the exam, it opens on its own with a quick refresher first.{/if}
						</p>
					</section>
				{:else if blockers.length && !proven}
					<p class="dx-hint">
						Open early: {@render unitLinks(blockers)}
						{blockers.length === 1 ? 'isn’t' : 'aren’t'} mastered yet{g.course.settings.gating === 'soft' ? ', so it may help to learn first.' : ', so the lesson starts with a quick refresher.'}
					</p>
				{/if}

				{#if unit.summary}
					<div class="summary"><Markdown text={unit.summary} /></div>
				{:else if !unit.objectives.length}
					<p class="dx-hint">Nothing written yet. <button type="button" class="dx-link" onclick={() => (editing = true)}>Add a summary</button></p>
				{/if}

				<UnitNotes {store} {unitId} {notes} {parsed} bind:form {agentOff} />

				{#if opts.flashcards}<div id="cards" class="anchor"><UnitCards {store} {unit} bind:adding /></div>{/if}
			</div>

			<aside class="side">
				{#if opts.flashcards}
					<section class="recall" aria-labelledby={`${hid}-recall`}>
						<h2 id={`${hid}-recall`} class="dx-label">Your recall</h2>
						<div class="figure-row">
							<span class="dx-figure">{st?.recall != null ? pct(st.recall) : '–'}</span>
							<span class="dx-soft">{recallWords(st?.recall)}</span>
						</div>
						<Meter
							value={st?.recall ?? 0}
							mark={target}
							color={status === 'fading' ? ink.a2 : undefined}
							label={`Recall ${st?.recall != null ? pct(st.recall) : 'not measured yet'}, target ${pct(target)}`}
						/>
						<p class="dx-faint small">{recallNote(st, exam)}</p>
					</section>
				{/if}

				<UnitMistakes {store} {unitId} />

				{#if placing}
					<section class="block prior {unit.prior?.level ?? 'none'}" aria-labelledby={`${hid}-prior`}>
						<h2 id={`${hid}-prior`} class="dx-label">What you knew before</h2>
						{#if prior}
							<p class="small dx-soft">{prior.text}</p>
							{#if prior.objectives.length}
								<ul class="missed small">
									{#each prior.objectives as o, i (i)}<li><Markdown text={o} inline /></li>{/each}
								</ul>
							{/if}
						{:else}
							<p class="small dx-soft">Not checked yet. <button type="button" class="dx-link" onclick={() => void check([unitId])}>Find what you know</button> asks a few questions about it.</p>
						{/if}
						{#if unit.prior && !proven}
							<div class="change" aria-busy={priorBusy || undefined}>
								<Segmented options={LEVELS} value={unit.prior.level} onchange={setPrior} label="What you know of this unit" />
							</div>
						{/if}
					</section>
				{/if}

				{#if planned}
					<section class="block" aria-labelledby={`${hid}-planned`}>
						<h2 id={`${hid}-planned`} class="dx-label">Before the exam</h2>
						<p class="small dx-soft"><b>{planned.head}.</b> {planned.text}</p>
						<UnitFlags {store} {unitId} />
					</section>
				{/if}

				<section class="block" aria-labelledby={`${hid}-sources`}>
					<h2 id={`${hid}-sources`} class="dx-label">Sources</h2>
					{#if refs.length}
						<ul class="refs">
							{#each refs as r, i (i)}
								<li>
									<a class="ref dx-dith" href={api.sourceUrl(r.sourceId)} target="_blank" rel="noreferrer">
										<span class="icon"><SourceMark source={r.source} /></span>
										<span class="where">
											<span class="src">{r.source?.name ?? 'A removed source'}</span>
											{#if r.locator}<span class="dx-faint small">{r.locator}</span>{/if}
										</span>
									</a>
								</li>
							{/each}
						</ul>
					{:else}
						<p class="small dx-faint">No sources linked to it.</p>
					{/if}
				</section>

				{#if g.units.length > 1}
					<section class="block" aria-labelledby={`${hid}-map`}>
						<div class="label-row">
							<h2 id={`${hid}-map`} class="dx-label">On the map</h2>
							<button type="button" class="dx-link change-links" onclick={() => (linking = true)}>Change</button>
						</div>
						<p class="dx-soft small">
							{#if needs.length}Needs <b>{@render unitLinks(needs, blockers)}</b> first.{:else}Nothing needs to come first.{/if}
							{#if unlocks.length}Unlocks <b>{@render unitLinks(unlocks)}</b>.{:else}It unlocks nothing yet.{/if}
						</p>
					</section>
				{/if}
			</aside>
		</div>
	{/if}
</section>

{#if unit && editing}<UnitForm {store} {unit} onclose={() => (editing = false)} />{/if}

{#if unit && linking}
	<Sheet title="Needs and unlocks" about={unit.title} onclose={() => (linking = false)} width={560}>
		<UnitLinks
			{store}
			{unitId}
			onopen={(id) => {
				linking = false;
				void goto(unitHref(store.id, id));
			}}
		/>
	</Sheet>
{/if}

{#if unit && deleting}
	<Sheet title="Delete this unit?" about={unit.title} onclose={() => (deleting = false)} width={460}>
		<p class="dx-soft">Its cards and links go too. Chats stay.</p>
		{#snippet footer()}
			<Button variant="quiet" onclick={() => (deleting = false)}>Keep it</Button>
			<Button variant="secondary" busy={removing} onclick={removeUnit}>Delete this unit</Button>
		{/snippet}
	</Sheet>
{/if}

<style>
	/* sized to the room it has beside the sidebar and the dock (the route's container), not to the window */
	.screen {
		position: absolute;
		inset: 0;
		overflow: auto;
		display: grid;
		grid-template-columns: minmax(0, 1360px);
		justify-content: center;
		align-content: start;
		gap: 18px;
		padding: 22px 44px 40px;
	}
	.top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		min-block-size: var(--dx-tap);
	}
	.back {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		font-size: 14px;
	}
	.back :global(svg) {
		inline-size: 16px;
		block-size: 16px;
	}
	.tools {
		display: flex;
		gap: 6px;
	}
	.gone {
		display: grid;
		gap: 10px;
		padding-block: 40px;
	}
	.hero {
		display: flex;
		flex-wrap: wrap;
		align-items: end;
		gap: 16px 24px;
		padding-block-end: 22px;
		border-block-end: 1px solid var(--dx-line);
	}
	.words {
		flex: 1 1 320px;
		display: grid;
		justify-items: start;
		gap: 8px;
		min-inline-size: 0;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.name {
		font-size: 34px;
	}
	.line {
		font-size: 14px;
	}
	.go {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
	}
	/* the outline, then the notes and cards, then the side */
	.cols {
		display: grid;
		grid-template-columns: 200px minmax(0, 1fr) 320px;
		align-items: start;
		gap: 40px;
		padding-block-start: 6px;
	}
	.anchor {
		scroll-margin-block-start: 16px;
	}
	.main,
	.side {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-content: start;
		gap: 28px;
		min-inline-size: 0;
	}
	.block {
		display: grid;
		gap: 10px;
	}
	.summary {
		font-size: 15.5px;
		line-height: 1.6;
	}
	.why {
		display: grid;
		gap: 4px;
		padding: 12px 14px;
		border: 1px dashed var(--dx-line-3);
		font-size: 14px;
	}
	.why strong {
		font-weight: 600;
	}
	.why :global(svg) {
		vertical-align: -2px;
		margin-inline-end: 6px;
		color: var(--dx-ink-3);
	}
	.recall {
		display: grid;
		gap: 12px;
		padding: 18px 20px 20px;
		background: var(--dx-sunk);
		border: 1px solid var(--dx-line);
	}
	.figure-row {
		display: flex;
		align-items: baseline;
		gap: 12px;
	}
	.small {
		margin: 0;
		font-size: 13px;
		line-height: 1.5;
	}
	.missed {
		padding-inline-start: 1.1em;
		color: var(--dx-ink-2);
	}
	.prior.known .change,
	.prior.partial .change {
		margin-block-start: 2px;
	}
	.change[aria-busy='true'] {
		opacity: 0.6;
		pointer-events: none;
	}
	.refs {
		list-style: none;
		margin: 0 -8px;
		padding: 0;
		display: grid;
		gap: 2px;
	}
	.ref {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 5px 8px;
		border-radius: var(--dx-r);
		color: inherit;
	}
	.ref:hover {
		text-decoration: none;
	}
	.icon {
		position: relative;
		flex: none;
		inline-size: 48px;
		block-size: 36px;
		overflow: hidden;
		border: 1px solid var(--dx-line);
	}
	.where {
		display: grid;
		min-inline-size: 0;
	}
	.src {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 14px;
		color: var(--dx-ink);
	}
	.label-row {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 12px;
	}
	.change-links {
		font-size: 11px;
	}
	b {
		font-weight: 600;
		color: var(--dx-ink);
	}
	b a {
		color: var(--dx-ink);
		text-decoration: underline dotted var(--dx-line-3);
		text-underline-offset: 0.25em;
	}
	b a:hover {
		color: var(--dx-accent-ink);
	}
	a.waiting {
		text-decoration-color: var(--dx-a2);
	}
	/* the side goes under the notes, beside the outline still */
	@container (max-width: 1180px) {
		.cols {
			grid-template-columns: 180px minmax(0, 1fr);
			gap: 32px;
		}
		.side {
			grid-column: 2;
		}
		.screen {
			padding-inline: 28px;
		}
	}
	/* narrow: one column; the outline above the notes, no longer pinned */
	@container (max-width: 760px) {
		.cols {
			grid-template-columns: minmax(0, 1fr);
			gap: 28px;
		}
		.side {
			grid-column: auto;
		}
		.cols > :global(.rail) {
			position: static;
			max-block-size: none;
		}
	}
	@container (max-width: 600px) {
		.screen {
			padding: 14px 14px 32px;
		}
		.name {
			font-size: 28px;
		}
		.go {
			inline-size: 100%;
		}
		.go > :global(.btn) {
			flex: 1 1 auto;
			justify-content: center;
		}
	}
</style>
