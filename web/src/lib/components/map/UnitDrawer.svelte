<script lang="ts">
	import { untrack } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import X from '@lucide/svelte/icons/x';
	import Plus from '@lucide/svelte/icons/plus';
	import Info from '@lucide/svelte/icons/info';
	import Maximize2 from '@lucide/svelte/icons/maximize-2';
	import Minimize2 from '@lucide/svelte/icons/minimize-2';
	import Layers from '@lucide/svelte/icons/layers';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import GraduationCap from '@lucide/svelte/icons/graduation-cap';
	import Lock from '@lucide/svelte/icons/lock';
	import ScanSearch from '@lucide/svelte/icons/scan-search';
	import BadgeCheck from '@lucide/svelte/icons/badge-check';
	import Flag from '@lucide/svelte/icons/flag';
	import PencilLine from '@lucide/svelte/icons/pencil-line';
	import Repeat from '@lucide/svelte/icons/repeat';
	import Lightbulb from '@lucide/svelte/icons/lightbulb';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Button from '#lib/dx/Button.svelte';
	import Toggle from '#lib/dx/Toggle.svelte';
	import Loader from '#lib/dx/Loader.svelte';
	import Meter from '#lib/dx/Meter.svelte';
	import Segmented from '#lib/dx/Segmented.svelte';
	import Sheet from '#lib/dx/Sheet.svelte';
	import { dissolve } from '#lib/dx/dither.ts';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import Markdown from '#lib/components/Markdown.svelte';
	import CardEditor from '#lib/components/CardEditor.svelte';
	import { api } from '#lib/api/client.ts';
	import { live, message, type CourseStore } from '#lib/api/events.svelte.ts';
	import type { Card, Familiarity, Prereq, UnitStatus } from '#lib/api/bindings.ts';
	import { learnWithTutor, newQuiz, reviewUnits, startPriming } from '#lib/actions.ts';
	import { ancestors, DEPTH_ABOUT, DEPTH_LABEL, STATUS_ABOUT, STATUS_WORD, clozeHide } from '#lib/model.ts';
	import UnitFlags from '#lib/components/crunch/UnitFlags.svelte';
	import { minutes, pct, recallWords, until } from '#lib/format.ts';
	import { LEVELS, priorWords } from '#lib/priming.ts';
	import { ui } from '#lib/ui.svelte.ts';

	/**
	 * One unit, in three tabs under a head that never scrolls away: the head names it, says where it stands (status,
	 * the struggling mark) and shows mastery and recall; the tabs are About (what it is, what it needs first and what it
	 * unlocks, edit), Your level (what you knew, how it's holding, the plan for it) and Study (every way to learn, check
	 * or prove it). The foot always offers the one step that makes sense for the unit now, so nothing needs paging to
	 * start. `part` picks the opening tab (`about`, `level`, `study`). It can fill the whole map (remembered for the
	 * session); Esc leaves that first, then closes. `cover` reports how much of the map's right side it hides.
	 */
	let {
		store,
		unitId,
		part = null,
		cover = $bindable(0),
		onopen,
		onclose
	}: { store: CourseStore; unitId: string; part?: string | null; cover?: number; onopen: (id: string) => void; onclose: () => void } = $props();

	const PAGES = [
		{ key: 'about', name: 'About' },
		{ key: 'level', name: 'Your level' },
		{ key: 'study', name: 'Study' }
	] as const;
	const FULL_KEY = 'cram.unit.full';
	const uid = $props.id();

	const g = $derived(store.graph.value!);
	const unit = $derived(g.units.find((u) => u.id === unitId));
	const st = $derived(g.states.find((s) => s.unitId === unitId));
	const cards = $derived(store.cardsOf(unitId));
	const agentOff = $derived(live.agent.value?.available === false);
	const exam = $derived(g.course.examAt !== null);
	const prior = $derived(unit ? priorWords(unit) : null);
	const proven = $derived(!!unit && (unit.testedOut || unit.masteredAt !== null));
	const quick = $derived(g.course.quick);
	const knewIt = $derived(!proven && unit?.prior?.level === 'known');
	const branch = $derived(ancestors(g.prereqs, unitId));
	const status = $derived<UnitStatus>(st?.status ?? 'ready');
	const blockers = $derived(st?.blockedBy ?? []);
	// a lesson on it was started: Learn with tutor goes back to it
	const tutorChat = $derived(g.chats.some((c) => c.role === 'tutor' && c.parentId === null && c.unitIds.includes(unitId)));

	// ── its place in the map: what it needs first and what it unlocks, both editable ──
	const needs = $derived(g.prereqs.filter((p) => p.to === unitId).map((p) => p.from));
	const unlocks = $derived(g.prereqs.filter((p) => p.from === unitId).map((p) => p.to));
	/** Units that may be added on a side: not this one, not already there, and not one that would make a loop. */
	const addable = $derived.by(() => {
		const after = new Set(ancestors(g.prereqs.map((p) => ({ from: p.to, to: p.from })), unitId));
		const before = new Set(branch);
		const groups = (skip: Set<string>, have: string[]) => {
			const by = new Map<string, { id: string; title: string }[]>();
			for (const u of g.units)
				if (u.id !== unitId && !have.includes(u.id) && !skip.has(u.id)) {
					const m = u.module || 'No module';
					by.set(m, [...(by.get(m) ?? []), { id: u.id, title: u.title }]);
				}
			return [...by].map(([module, units]) => ({ module, units }));
		};
		return { needs: groups(after, needs), unlocks: groups(before, unlocks) };
	});
	async function link(p: Prereq) {
		if (g.prereqs.some((x) => x.from === p.from && x.to === p.to)) return;
		g.prereqs.push(p);
		try {
			await api.addPrereq(p);
		} catch (err) {
			const i = g.prereqs.findIndex((x) => x.from === p.from && x.to === p.to);
			if (i >= 0) g.prereqs.splice(i, 1);
			ui.say(`Couldn’t link them: ${message(err)}`);
		}
	}
	async function unlink(p: Prereq, focusAfter?: HTMLElement | null) {
		const i = g.prereqs.findIndex((x) => x.from === p.from && x.to === p.to);
		if (i < 0) return;
		g.prereqs.splice(i, 1);
		focusAfter?.focus();
		try {
			await api.removePrereq(p);
		} catch (err) {
			g.prereqs.push(p);
			ui.say(`Couldn’t remove that link: ${message(err)}`);
		}
	}
	function picked(e: Event & { currentTarget: HTMLSelectElement }, side: 'needs' | 'unlocks') {
		const id = e.currentTarget.value;
		e.currentTarget.value = '';
		if (id) void link(side === 'needs' ? { from: id, to: unitId } : { from: unitId, to: id });
	}
	/** Delete or Backspace on a linked unit removes it; focus moves to the next one, else the side's Add. */
	function chipKey(e: KeyboardEvent, p: Prereq) {
		if (e.key !== 'Delete' && e.key !== 'Backspace') return;
		e.preventDefault();
		e.stopPropagation();
		const li = (e.currentTarget as HTMLElement).closest('li');
		const next = (li?.nextElementSibling ?? li?.previousElementSibling)?.querySelector<HTMLElement>('button, select');
		void unlink(p, next);
	}

	// ── the tabs ──
	// a new unit remounts the drawer, so it starts on the first tab (or the linked one)
	let at = $state(
		untrack(() =>
			Math.max(
				0,
				PAGES.findIndex((p) => p.key === part)
			)
		)
	);
	let scroller = $state<HTMLElement>();
	let tabEls = $state<HTMLButtonElement[]>([]);
	function go(i: number, focus = false) {
		const next = (i + PAGES.length) % PAGES.length;
		if (focus) tabEls[next]?.focus();
		if (next === at) return;
		at = next;
		scroller?.scrollTo({ top: 0 });
	}
	function tabKey(e: KeyboardEvent) {
		const to = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: PAGES.length - 1 }[e.key];
		if (to === undefined) return;
		e.preventDefault();
		e.stopPropagation();
		go(to, true);
	}

	// over the whole map; phones show the drawer full screen anyway
	const phone = new MediaQuery('max-width: 760px');
	let full = $state(typeof sessionStorage !== 'undefined' && sessionStorage.getItem(FULL_KEY) === '1');
	const filling = $derived(full && !phone.current);
	function setFull(on: boolean) {
		full = on;
		if (on) sessionStorage.setItem(FULL_KEY, '1');
		else sessionStorage.removeItem(FULL_KEY);
	}
	let width = $state(0);
	$effect(() => {
		cover = filling || phone.current ? 0 : width + 16;
	});

	// focus comes in on open, so the keys work; it goes back where it was if it's still inside on close
	let aside = $state<HTMLElement>();
	$effect(() => {
		if (!aside) return;
		const back = document.activeElement as HTMLElement | null;
		const self = aside;
		self.focus({ preventScroll: true });
		return () => {
			if (self.contains(document.activeElement)) back?.focus?.({ preventScroll: true });
		};
	});

	const typing = (t: EventTarget | null) => t instanceof HTMLElement && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable);
	function key(e: KeyboardEvent) {
		if (e.key === 'Escape') {
			if (info) closeInfo();
			else if (checking) checking = false;
			else if (filling) setFull(false);
			else if (!editing) onclose();
			else return;
			e.preventDefault();
		} else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !e.defaultPrevented && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && !editing && !typing(e.target)) {
			e.preventDefault();
			go(at + (e.key === 'ArrowRight' ? 1 : -1));
		}
	}

	// "Where it's taught": a small popover off the info button
	let info = $state(false);
	let infoButton = $state<HTMLButtonElement>();
	let infoPop = $state<HTMLElement>();
	function closeInfo() {
		info = false;
		infoButton?.focus();
	}
	$effect(() => {
		if (!info) return;
		infoPop?.querySelector<HTMLElement>('a')?.focus();
		const away = (e: PointerEvent) => {
			if (!infoPop?.contains(e.target as Node) && !infoButton?.contains(e.target as Node)) info = false;
		};
		addEventListener('pointerdown', away);
		return () => removeEventListener('pointerdown', away);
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

	// "Check what I still know": this unit alone, or with everything it builds on
	let checking = $state(false);
	async function check(ids: string[]) {
		checking = false;
		onclose();
		await startPriming(store, ids);
	}

	// ── the ways to study it, and the one that makes sense now ──
	type Way = { key: string; label: string; about: string; icon: typeof GraduationCap; run: () => void; off?: string; expands?: boolean };
	const ways = $derived.by(() => {
		const agents = agentOff ? 'The agents are off' : undefined;
		const first = blockers[0];
		const w = {
			start: first
				? { key: 'start', label: `Start with ${title(first)}`, about: 'What this unit needs first.', icon: ArrowRight, run: () => onopen(first) }
				: null,
			learn: {
				key: 'learn',
				label: tutorChat ? 'Continue with tutor' : 'Learn with tutor',
				about: tutorChat ? 'Back to your lesson on it, in the dock.' : 'A lesson in the dock, at your pace. Your cards are written as you go.',
				icon: GraduationCap,
				run: () => void learnWithTutor(store, unitId),
				off: tutorChat ? undefined : agents
			},
			check: {
				key: 'check',
				label: 'Check what I still know',
				about: 'A few quick questions; the map colours in what you know.',
				icon: ScanSearch,
				run: () => (branch.length ? (checking = !checking) : void check([unitId])),
				expands: branch.length > 0
			},
			prove: { key: 'prove', label: 'Prove it', about: 'Already know it? Pass a short quiz and it counts as mastered.', icon: BadgeCheck, run: () => newQuiz(store, 'placement', [unitId]), off: agents },
			checkpoint: {
				key: 'checkpoint',
				label: quick ? 'Check yourself' : 'Checkpoint quiz',
				about: quick ? 'A short quiz on it; passing marks it learned.' : 'Passing masters it and opens what it unlocks.',
				icon: Flag,
				run: () => newQuiz(store, 'checkpoint', [unitId]),
				off: agents
			},
			practice: { key: 'practice', label: 'Practice quiz', about: 'Questions on it whenever you like.', icon: PencilLine, run: () => newQuiz(store, 'practice', [unitId]), off: agents },
			pretest: { key: 'pretest', label: 'Pretest', about: 'Before the lesson: shows what to look out for. The score doesn’t count.', icon: Lightbulb, run: () => newQuiz(store, 'pretest', [unitId]), off: agents },
			review: {
				key: 'review',
				label: 'Review its cards',
				about: branch.length ? 'Its cards and those of what it builds on, due or not.' : 'Its cards, due or not.',
				icon: Repeat,
				run: () => reviewUnits(store.id, [unitId, ...branch], true),
				off: st?.cardsTotal ? undefined : 'No cards yet'
			}
		} satisfies Record<string, Way | null>;
		const started = status === 'learning' || tutorChat;
		// a quick cram is one thing gone over with the tutor: nothing to place or prove, nothing it opens
		if (quick) {
			const [main, also]: [Way, Way | null] = proven ? [w.practice, w.review] : [w.learn, w.checkpoint];
			return { main, also, all: [w.learn, ...(proven ? [] : [w.checkpoint]), w.practice, w.review] };
		}
		// the foot: one step that makes sense now, and the one beside it
		const [main, also]: [Way, Way | null] = proven
			? status === 'fading' && st?.cardsTotal
				? [w.review, w.check]
				: [w.check, w.practice]
			: knewIt
				? [w.prove, w.learn]
				: status === 'locked' && w.start
					? [w.start, w.learn]
					: started
						? [w.learn, w.checkpoint]
						: [w.learn, w.prove];
		// Study: every way, in the order you'd reach for them
		const all: Way[] = [w.learn, w.check, ...(proven ? [] : [w.prove, w.checkpoint]), w.practice, ...(started || proven ? [] : [w.pretest]), w.review];
		return { main, also, all };
	});

	let editing = $state(false);
	let f = $state({ title: '', summary: '', objectives: '', module: '', estMinutes: 45, weight: 2 });
	let saving = $state(false);
	let error = $state<string | null>(null);

	function edit() {
		if (!unit) return;
		f = { title: unit.title, summary: unit.summary, objectives: unit.objectives.join('\n'), module: unit.module, estMinutes: unit.estMinutes, weight: unit.weight };
		go(0);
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

	// the cards, in a sheet of their own
	let cardsOpen = $state(false);
	let adding = $state(false);
	let editingCard = $state<string | null>(null);
	let confirmDelete = $state<string | null>(null);
	function closeCards() {
		cardsOpen = false;
		adding = false;
		editingCard = null;
		confirmDelete = null;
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
	const TONE: Record<UnitStatus, string> = {
		locked: 'var(--dx-ink-3)',
		ready: 'var(--dx-accent-ink)',
		learning: 'var(--dx-a3)',
		mastered: 'var(--dx-accent-ink)',
		fading: 'var(--dx-a2)'
	};
	const and = (ids: string[]) => (ids.length < 2 ? (ids[0] ? title(ids[0]) : '') : `${ids.slice(0, -1).map(title).join(', ')} and ${title(ids[ids.length - 1])}`);
</script>

{#snippet way(w: Way, size: 'row' | 'main' | 'also')}
	{#if size === 'row'}
		<button type="button" class="way dx-dith" disabled={!!w.off} aria-expanded={w.expands ? checking : undefined} onclick={w.run}>
			<w.icon aria-hidden="true" />
			<span class="way-name">{w.label}</span>
			<span class="way-about">{w.off ?? w.about}</span>
		</button>
	{:else}
		<Button variant={size === 'main' ? 'primary' : 'quiet'} disabled={!!w.off} title={w.off ?? w.about} aria-expanded={w.expands ? checking : undefined} onclick={w.run}>
			{#snippet icon()}<w.icon />{/snippet}
			{w.label}
		</Button>
	{/if}
{/snippet}

{#snippet scope()}
	{#if checking}
		<div class="scope dx-pane" role="group" aria-label="What to check" transition:dissolve={{ duration: 140 }}>
			<span class="dx-label">Check</span>
			<button type="button" class="dx-link" onclick={() => check([unitId])}>Just this unit</button>
			<button type="button" class="dx-link" onclick={() => check([unitId, ...branch])}>With the {branch.length} {branch.length === 1 ? 'unit' : 'units'} it builds on</button>
		</div>
	{/if}
{/snippet}

{#snippet side(label: string, ids: string[], groups: { module: string; units: { id: string; title: string }[] }[], kind: 'needs' | 'unlocks')}
	<div class="side">
		<span class="dx-label side-name" id={`${uid}-${kind}`}>{label}</span>
		<ul class="linked" aria-labelledby={`${uid}-${kind}`}>
			{#each ids as id (id)}
				{@const p = kind === 'needs' ? { from: id, to: unitId } : { from: unitId, to: id }}
				{@const waiting = kind === 'needs' && blockers.includes(id)}
				<li class="link-chip" class:waiting>
					<button
						type="button"
						class="go dx-dith"
						title={waiting ? `Not mastered yet. Open ${title(id)}` : `Open ${title(id)}`}
						aria-keyshortcuts="Delete"
						onclick={() => onopen(id)}
						onkeydown={(e) => chipKey(e, p)}
					>
						{#if waiting}<span class="dx-dot" aria-hidden="true"></span>{/if}<span class="chip-name">{title(id)}</span>
						{#if waiting}<span class="sr-only">, not mastered yet</span>{/if}
					</button>
					<button type="button" class="x" aria-label={`Remove ${title(id)} from ${label}`} title="Remove" onclick={(e) => unlink(p, e.currentTarget.closest('.side')?.querySelector('select'))}><X /></button>
				</li>
			{/each}
			{#if groups.length}
				<li class="add">
					<Plus aria-hidden="true" />
					<select class="add-pick" aria-label={kind === 'needs' ? 'Add a unit this one needs first' : 'Add a unit this one unlocks'} onchange={(e) => picked(e, kind)}>
						<option value="">{ids.length ? 'Add' : 'Add one'}</option>
						{#each groups as m (m.module)}
							<optgroup label={m.module}>
								{#each m.units as u (u.id)}<option value={u.id}>{u.title}</option>{/each}
							</optgroup>
						{/each}
					</select>
				</li>
			{/if}
			{#if !ids.length}
				<li class="none dx-hint">{kind === 'needs' ? 'Nothing: it can come first.' : 'Nothing yet.'}</li>
			{/if}
		</ul>
	</div>
{/snippet}

<!-- svelte-ignore a11y_no_noninteractive_element_interactions, a11y_no_noninteractive_tabindex -->
<aside
	bind:this={aside}
	bind:clientWidth={width}
	class="drawer dx-pane dx-raised"
	class:full={filling}
	aria-label={unit ? `Unit: ${unit.title}` : 'Unit'}
	tabindex="-1"
	transition:dissolve={{ duration: 180 }}
	onkeydown={key}
>
	{#if !unit}
		<p class="pad dx-soft">This unit was removed.</p>
	{:else}
		<header class="head">
			<div class="bar">
				<span class="dx-chip status" style:--tone={TONE[status]} title={STATUS_ABOUT[status]}>
					{#if status === 'locked'}<Lock size={11} aria-hidden="true" />{:else}<span class="dx-dot" aria-hidden="true"></span>{/if}{STATUS_WORD[status]}
				</span>
				{#if knewIt}<span class="dx-chip" style:--tone="var(--dx-accent-ink)" title="You said you know it; Prove it confirms it">knew it</span>{/if}
				{#if unit.struggling}
					<span class="dx-chip" style:--tone="var(--dx-a2)" title="You said this one is hard for you: the plan teaches it earlier and the tutor starts here"
						><span class="dx-dot" aria-hidden="true"></span>struggling</span
					>
				{/if}
				<span class="grow"></span>
				{#if unit.sourceRefs.length}
					<button
						bind:this={infoButton}
						type="button"
						class="dx-icon"
						aria-label="Where it’s taught"
						title="Where it’s taught"
						aria-expanded={info}
						aria-controls={`${uid}-info`}
						onclick={() => (info = !info)}><Info /></button
					>
				{/if}
				<button
					type="button"
					class="dx-icon fs"
					aria-label={filling ? 'Leave full screen' : 'Fill the map'}
					title={filling ? 'Leave full screen (Esc)' : 'Fill the map'}
					aria-pressed={filling}
					onclick={() => setFull(!filling)}
				>
					{#if filling}<Minimize2 />{:else}<Maximize2 />{/if}
				</button>
				<button type="button" class="dx-icon" aria-label="Close" title="Close (Esc)" onclick={onclose}><X /></button>
				{#if info}
					<div bind:this={infoPop} id={`${uid}-info`} class="pop dx-pane dx-raised" role="dialog" aria-label="Where it’s taught" transition:dissolve={{ duration: 140 }}>
						<h3 class="dx-label">Where it’s taught</h3>
						<ul class="sources">
							{#each unit.sourceRefs as r, i (i)}
								<li>
									<a href={api.sourceUrl(r.sourceId)} target="_blank" rel="noreferrer">{sourceName(r.sourceId)} <ExternalLink size={11} aria-hidden="true" /></a>
									<span class="dx-soft small">{r.locator}</span>
								</li>
							{/each}
						</ul>
					</div>
				{/if}
			</div>

			<h2 class="name dx-title">{unit.title}</h2>

			<!-- always in view: how well it's learned, and how well it would come back right now -->
			<div class="vitals">
				<div class="vital">
					<span class="dx-label">Mastery</span>
					<Meter value={st?.mastery ?? 0} color={status === 'fading' ? ink.a2 : undefined} height={6} label={`Mastery ${pct(st?.mastery ?? 0)}`} />
					<span class="figure num">{pct(st?.mastery ?? 0)}</span>
				</div>
				<div class="vital">
					<span class="dx-label">Recall</span>
					<Meter value={st?.recall ?? 0} color={ink.a3} height={6} label={`Recall now: ${recallWords(st?.recall)}`} />
					<span class="figure num" title={recallWords(st?.recall)}>{st?.recall != null ? pct(st.recall) : '–'}</span>
				</div>
			</div>

			<div class="tabs" role="tablist" aria-label="About this unit">
				{#each PAGES as p, i (p.key)}
					<button
						bind:this={tabEls[i]}
						type="button"
						role="tab"
						id={`${uid}-tab-${p.key}`}
						class="tab dx-dith"
						aria-selected={i === at}
						aria-controls={`${uid}-panel`}
						tabindex={i === at ? 0 : -1}
						disabled={editing && i !== at}
						onclick={() => go(i)}
						onkeydown={tabKey}>{p.name}</button
					>
				{/each}
			</div>
		</header>

		<div class="scroll" bind:this={scroller}>
			<div class="page" id={`${uid}-panel`} role="tabpanel" aria-labelledby={`${uid}-tab-${PAGES[at].key}`}>
				{#if at === 0}
					{#if editing}
						<form class="edit" onsubmit={save}>
							<label class="dx-field"><span class="dx-label">Title</span><input class="dx-input" bind:value={f.title} required /></label>
							<label class="dx-field"><span class="dx-label">Summary</span><textarea class="dx-textarea" bind:value={f.summary} rows="3"></textarea></label>
							<label class="dx-field"
								><span class="dx-label">Objectives, one per line</span><textarea class="dx-textarea" bind:value={f.objectives} rows="4" placeholder="By the end you can…"></textarea></label
							>
							<div class="two">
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
							<div data-footer class="end">
								<Button variant="quiet" onclick={() => (editing = false)}>Cancel</Button>
								<Button variant="secondary" type="submit" busy={saving}>Save</Button>
							</div>
						</form>
					{:else}
						{#if status === 'locked' && blockers.length}
							<section class="why" aria-labelledby={`${uid}-why`}>
								<p id={`${uid}-why`}>
									<Lock size={13} aria-hidden="true" />
									<strong>Locked until you master
										{#each blockers as id, i (id)}{i > 0 ? (i === blockers.length - 1 ? ' and ' : ', ') : ''}<button type="button" class="dx-link inline" onclick={() => onopen(id)}>{title(id)}</button>{/each}.</strong
									>
								</p>
								<p class="dx-soft">
									Pass {blockers.length === 1 ? 'its' : 'their'} checkpoint to open it, or Prove it if you already know {blockers.length === 1 ? 'it' : 'them'}.{#if g.course.settings.gating === 'auto' && exam}
										If time gets short before the exam, it opens on its own with a quick refresher first.{/if}
								</p>
							</section>
						{:else if blockers.length && !proven}
							<p class="dx-hint">
								Open early: {and(blockers)}
								{blockers.length === 1 ? 'isn’t' : 'aren’t'} mastered yet{g.course.settings.gating === 'soft' ? ', so it may help to learn first.' : ', so the lesson starts with a quick refresher.'}
							</p>
						{/if}

						{#if unit.summary}<div class="summary"><Markdown text={unit.summary} /></div>{/if}
						{#if unit.objectives.length}
							<section>
								<h3 class="dx-label">By the end you can</h3>
								<ul class="objectives">
									{#each unit.objectives as o, i (i)}<li><Markdown text={o} inline /></li>{/each}
								</ul>
							</section>
						{/if}

						<!-- a course of one unit has nothing to link it to -->
						{#if g.units.length > 1}
							<section class="map-links" aria-label="Where it sits in the map">
								{@render side('Needs first', needs, addable.needs, 'needs')}
								{@render side('Unlocks', unlocks, addable.unlocks, 'unlocks')}
							</section>
						{/if}

						<p class="meta dx-label">
							{[unit.module || (quick ? '' : 'No module'), `${minutes(unit.estMinutes)} to learn`, quick ? '' : `${['', 'minor', 'important', 'central'][unit.weight] ?? ''} on the exam`].filter(Boolean).join(' · ')}
						</p>

						<section class="tidy">
							{#if deletingUnit}
								<p class="dx-hint">Its cards and links go too. Chats stay.</p>
								<div class="row">
									<Button variant="quiet" onclick={() => (deletingUnit = false)}>Keep it</Button>
									<Button variant="secondary" onclick={removeUnit}>Delete this unit</Button>
								</div>
							{:else}
								<div class="row">
									<button type="button" class="dx-link" onclick={edit}>Edit this unit</button>
									<button type="button" class="dx-link quiet" onclick={() => (deletingUnit = true)}>Delete…</button>
								</div>
							{/if}
						</section>
					{/if}
				{:else if at === 1}
					<section class="stats" aria-label="How it’s holding">
						<div class="stat">
							<span class="dx-label">Recall now</span>
							<span>{recallWords(st?.recall)}</span>
						</div>
						{#if exam}
							<div class="stat">
								<span class="dx-label">On exam day, without review</span>
								<span>{recallWords(st?.recallAtExam)}{st?.recallAtExam != null ? ` (${pct(st.recallAtExam)})` : ''}</span>
							</div>
						{/if}
						<div class="stat">
							<span class="dx-label">Best checkpoint</span>
							<span>{st?.bestCheckpoint != null ? pct(st.bestCheckpoint) : 'Not taken yet'}</span>
						</div>
						<div class="stat">
							<span class="dx-label">Cards</span>
							<span>{st?.cardsTotal ? `${st.cardsTotal}${st.cardsNew ? `, ${st.cardsNew} not seen yet` : ''}` : 'None yet'}</span>
						</div>
					</section>

					<div class="struggle" class:on={unit.struggling}>
						<Toggle
							checked={unit.struggling}
							disabled={struggleBusy}
							label="I’m struggling with this"
							hint={unit.struggling
								? 'The plan teaches it earlier and the tutor starts here. Turn it off once it clicks.'
								: 'Say so and the plan teaches it earlier, and the tutor starts here.'}
							onchange={setStruggling}
						/>
					</div>

					<section class="prior {unit.prior?.level ?? 'none'}" aria-labelledby={`${uid}-prior`}>
						<h3 id={`${uid}-prior`} class="dx-label">What you knew before</h3>
						{#if prior}
							<p>{prior.text}</p>
							{#if prior.objectives.length}
								<ul class="objectives">
									{#each prior.objectives as o, i (i)}<li><Markdown text={o} inline /></li>{/each}
								</ul>
							{/if}
						{:else}
							<p class="dx-soft">Not checked yet. Check what I still know asks a few questions about it.</p>
						{/if}
						{#if unit.prior && !proven}
							<div class="change" aria-busy={priorBusy || undefined}>
								<Segmented options={LEVELS} value={unit.prior.level} onchange={setPrior} label="What you know of this unit" />
							</div>
						{/if}
					</section>

					{#if planned}
						<section class="planned" aria-labelledby={`${uid}-planned`}>
							<h3 id={`${uid}-planned`} class="dx-label">Before the exam</h3>
							<p><strong>{planned.head}.</strong> {planned.text}</p>
							<UnitFlags {store} {unitId} />
						</section>
					{/if}
				{:else}
					<ul class="ways" aria-label="Ways to study it">
						{#each ways.all as w (w.key)}
							<li>
								{@render way(w, 'row')}
								{#if w.key === 'check'}{@render scope()}{/if}
							</li>
						{/each}
						<li>
							<button type="button" class="way dx-dith" aria-haspopup="dialog" onclick={() => (cardsOpen = true)}>
								<Layers aria-hidden="true" />
								<span class="way-name">Cards{cards.value ? ` · ${cards.value.length}` : ''}</span>
								<span class="way-about">See them, add your own, edit or pause one.</span>
							</button>
						</li>
					</ul>
				{/if}
			</div>
		</div>

		{#if !editing}
			<!-- always there: the step that makes sense for this unit now, on every tab -->
			<div data-footer class="foot">
				{@render way(ways.main, 'main')}
				{#if ways.also}{@render way(ways.also, 'also')}{/if}
				{#if at !== 2 && (ways.main.key === 'check' || ways.also?.key === 'check')}{@render scope()}{/if}
			</div>
		{/if}
	{/if}
</aside>

{#if cardsOpen && unit}
	<Sheet title={`Cards${cards.value ? ` · ${cards.value.length}` : ''}`} about={unit.title} onclose={closeCards} width={600}>
		<div class="sheet-cards">
			<div class="row">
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
								<div class="meta-row">
									<span class="dx-chip">{c.kind}</span>
									<span class="dx-label">{cardState(c)}</span>
									<span class="grow"></span>
									<button type="button" class="dx-link" onclick={() => (editingCard = c.id)}>Edit</button>
									<button type="button" class="dx-link" onclick={() => suspend(c)}>{c.suspended ? 'Resume' : 'Pause'}</button>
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
		</div>
	</Sheet>
{/if}

<style>
	.drawer {
		position: absolute;
		inset-block: 8px;
		inset-inline-end: 8px;
		inline-size: min(440px, calc(100% - 16px));
		display: grid;
		grid-template-rows: auto minmax(0, 1fr) auto;
		z-index: 5;
		outline: none;
		/* what floats over the map must read: no card ghosting through */
		background-color: var(--dx-pane-solid);
	}
	.drawer.full {
		inset-inline-start: 8px;
		inline-size: auto;
	}
	/* a narrow map (the dock at half, a small window): the panel takes all of it */
	@container (max-width: 640px) {
		.drawer {
			inset-inline-start: 8px;
			inline-size: auto;
		}
		.fs {
			display: none;
		}
	}
	.pad {
		padding: 20px;
	}

	/* ── the head: never scrolls ── */
	.head {
		display: grid;
		gap: 10px;
		padding: 6px 8px 0 18px;
		border-block-end: 1px solid var(--dx-line);
	}
	.bar {
		position: relative;
		display: flex;
		align-items: center;
		gap: 6px;
		min-block-size: var(--dx-tap);
	}
	.bar .dx-icon {
		margin-inline-start: -4px;
	}
	.grow {
		flex: 1;
	}
	.name {
		font-size: 24px;
		padding-inline-end: 10px;
	}
	.vitals {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 18px;
		padding-inline-end: 10px;
	}
	.vital {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		align-items: center;
		gap: 8px;
	}
	.figure {
		font-family: var(--dx-pixel);
		font-size: 15px;
		line-height: 1;
		min-inline-size: 4ch;
		text-align: end;
		color: var(--dx-ink);
	}
	.tabs {
		display: flex;
		gap: 2px;
		margin-inline-start: -8px;
	}
	.tab {
		min-block-size: var(--dx-tap);
		padding: 0 12px;
		border: 0;
		border-radius: var(--dx-r) var(--dx-r) 0 0;
		background: none;
		font-family: var(--dx-mono);
		font-size: 12px;
		color: var(--dx-ink-3);
		cursor: pointer;
	}
	.tab:hover {
		color: var(--dx-ink);
	}
	.tab[aria-selected='true'] {
		color: var(--dx-ink);
	}
	.tab:disabled {
		opacity: 0.4;
		cursor: not-allowed;
	}
	.pop {
		position: absolute;
		z-index: 2;
		inset-block-start: calc(100% + 4px);
		inset-inline-end: 0;
		inline-size: min(340px, 100%);
		display: grid;
		gap: 8px;
		padding: 12px 14px;
	}
	.sources {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 2px;
	}
	.sources li {
		display: flex;
		align-items: center;
		gap: 10px;
		flex-wrap: wrap;
		min-block-size: 28px;
	}
	.sources a {
		display: inline-flex;
		align-items: center;
		gap: 4px;
	}

	/* ── the tab's page ── */
	.scroll {
		overflow: auto;
		padding: 18px 18px 24px;
	}
	.page {
		display: grid;
		gap: 22px;
		align-content: start;
	}
	.full .head > *,
	.full .page,
	.full .foot {
		inline-size: 100%;
		max-inline-size: 760px;
		margin-inline: auto;
	}
	section {
		display: grid;
		gap: 8px;
	}
	h3 {
		font-weight: 400;
	}
	.row {
		display: flex;
		align-items: center;
		gap: 8px 16px;
		flex-wrap: wrap;
	}
	.small {
		font-size: 12.5px;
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
	.why {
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
		margin-inline-end: 4px;
		color: var(--dx-ink-3);
	}
	.dx-link.inline {
		font-family: inherit;
		font-size: inherit;
		font-weight: inherit;
	}
	.meta {
		margin-block-start: -6px;
	}
	.tidy {
		padding-block-start: 12px;
		border-block-start: 1px solid var(--dx-line);
	}
	.dx-link.quiet {
		color: var(--dx-ink-3);
	}

	/* Needs first / Unlocks: the unit's links in the map, each removable, an Add at the end of each side */
	.map-links {
		gap: 0;
		border-block: 1px solid var(--dx-line);
	}
	.side {
		display: grid;
		grid-template-columns: 88px minmax(0, 1fr);
		align-items: start;
		gap: 10px;
		padding-block: 10px;
	}
	.side + .side {
		border-block-start: 1px solid var(--dx-line);
	}
	.side-name {
		padding-block-start: 5px;
	}
	.linked {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
	}
	.link-chip,
	.add {
		position: relative;
		display: inline-flex;
		align-items: center;
		max-inline-size: 100%;
		min-block-size: 26px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r-sm);
		background: var(--dx-sunk);
	}
	.link-chip.waiting {
		border-style: dashed;
	}
	.go {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-inline-size: 0;
		min-block-size: 24px;
		padding: 0 4px 0 8px;
		border: 0;
		border-radius: var(--dx-r-sm) 0 0 var(--dx-r-sm);
		background: none;
		font-size: 13px;
		color: var(--dx-ink);
		cursor: pointer;
		text-align: start;
	}
	.go .dx-dot {
		--tone: var(--dx-a2);
	}
	.chip-name {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.x {
		display: inline-grid;
		place-items: center;
		flex: none;
		inline-size: 24px;
		block-size: 24px;
		padding: 0;
		border: 0;
		border-inline-start: 1px solid var(--dx-line);
		border-radius: 0 var(--dx-r-sm) var(--dx-r-sm) 0;
		background: none;
		color: var(--dx-ink-3);
		cursor: pointer;
	}
	.x:hover {
		color: var(--dx-ink);
		background: var(--dx-dot-hover-flat) left top / var(--dx-dot-flat-size);
	}
	.x :global(svg) {
		inline-size: 12px;
		block-size: 12px;
	}
	.add {
		border-style: dashed;
		color: var(--dx-ink-3);
	}
	.add:hover,
	.add:focus-within {
		color: var(--dx-ink);
		border-color: var(--dx-line-3);
		background: var(--dx-dot-hover-flat) left top / var(--dx-dot-flat-size), var(--dx-sunk);
	}
	.add > :global(svg) {
		position: absolute;
		inset-inline-start: 7px;
		inline-size: 12px;
		block-size: 12px;
		pointer-events: none;
	}
	.add-pick {
		appearance: none;
		inline-size: 76px;
		min-block-size: 24px;
		padding: 0 8px 0 23px;
		border: 0;
		background: none;
		font-family: var(--dx-mono);
		font-size: 11px;
		color: inherit;
		cursor: pointer;
	}
	.add-pick:focus-visible {
		outline: none;
	}
	.add:focus-within {
		outline: 1px solid var(--dx-accent-ink);
		outline-offset: 1px;
	}
	.add-pick option,
	.add-pick optgroup {
		font-family: var(--dx-sans);
		font-size: 14px;
		color: var(--dx-ink);
		background: var(--dx-pane-solid);
	}
	.none {
		align-self: center;
		padding-inline-start: 4px;
	}

	/* Your level */
	.stats {
		grid-template-columns: 1fr 1fr;
		gap: 14px 18px;
	}
	.stat {
		display: grid;
		gap: 2px;
		font-size: 14px;
	}
	.struggle {
		padding: 10px 12px;
		border: 1px solid var(--dx-line-2);
		font-size: 14px;
		color: var(--dx-ink-2);
	}
	.struggle.on {
		border-color: color-mix(in oklch, var(--dx-a2) 45%, transparent);
	}
	.planned,
	.prior {
		padding: 12px;
		border: 1px solid var(--dx-line-2);
		font-size: 14px;
	}
	.planned {
		color: var(--dx-ink-2);
	}
	.planned strong {
		color: var(--dx-ink);
		font-weight: 600;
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

	/* Study: every way, one row each */
	.ways {
		list-style: none;
		margin: 0 -10px;
		padding: 0;
		display: grid;
		gap: 2px;
	}
	.way {
		inline-size: 100%;
		display: grid;
		grid-template-columns: 18px minmax(0, 1fr);
		column-gap: 12px;
		row-gap: 1px;
		align-items: center;
		padding: 9px 10px;
		border: 0;
		border-radius: var(--dx-r);
		background: none;
		text-align: start;
		cursor: pointer;
	}
	.way > :global(svg) {
		grid-row: span 2;
		inline-size: 16px;
		block-size: 16px;
		color: var(--dx-ink-3);
	}
	.way:hover > :global(svg) {
		color: var(--dx-accent-ink);
	}
	.way-name {
		font-size: 14px;
		color: var(--dx-ink);
	}
	.way-about {
		font-size: 12.5px;
		color: var(--dx-ink-3);
	}
	.way:disabled {
		cursor: not-allowed;
	}
	.way:disabled .way-name {
		color: var(--dx-ink-3);
	}
	.scope {
		flex-basis: 100%;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 16px;
		margin: 4px 10px 6px 40px;
		padding: 10px 12px;
	}
	.foot .scope {
		margin: 0;
	}

	/* ── the foot: the step for now ── */
	.foot {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
		padding: 10px 12px;
		border-block-start: 1px solid var(--dx-line);
	}

	/* the cards sheet */
	.sheet-cards {
		display: grid;
		gap: 10px;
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
	.meta-row {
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
	.two {
		display: grid;
		grid-template-columns: 1.4fr 1fr;
		gap: 10px;
	}
	.end {
		display: flex;
		justify-content: flex-end;
		gap: 8px;
	}
	@media (pointer: coarse) {
		.link-chip,
		.add {
			min-block-size: 40px;
		}
		.go,
		.add-pick {
			min-block-size: 38px;
		}
		.x {
			inline-size: 40px;
			block-size: 38px;
		}
		.add-pick {
			inline-size: 92px;
		}
	}
	@media (max-width: 760px) {
		.drawer {
			position: fixed;
			inset: 0;
			inline-size: 100%;
			z-index: 45;
			border: 0;
		}
		.fs {
			display: none;
		}
		.head {
			padding-block-start: max(6px, env(safe-area-inset-top));
		}
		.foot {
			padding-block-end: max(10px, env(safe-area-inset-bottom));
		}
		.foot > :global(.btn) {
			flex: 1 1 auto;
			justify-content: center;
		}
		.side {
			grid-template-columns: minmax(0, 1fr);
			gap: 6px;
		}
		.side-name {
			padding: 0;
		}
	}
</style>
