<script lang="ts">
	import Upload from '@lucide/svelte/icons/upload';
	import Globe from '@lucide/svelte/icons/globe';
	import ClipboardPaste from '@lucide/svelte/icons/clipboard-paste';
	import ArrowDownUp from '@lucide/svelte/icons/arrow-down-up';
	import ListFilter from '@lucide/svelte/icons/list-filter';
	import CalendarRange from '@lucide/svelte/icons/calendar-range';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import Flag from '@lucide/svelte/icons/flag';
	import MessageSquare from '@lucide/svelte/icons/message-square';
	import Feather from '@lucide/svelte/icons/feather';
	import Trash from '@lucide/svelte/icons/trash-2';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import ChevronUp from '@lucide/svelte/icons/chevron-up';
	import RefreshCw from '@lucide/svelte/icons/refresh-cw';
	import { page } from '$app/state';
	import Button from '#lib/dx/Button.svelte';
	import Select from '#lib/dx/Select.svelte';
	import Segmented from '#lib/dx/Segmented.svelte';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import Loader from '#lib/dx/Loader.svelte';
	import Sheet from '#lib/dx/Sheet.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import { api, type Upload as UploadFile } from '#lib/api/client.ts';
	import { live, message } from '#lib/api/events.svelte.ts';
	import type { Effort, Source, SourceKind } from '#lib/api/bindings.ts';
	import { SOURCE_KINDS, guessKind } from '#lib/model.ts';
	import { bytes, date, dayKey } from '#lib/format.ts';
	import { ui } from '#lib/ui.svelte.ts';
	import { EFFORTS, EFFORT_LABEL, canThink } from '#lib/components/EffortSlider.svelte';
	import { pastedName } from '#lib/components/newcourse/pasted.ts';
	import { chipAction, offersVoice } from '#lib/components/voice/voice.ts';
	import SourceThumb from '#lib/components/sources/SourceThumb.svelte';
	import { SORTS, addedOn, filterOptions, filterSources, parseArrangement, rangeSelect, sortSources, toggled, withAll, type Arrangement } from '#lib/components/sources/arrange.ts';
	import { addedSince, isRun, readTyped, rowIds, shelves, type Run } from '#lib/components/sources/shelves.ts';

	/**
	 * The course's material, one box per kind (Textbooks, Syllabus, Slides, Notes, Past exams, Links, Other), each
	 * showing its few most recent sources with Show all for the rest. A run of numbered photos is one row with the
	 * pictures in it, unfolding to a row each. Every source has a tiny picture in front (`SourceThumb`); its actions
	 * (Prioritize, Comment, Voice, its kind, Remove) appear when its row is pointed at or focused, always on touch,
	 * and what is set on it (a priority, a comment, its voice) stays showing. A link that came in an imported course
	 * stays closed to the agents until it is allowed here.
	 *
	 * Adding: the bar on top takes a link or text (text opens a sheet for its title), Choose files, or files dropped
	 * anywhere on the page, which go up at once with their kind guessed (changed from the row). The list sorts and
	 * filters, remembered per course on this device; rows can be selected (a click, shift-click for a run, all shown,
	 * or everything added on, before or after a day) and removed together. Rebuild the map sits in a bar along the
	 * foot: what was added since the map was built (when that is known), a note and Effort for the builder.
	 *
	 * A book (a PDF of 100+ pages, not a syllabus or past exam) can lend the course its voice (Voice: a short card the
	 * tutor, notes and quizzes follow, edited in Settings › Voice); turning it on for another book replaces the card
	 * after asking.
	 */
	const store = $derived(live.course(page.params.id ?? ''));
	const g = $derived(store.graph.value!);
	const agentOff = $derived(live.agent.value?.available === false);

	// how the list is sorted and filtered: per course, on this device (`cram.sources.<courseId>`)
	const SAVED = 'cram.sources.';
	function saved(courseId: string): Arrangement {
		try {
			return parseArrangement(localStorage.getItem(SAVED + courseId));
		} catch {
			return parseArrangement(null);
		}
	}
	let arranged = $derived(saved(store.id));
	function arrange(next: Partial<Arrangement>) {
		if (next.filter !== undefined && next.filter !== arranged.filter) selected = new Set();
		arranged = { ...arranged, ...next };
		try {
			localStorage.setItem(SAVED + store.id, JSON.stringify(arranged));
		} catch {
			// not kept; fine for this visit
		}
	}
	const filters = $derived(filterOptions(g.sources));
	// a saved filter whose last match was removed shows everything
	const filter = $derived(filters.some((f) => f.value === arranged.filter) ? arranged.filter : 'all');
	const listed = $derived(sortSources(filterSources(g.sources, filter), arranged.sort));
	const boxes = $derived(shelves(listed));

	// the boxes showing all their rows, and the runs of photos showing a row each: for this visit
	let opened = $state<Set<SourceKind>>(new Set());
	let unfolded = $state<Set<string>>(new Set());

	// the selected rows; only the shown ones count, and changing the filter clears it
	let selected = $state<Set<string>>(new Set());
	let anchor: string | null = null;
	let confirmMany = $state(false);
	/** every shown source, in the order the boxes show them: what shift-click runs over */
	const order = $derived(boxes.flatMap((b) => (opened.has(b.kind) ? b.rows : b.preview).flatMap(rowIds)));
	const chosen = $derived(listed.filter((s) => selected.has(s.id)));
	function pick(id: string, shift: boolean) {
		selected = shift ? rangeSelect(order, selected, anchor, id) : toggled(selected, id);
		anchor = id;
		confirmMany = false;
	}
	function pickBatch(ids: string[]) {
		selected = withAll(selected, ids);
		confirmMany = false;
	}
	function pickAll() {
		selected = chosen.length === listed.length ? new Set() : new Set(listed.map((s) => s.id));
		confirmMany = false;
	}
	// a click on a row's empty space selects it too; its links, buttons and fields keep their own clicks
	const OWN_CLICK = 'a, button, input, textarea, select, label, [role="combobox"], [role="listbox"], .comment, .ask';
	function rowClick(e: MouseEvent, ids: string[]) {
		if ((e.target as Element).closest(OWN_CLICK) || window.getSelection()?.toString()) return;
		if (ids.length === 1) pick(ids[0], e.shiftKey);
		else pickBatch(ids);
	}
	function noShiftText(e: MouseEvent) {
		// a shift-click picks a run of rows, not a run of text
		if (e.shiftKey && !(e.target as Element).closest(OWN_CLICK)) e.preventDefault();
	}

	/** Removes `gone` at once, putting back any the server keeps. */
	async function removeSources(gone: Source[]) {
		const ids = new Set(gone.map((s) => s.id));
		confirm = null;
		confirmMany = false;
		selected = new Set([...selected].filter((id) => !ids.has(id)));
		g.sources = g.sources.filter((s) => !ids.has(s.id));
		const out = await Promise.allSettled(gone.map((s) => api.deleteSource(s.id)));
		// removing the voice's book turns Voice off
		if (store.voice.value?.sourceId && ids.has(store.voice.value.sourceId)) void store.voice.load();
		const failed = gone.filter((_, i) => out[i].status === 'rejected');
		if (!failed.length) return;
		g.sources.push(...failed);
		const why = out.find((r) => r.status === 'rejected') as PromiseRejectedResult;
		ui.say(`Couldn’t remove ${failed.length === 1 ? failed[0].name : `${failed.length} of them`}: ${message(why.reason)}`);
	}
	// the row (a source's id, or a run's) whose Remove is asking
	let confirm = $state<string | null>(null);

	// select by the day they were added
	let dating = $state(false);
	let when = $state<'on' | 'before' | 'after'>('on');
	let day = $state(dayKey(Date.now()));
	const onDay = $derived(addedOn(listed, when, day));

	// adding: files go up as soon as they are chosen or dropped; a failed batch waits here to be tried again
	let adding = $state<UploadFile[]>([]);
	let uploading = $state(false);
	let addError = $state<string | null>(null);
	let picker = $state<HTMLInputElement>();
	async function upload(list: UploadFile[]) {
		if (!list.length) return;
		adding = list;
		uploading = true;
		addError = null;
		try {
			const out = await api.uploadSources(store.id, list);
			for (const s of out) if (!g.sources.some((x) => x.id === s.id)) g.sources.push(s);
			adding = [];
		} catch (e) {
			addError = message(e);
		} finally {
			uploading = false;
		}
	}
	const addFiles = (list: FileList | null | undefined) => upload([...(list ?? [])].map((file) => ({ file, kind: guessKind(file.name) })));

	// files dragged over the page: the whole page is the drop zone (entering and leaving its children counts too)
	let dragDepth = $state(0);
	const carriesFiles = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files');

	// the add bar: a link, or text that opens the sheet for its title
	let typed = $state('');
	const reading = $derived(readTyped(typed));
	let linking = $state(false);
	let linkError = $state<string | null>(null);
	async function addLink(url: string) {
		linking = true;
		linkError = null;
		try {
			const s = await api.addLink(store.id, { url, title: '' });
			if (!g.sources.some((x) => x.id === s.id)) g.sources.push(s);
			typed = '';
		} catch (err) {
			linkError = message(err);
		} finally {
			linking = false;
		}
	}
	function submitTyped(e: SubmitEvent) {
		e.preventDefault();
		if (reading?.kind === 'link') void addLink(reading.url);
		else if (reading) openText(reading.text);
	}
	function pasted(e: ClipboardEvent) {
		const text = e.clipboardData?.getData('text/plain') ?? '';
		// more than a line is text to keep, not a link: the sheet keeps its lines
		if (text.trim().includes('\n')) {
			e.preventDefault();
			openText(text.trim());
		}
	}

	// a text excerpt pasted or typed becomes a Markdown file beside the others, named by its title if it has one
	let texting = $state(false);
	let pastedText = $state('');
	let pastedTitle = $state('');
	function openText(text: string) {
		pastedText = text;
		pastedTitle = '';
		typed = '';
		texting = true;
	}
	async function addText() {
		const t = pastedText.trim();
		if (!t) return;
		const title = pastedTitle.trim().replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 80).trim();
		const name = title ? `${title}.md` : pastedName(g.sources.map((s) => s.name));
		texting = false;
		await upload([{ file: new File([t], name, { type: 'text/markdown' }), kind: 'notes' }]);
	}

	let allowing = $state<string | null>(null);
	async function allow(s: Source) {
		allowing = s.id;
		try {
			put(await api.acceptSource(s.id));
		} catch (err) {
			ui.say(`Couldn’t allow it: ${message(err)}`);
		} finally {
			allowing = null;
		}
	}

	/** Puts the server's copy of a source back in the graph. */
	function put(s: Source) {
		const i = g.sources.findIndex((x) => x.id === s.id);
		if (i >= 0) g.sources[i] = s;
	}
	/** Changes `list` at once and on the server, putting each back as it was if the server refuses. */
	async function mark(list: Source[], patch: { priority?: boolean; kind?: SourceKind }, failed: string) {
		const before = list.map((s) => ({ ...s }));
		for (const s of list) put({ ...s, ...patch });
		const out = await Promise.allSettled(list.map((s) => api.patchSource(s.id, patch)));
		out.forEach((r, i) => put(r.status === 'fulfilled' ? r.value : before[i]));
		const why = out.find((r) => r.status === 'rejected') as PromiseRejectedResult | undefined;
		if (why) ui.say(`${failed}: ${message(why.reason)}`);
	}
	const flagAll = (list: Source[]) => mark(list, { priority: !list.every((s) => s.priority) }, 'Couldn’t change its priority');
	const retype = (list: Source[], kind: SourceKind) => mark(list, { kind }, 'Couldn’t change its kind');

	// the textbook voice: one book per course; the chip asks before replacing another book's card or dropping this one
	$effect(() => store.voice.ensure());
	const voice = $derived(store.voice.value);
	let voiceAsk = $state<string | null>(null);
	let voicing = $state(false);
	async function setVoice(f: () => ReturnType<typeof api.voiceOff>, failed: string) {
		voicing = true;
		voiceAsk = null;
		try {
			store.voice.value = await f();
		} catch (err) {
			ui.say(`${failed}: ${message(err)}`);
		} finally {
			voicing = false;
		}
	}
	function voiceClick(s: Source) {
		const act = chipAction(voice, s);
		if (act === 'start') void setVoice(() => api.writeVoice(store.id, s.id), 'Couldn’t turn on its voice');
		else if (act !== 'wait') voiceAsk = voiceAsk === s.id ? null : s.id;
	}
	function voiceTitle(s: Source): string {
		const act = chipAction(voice, s);
		if (act === 'start') return 'Use this book’s voice: CRAM writes a short card from 15–20 of its pages that the tutor, notes and quizzes follow';
		if (act === 'replace') return `Use this book’s voice instead of ${voice?.sourceName}’s`;
		if (act === 'wait') return 'Another book’s voice card is being written';
		if (voice?.status === 'failed') return `The card wasn’t written: ${voice.error}`;
		if (voice?.status === 'writing') return 'Writing the voice card from this book';
		return 'The tutor, notes and quizzes follow this book’s voice. Click to turn it off.';
	}

	// the comment being written: one source at a time
	let commenting = $state<string | null>(null);
	let draft = $state('');
	let saving = $state(false);
	function openComment(s: Source) {
		commenting = s.id;
		draft = s.note ?? '';
	}
	async function saveComment(s: Source) {
		saving = true;
		try {
			put(await api.patchSource(s.id, { note: draft }));
			commenting = null;
		} catch (err) {
			ui.say(`Couldn’t save the comment: ${message(err)}`);
		} finally {
			saving = false;
		}
	}
	function commentKey(e: KeyboardEvent, s: Source) {
		if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
			e.preventDefault();
			void saveComment(s);
		} else if (e.key === 'Escape') {
			e.preventDefault();
			commenting = null;
		}
	}

	// Rebuild the map: what came in since it was built (only when that is known), a note and this run's effort
	const since = $derived(addedSince(g.sources, g.mapBuiltAt ?? null));
	let instructions = $state('');
	let effort = $state<Effort>(live.course(page.params.id ?? '').graph.value?.course.settings.effort ?? 'normal');
	let building = $state(false);
	async function rebuild() {
		building = true;
		try {
			const c = await api.build(store.id, instructions.trim(), { effort });
			store.upsertChat(c);
			ui.dock.open({ courseId: store.id, chatId: c.id });
			instructions = '';
		} catch (e) {
			ui.say(`Couldn’t start the builder: ${message(e)}`);
		} finally {
			building = false;
		}
	}

	// each box in a colour of the look, the same kind always the same colour
	const TONE: Record<SourceKind, 1 | 2 | 3> = { textbook: 1, syllabus: 2, slides: 3, notes: 2, pastExam: 3, link: 1, other: 1 };
	const toneOf = (k: SourceKind) => [ink.a1, ink.a2, ink.a3][TONE[k] - 1];
	const nextTone = (k: SourceKind) => [ink.a1, ink.a2, ink.a3][TONE[k] % 3];
	const KINDS = SOURCE_KINDS.map((k) => ({ value: k.value, label: k.label }));
	const total = $derived(bytes(g.sources.reduce((t, s) => t + s.bytes, 0)));
	const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
</script>

{#snippet removeAsk(list: Source[], what: string)}
	<div class="ask" role="group" aria-label="Remove">
		<span>Remove {what}?</span>
		<button type="button" class="dx-link warn" onclick={() => removeSources(list)}>Remove</button>
		<button type="button" class="dx-link" onclick={() => (confirm = null)}>Keep</button>
	</div>
{/snippet}

{#snippet source(s: Source, sub: boolean)}
	{@const mine = chipAction(voice, s) === 'off' && offersVoice(voice, s)}
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
	<li class="row" class:sub class:priority={s.priority} class:selected={selected.has(s.id)} onclick={(e) => rowClick(e, [s.id])} onmousedown={noShiftText}>
		<span class="lead">
			<SourceThumb {s} />
			<input type="checkbox" class="pick" checked={selected.has(s.id)} aria-label={`Select ${s.name}`} onclick={(e) => pick(s.id, e.shiftKey)} />
		</span>
		<span class="main">
			<span class="title">
				<a href="/c/{store.id}/sources/{s.id}" class="name" title={`${s.name}: open it in the reader`}>{s.name}</a>
				<a href={api.sourceUrl(s.id)} target="_blank" rel="noreferrer" class="raw" title={s.kind === 'link' ? 'Open the page in a new tab' : 'Open the file in a new tab'} aria-label={`Open ${s.name} in a new tab`}><ExternalLink size={13} aria-hidden="true" /></a>
			</span>
			<span class="meta"
				>{s.kind === 'link' ? s.path.replace(/^https?:\/\//, '').split('/')[0] : bytes(s.bytes)} · added
				<button type="button" class="day" title="Select all added this day" onclick={() => pickBatch(addedOn(listed, 'on', dayKey(s.addedAt)))}>{date(s.addedAt)}</button></span
			>
			{#if s.accepted === false}
				<span class="closed"
					><span title="It came in an imported course. The agents don't open it until you allow it.">Agents don’t open it yet</span>
					<Button size="md" busy={allowing === s.id} disabled={allowing !== null} onclick={() => allow(s)}>Allow</Button></span
				>
			{/if}
			{#if s.note && commenting !== s.id}<span class="note">{s.note}</span>{/if}
		</span>
		<!-- what is set on it stays showing; the rest of its actions come with the pointer or focus -->
		<span class="acts">
			<button
				type="button"
				class="dx-icon act"
				class:set={s.priority}
				aria-pressed={!!s.priority}
				title={s.priority ? 'Priority: the agents use this one first. Click to take it back.' : 'Make it a priority: listed first, and the agents use it first'}
				aria-label={s.priority ? 'Priority' : 'Prioritize'}
				onclick={() => flagAll([s])}><Flag /></button
			>
			<button
				type="button"
				class="dx-icon act"
				class:set={!!s.note}
				aria-pressed={commenting === s.id}
				aria-expanded={commenting === s.id}
				title={s.note ? 'Edit the comment for the agents' : 'A comment for the agents: what to use it for, which parts matter'}
				aria-label={s.note ? 'Edit comment' : 'Comment'}
				onclick={() => (commenting === s.id ? (commenting = null) : openComment(s))}><MessageSquare /></button
			>
			{#if offersVoice(voice, s)}
				{@const act = chipAction(voice, s)}
				<button
					type="button"
					class="dx-icon act"
					class:set={mine}
					aria-pressed={mine}
					aria-expanded={act === 'replace' || mine ? voiceAsk === s.id : undefined}
					disabled={act === 'wait' || voicing || (agentOff && !mine)}
					title={voiceTitle(s)}
					aria-label={mine ? { writing: 'Writing voice', failed: 'Voice failed', ready: 'Voice on', off: 'Voice' }[voice?.status ?? 'off'] : 'Voice'}
					onclick={() => voiceClick(s)}
					>{#if mine && voice?.status === 'writing'}<Loader kind="scan" size={14} label="Writing the voice card" />{:else}<Feather />{/if}</button
				>
			{/if}
			{#if s.kind !== 'link'}
				<span class="kind"><Select look="chip" options={KINDS} value={s.kind} label={`Kind of ${s.name}`} title="What kind of source it is: it goes in that box" onchange={(k) => retype([s], k)} /></span>
			{/if}
			<button type="button" class="dx-icon act warn-hover" aria-expanded={confirm === s.id} title="Remove it" aria-label={`Remove ${s.name}`} onclick={() => (confirm = confirm === s.id ? null : s.id)}><Trash /></button>
		</span>
		{#if confirm === s.id}{@render removeAsk([s], 'it')}{/if}
		{#if voiceAsk === s.id}
			<div class="ask" role="group" aria-label="Voice">
				{#if chipAction(voice, s) === 'replace'}
					<span>Replace {voice?.sourceName}’s voice card with this book’s?</span>
					<button type="button" class="dx-link warn" onclick={() => setVoice(() => api.writeVoice(store.id, s.id), 'Couldn’t turn on its voice')}>Replace</button>
				{:else}
					<span>Turn Voice off? Its card goes.</span>
					<button type="button" class="dx-link warn" onclick={() => setVoice(() => api.voiceOff(store.id), 'Couldn’t turn Voice off')}>Turn off</button>
					<a class="dx-link" href="/c/{store.id}/settings#voice">See the card</a>
				{/if}
				<button type="button" class="dx-link" onclick={() => (voiceAsk = null)}>Keep</button>
			</div>
		{/if}
		{#if commenting === s.id}
			<div class="comment">
				<textarea
					class="dx-textarea"
					bind:value={draft}
					rows="2"
					maxlength="2000"
					{@attach (el) => el.focus()}
					aria-label={`Comment on ${s.name}`}
					placeholder="Only chapters 4–6 are on the exam. Use its notation for the questions."
					onkeydown={(e) => commentKey(e, s)}
				></textarea>
				<div class="comment-actions">
					<Button busy={saving} disabled={saving || draft.trim() === (s.note ?? '')} onclick={() => saveComment(s)}>Save comment</Button>
					{#if s.note}<button type="button" class="dx-link" disabled={saving} onclick={() => ((draft = ''), saveComment(s))}>Delete comment</button>{/if}
					<button type="button" class="dx-link" onclick={() => (commenting = null)}>Cancel</button>
					<span class="dx-hint">Ctrl Enter saves · the agents read it</span>
				</div>
			</div>
		{/if}
	</li>
{/snippet}

{#snippet run(r: Run)}
	{@const ids = rowIds(r)}
	{@const some = ids.filter((id) => selected.has(id)).length}
	{@const flagged = r.items.every((s) => s.priority)}
	{@const open = unfolded.has(r.id)}
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
	<li class="row run" class:priority={flagged} class:selected={some === ids.length} onclick={(e) => rowClick(e, ids)} onmousedown={noShiftText}>
		<span class="lead">
			<span class="fan">{#each r.items.slice(0, 3).reverse() as p (p.id)}<SourceThumb s={p} />{/each}</span>
			<input
				type="checkbox"
				class="pick"
				checked={some === ids.length}
				indeterminate={some > 0 && some < ids.length}
				aria-label={`Select the ${r.items.length} photos`}
				onclick={() => pickBatch(ids)}
			/>
		</span>
		<span class="main">
			<span class="title"><span class="name" title={r.name}>{r.name}</span></span>
			<span class="meta"
				>{r.items.length} photos · {bytes(r.bytes)} · added
				<button type="button" class="day" title="Select all added this day" onclick={() => pickBatch(addedOn(listed, 'on', dayKey(r.addedAt)))}>{date(r.addedAt)}</button></span
			>
			<span class="strip">
				{#each r.items as p (p.id)}
					<a href="/c/{store.id}/sources/{p.id}" class="pic" title={`${p.name}: open it in the reader`} aria-label={`Open ${p.name}`}><SourceThumb s={p} w={52} h={40} /></a>
				{/each}
			</span>
		</span>
		<span class="acts">
			<button type="button" class="dx-icon act" class:set={flagged} aria-pressed={flagged} title={flagged ? 'All of them are a priority. Click to take it back.' : 'Make all of them a priority'} aria-label={flagged ? 'Priority' : 'Prioritize all'} onclick={() => flagAll(r.items)}><Flag /></button>
			<span class="kind"><Select look="chip" options={KINDS} value={r.items[0].kind} label="Kind of the photos" title="What kind of source they are: they go in that box" onchange={(k) => retype(r.items, k)} /></span>
			<button
				type="button"
				class="dx-icon act"
				aria-expanded={open}
				title={open ? 'Fold them back into one row' : 'A row for each photo: comment on one, prioritize or remove one'}
				aria-label={open ? 'Fold the photos' : 'Show each photo'}
				onclick={() => (unfolded = toggled(unfolded, r.id))}>{#if open}<ChevronUp />{:else}<ChevronDown />{/if}</button
			>
			<button type="button" class="dx-icon act warn-hover" aria-expanded={confirm === r.id} title="Remove all of them" aria-label={`Remove the ${r.items.length} photos`} onclick={() => (confirm = confirm === r.id ? null : r.id)}><Trash /></button>
		</span>
		{#if confirm === r.id}{@render removeAsk(r.items, `these ${r.items.length} photos`)}{/if}
	</li>
	{#if open}
		{#each r.items as p (p.id)}{@render source(p, true)}{/each}
	{/if}
{/snippet}

<!-- svelte-ignore a11y_no_static_element_interactions (a drop target; files also come by the bar's Choose files) -->
<div
	class="wrap"
	ondragenter={(e) => {
		if (!carriesFiles(e)) return;
		e.preventDefault();
		dragDepth++;
	}}
	ondragover={(e) => {
		if (carriesFiles(e)) e.preventDefault();
	}}
	ondragleave={(e) => {
		if (carriesFiles(e)) dragDepth = Math.max(0, dragDepth - 1);
	}}
	ondrop={(e) => {
		if (!carriesFiles(e)) return;
		e.preventDefault();
		dragDepth = 0;
		void addFiles(e.dataTransfer?.files);
	}}
>
	<section class="page dx-pane">
		<div class="body">
			<header class="head">
				<div>
					<h1 class="dx-title">Sources</h1>
					<p class="dx-soft">What the agents read. Each unit points back to where it’s taught.</p>
				</div>
				{#if g.sources.length}<span class="total dx-label num">{plural(g.sources.length, 'source')} · {total}</span>{/if}
			</header>

			<form class="addbar" onsubmit={submitTyped}>
				<Globe aria-hidden="true" />
				<input
					type="text"
					bind:value={typed}
					placeholder="Paste a link or some text to add it"
					aria-label="A web page, a video or some text to add"
					aria-invalid={linkError ? 'true' : undefined}
					oninput={() => (linkError = null)}
					onpaste={pasted}
					autocomplete="off"
				/>
				{#if reading}
					<Button type="submit" busy={linking} disabled={linking}>{reading.kind === 'link' ? 'Add link' : 'Add as text…'}</Button>
				{/if}
				<span class="ways">
					<button type="button" class="dx-link" onclick={() => picker?.click()}><Upload aria-hidden="true" />Choose files</button>
					<button type="button" class="dx-link" onclick={() => openText('')}><ClipboardPaste aria-hidden="true" />Paste text</button>
					<span class="dx-hint">or drop files anywhere on the page</span>
				</span>
				<input bind:this={picker} type="file" multiple hidden onchange={(e) => (addFiles(e.currentTarget.files), (e.currentTarget.value = ''))} />
			</form>
			{#if linkError}<p class="dx-hint bad" role="alert">{linkError}</p>{/if}
			{#if adding.length}
				<div class="adding" role="status">
					{#if uploading}
						<Loader kind="scan" size={14} label="Adding" />
						<span>Adding {adding.length === 1 ? adding[0].file.name : `${adding[0].file.name} and ${plural(adding.length - 1, 'more', 'more')}`}…</span>
					{:else if addError}
						<span class="bad">Couldn’t add {adding.length === 1 ? adding[0].file.name : `${adding.length} files`}: {addError}</span>
						<button type="button" class="dx-link" onclick={() => upload(adding)}>Try again</button>
						<button type="button" class="dx-link" onclick={() => ((adding = []), (addError = null))}>Dismiss</button>
					{/if}
				</div>
			{/if}

			{#if g.sources.length}
				<div class="tools">
					<input
						type="checkbox"
						class="pick all"
						checked={chosen.length > 0 && chosen.length === listed.length}
						indeterminate={chosen.length > 0 && chosen.length < listed.length}
						aria-label="Select all shown"
						title="Select all shown"
						onclick={pickAll}
					/>
					<Select look="chip" options={SORTS} value={arranged.sort} label="Sort" title="Sort" onchange={(v) => arrange({ sort: v })}>
						{#snippet icon()}<ArrowDownUp size={12} aria-hidden="true" />{/snippet}
					</Select>
					<Select look="chip" options={filters.map((f) => ({ ...f, label: `${f.label} · ${f.count}` }))} value={filter} label="Show" title="Show" onchange={(v) => arrange({ filter: v })}>
						{#snippet icon()}<ListFilter size={12} aria-hidden="true" />{/snippet}
					</Select>
					<button type="button" class="dx-chip" aria-pressed={dating} aria-expanded={dating} title="Select by the day they were added" onclick={() => (dating = !dating)}
						><CalendarRange size={12} aria-hidden="true" /><span>By date</span></button
					>
					{#if chosen.length}
						<span class="picked" role="status">
							<span class="dx-label">{chosen.length} selected</span>
							{#if confirmMany}
								<button type="button" class="dx-link warn" onclick={() => removeSources(chosen)}>Remove {plural(chosen.length, 'source')}</button>
								<button type="button" class="dx-link" onclick={() => (confirmMany = false)}>Keep</button>
							{:else}
								<button type="button" class="dx-link" onclick={() => (confirmMany = true)}>Remove</button>
								<button type="button" class="dx-link" onclick={() => (selected = new Set())}>Clear</button>
							{/if}
						</span>
					{/if}
				</div>
				{#if dating}
					<div class="dates">
						<Segmented
							options={[
								{ value: 'on', label: 'On' },
								{ value: 'before', label: 'Before' },
								{ value: 'after', label: 'After' }
							]}
							bind:value={when}
							label="Added"
						/>
						<input class="dx-input" type="date" bind:value={day} aria-label="Day added" />
						<Button variant="secondary" size="lg" disabled={!onDay.length} onclick={() => pickBatch(onDay)}>Select {onDay.length}</Button>
					</div>
				{/if}

				<div class="shelves" class:selecting={chosen.length > 0}>
					{#each boxes as b (b.kind)}
						{@const all = opened.has(b.kind)}
						{@const rows = all ? b.rows : b.preview}
						<section class="shelf" style:--tone="var(--dx-a{TONE[b.kind]})" aria-labelledby="shelf-{b.kind}">
							<header class="band">
								<span class="dith" aria-hidden="true"><DitherFill ramp="up" from={0.05} to={0.85} cell={3} colors={[toneOf(b.kind), nextTone(b.kind)]} /></span>
								<h2 id="shelf-{b.kind}" class="dx-pixel">{b.label}</h2>
								<span class="count dx-label num">{b.bytes ? `${b.sources} · ${bytes(b.bytes)}` : b.sources}</span>
							</header>
							<ul class="rows">
								{#each rows as r (r.id)}
									{#if isRun(r)}{@render run(r)}{:else}{@render source(r, false)}{/if}
								{/each}
							</ul>
							{#if b.rows.length > b.preview.length}
								<button type="button" class="more dx-dith" aria-expanded={all} onclick={() => (opened = toggled(opened, b.kind) as Set<SourceKind>)}
									>{#if all}Show the recent {b.preview.length}<ChevronUp aria-hidden="true" />{:else}Show all {b.rows.length}<ChevronDown aria-hidden="true" />{/if}</button
								>
							{/if}
						</section>
					{/each}
				</div>
			{:else}
				<button type="button" class="empty" onclick={() => picker?.click()}>
					<span class="dith" aria-hidden="true"><DitherFill ramp="up" from={0} to={0.6} cell={3} colors={ink.sweep} /></span>
					<Upload aria-hidden="true" />
					<span class="big">No sources yet</span>
					<span class="dx-hint">Drop the syllabus, the textbook, past exams or your notes anywhere on this page, or click to choose them.</span>
				</button>
			{/if}
		</div>

		<footer class="foot" class:fresh={!!since?.length}>
			<RefreshCw aria-hidden="true" />
			<p class="said">
				{#if since && g.mapBuiltAt}
					{#if since.length}<b>{plural(since.length, 'source')} added</b> since the map was built on {date(g.mapBuiltAt)}.
					{:else}Nothing added since the map was built on {date(g.mapBuiltAt)}.{/if}
				{:else}
					The builder re-reads every source and adds or adjusts units and links. Your progress stays.
				{/if}
			</p>
			<input class="dx-input note" bind:value={instructions} placeholder="Anything it should know (optional)" aria-label="A note for the builder" />
			{#if canThink(live.agent.value, g.course.settings.model)}
				<span class="effort" title="How much effort the builder puts in. More is slower and uses more of your plan.">
					<span class="dx-label">Effort</span>
					<Select look="chip" options={EFFORTS.map((e) => ({ value: e, label: EFFORT_LABEL[e] }))} bind:value={effort} label="Effort" />
				</span>
			{/if}
			<Button
				variant={since?.length ? 'primary' : 'secondary'}
				size="lg"
				busy={building}
				disabled={agentOff || !g.sources.length}
				title={agentOff ? 'The agents are off' : 'The builder re-reads everything and adds or adjusts units and links. Your progress stays.'}
				onclick={rebuild}>Rebuild the map</Button
			>
		</footer>
	</section>
	{#if dragDepth > 0}
		<div class="dropall" aria-hidden="true">
			<span class="pill dx-pane dx-raised"><Upload />Drop to add to {g.course.title}</span>
		</div>
	{/if}
</div>

{#if texting}
	<Sheet title="Add text" about="Kept as a note beside the other sources; the agents read it like any of them." onclose={() => (texting = false)} width={720}>
		<div class="text-form">
			<!-- svelte-ignore a11y_autofocus -->
			<input class="dx-input" type="text" bind:value={pastedTitle} placeholder="Title (optional), e.g. Lecture 12 notes" aria-label="Title for the text" autocomplete="off" autofocus />
			<textarea class="dx-textarea" bind:value={pastedText} rows="12" aria-label="Text for the agents to read" placeholder="Paste an excerpt, your notes, a page of the textbook…"></textarea>
		</div>
		{#snippet footer()}
			<Button variant="quiet" onclick={() => (texting = false)}>Cancel</Button>
			<Button variant="primary" disabled={!pastedText.trim()} onclick={addText}>Add text</Button>
		{/snippet}
	</Sheet>
{/if}

<style>
	/* the page fills its pane; the boxes take what width there is, capped only where they would spread too thin */
	.wrap {
		position: absolute;
		inset: 0;
	}
	.page {
		position: absolute;
		inset: 0;
		overflow: auto;
		display: flex;
		flex-direction: column;
		font-size: 15px;
		--dx-tap: 40px;
	}
	@media (pointer: coarse) {
		.page {
			--dx-tap: 44px;
		}
	}
	.body {
		flex: 1;
		display: grid;
		align-content: start;
		gap: 18px;
		inline-size: min(100%, 1640px);
		margin-inline: auto;
		padding: 28px 32px 32px;
	}
	.head {
		display: flex;
		align-items: flex-end;
		gap: 20px;
	}
	.head > div {
		flex: 1;
		min-inline-size: 0;
	}
	.head p {
		margin-block-start: 8px;
	}
	.total {
		flex: none;
		color: var(--dx-ink-3);
	}

	/* the add bar: links and text in one field, files by the picker or dropped anywhere */
	.addbar {
		display: flex;
		align-items: center;
		gap: 10px;
		min-block-size: 46px;
		padding: 4px 6px 4px 14px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-sunk);
	}
	.addbar:focus-within {
		border-color: var(--dx-line-3);
	}
	.addbar > :global(svg) {
		flex: none;
		inline-size: 16px;
		block-size: 16px;
		color: var(--dx-ink-3);
	}
	.addbar input[type='text'] {
		flex: 1;
		min-inline-size: 8ch;
		block-size: 36px;
		padding: 0;
		border: 0;
		background: none;
		color: var(--dx-ink);
		font: inherit;
		outline: none;
	}
	.addbar input::placeholder {
		color: var(--dx-ink-3);
	}
	.ways {
		display: flex;
		align-items: center;
		gap: 14px;
		padding-inline: 8px 6px;
		white-space: nowrap;
	}
	.ways .dx-link {
		display: inline-flex;
		align-items: center;
		gap: 6px;
	}
	.ways :global(svg) {
		inline-size: 13px;
		block-size: 13px;
	}
	.adding {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 12px;
		margin-block-start: -8px;
		font-size: 14px;
		color: var(--dx-ink-2);
	}
	.bad {
		color: var(--dx-a2);
	}
	p.bad {
		margin: -10px 0 0;
	}

	.tools,
	.dates {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px;
		padding-inline-start: 2px;
	}
	.picked {
		display: flex;
		align-items: center;
		gap: 14px;
		margin-inline-start: auto;
	}
	.dates .dx-input {
		flex: none;
		inline-size: auto;
	}

	/* a box per kind: as many across as fit at 440px or more, each starting at the top of its row */
	.shelves {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 440px), 1fr));
		gap: 16px;
		align-items: start;
	}
	/* the box: a band of its colour's dither over a pane, as a course is on Home, its name in pixel type */
	.shelf {
		display: grid;
		min-inline-size: 0;
		border: 1px solid var(--dx-line);
		background: color-mix(in oklch, var(--dx-pane-solid) 72%, transparent);
	}
	.band {
		position: relative;
		isolation: isolate;
		display: flex;
		align-items: flex-end;
		gap: 12px;
		min-block-size: 58px;
		padding: 12px 16px 10px;
		overflow: hidden;
		border-block-end: 1px solid var(--dx-line);
		background: color-mix(in oklch, var(--tone) 9%, transparent);
	}
	.band .dith {
		position: absolute;
		inset: 0;
		z-index: -1;
		opacity: 0.7;
		/* the dither fades out under the words on the left */
		mask: linear-gradient(to right, transparent 10%, #000 70%);
	}
	.band h2 {
		flex: 1;
		min-inline-size: 0;
		margin: 0;
		font-size: 21px;
		font-weight: 400;
		line-height: 1.1;
		color: var(--dx-ink);
	}
	/* over the densest dither: on a chip of the pane so it reads */
	.count {
		flex: none;
		padding: 2px 7px;
		background: var(--dx-pane-solid);
		color: var(--dx-ink-2);
	}
	.rows {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.more {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 6px;
		min-block-size: 38px;
		border: 0;
		border-block-start: 1px solid var(--dx-line);
		background: none;
		color: var(--dx-ink-2);
		font: 12.5px var(--dx-mono);
		cursor: pointer;
	}
	.more:hover {
		color: var(--dx-ink);
	}
	.more :global(svg) {
		inline-size: 14px;
		block-size: 14px;
	}

	/* a source's row: its picture, name and size; its actions over its end while pointed at or focused */
	.row {
		position: relative;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 4px 14px;
		min-block-size: 66px;
		padding: 10px 14px;
		transition: background-color 120ms var(--dx-ease);
	}
	.row + .row {
		border-block-start: 1px solid var(--dx-line);
	}
	.row:hover,
	.row:focus-within {
		background-color: color-mix(in oklch, var(--dx-ink) 3%, transparent);
	}
	/* a priority source: the box's colour down its edge */
	.row.priority {
		box-shadow: inset 2px 0 0 var(--dx-accent);
	}
	.row.selected {
		background-color: color-mix(in oklch, var(--dx-accent) 10%, transparent);
	}
	.row.sub {
		margin-inline-start: 30px;
		border-inline-start: 1px solid var(--dx-line-2);
	}
	/* the picture gives way to a box on hover, on focus, once anything is selected, or when it is */
	.lead {
		position: relative;
		display: grid;
		place-items: center;
		flex: none;
	}
	.lead .pick {
		position: absolute;
		inset-block-start: -5px;
		inset-inline-start: -6px;
		opacity: 0;
	}
	.row:hover .pick,
	.row:focus-within .pick,
	.selecting .pick,
	.row.selected .pick {
		opacity: 1;
	}
	.fan {
		display: grid;
		margin-inline-end: 6px;
	}
	.fan > :global(*) {
		grid-area: 1 / 1;
		box-shadow: -2px 2px 6px -2px oklch(0 0 0 / 0.6);
	}
	.fan > :global(:nth-child(1)) {
		translate: 6px -4px;
		rotate: 6deg;
	}
	.fan > :global(:nth-child(2)) {
		translate: 3px -2px;
		rotate: 3deg;
	}
	.main {
		flex: 1;
		min-inline-size: 0;
		display: grid;
		gap: 3px;
	}
	.title {
		display: flex;
		align-items: center;
		gap: 6px;
		min-inline-size: 0;
	}
	.name {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 15.5px;
		color: var(--dx-ink);
	}
	a.name {
		text-decoration: none;
	}
	a.name:hover {
		text-decoration: underline;
	}
	.raw {
		display: inline-grid;
		place-items: center;
		flex: none;
		color: var(--dx-ink-3);
	}
	.raw:hover {
		color: var(--dx-ink);
	}
	.meta {
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
		font: 12px var(--dx-mono);
		color: var(--dx-ink-3);
	}
	.day {
		padding: 0;
		border: 0;
		background: none;
		font: inherit;
		color: inherit;
		cursor: pointer;
	}
	.day:hover {
		color: var(--dx-ink);
		text-decoration: underline dotted;
		text-underline-offset: 0.25em;
	}
	.note {
		color: var(--dx-ink-2);
		font-size: 14px;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
	.closed {
		display: flex;
		align-items: center;
		gap: 10px;
		font-size: 13px;
		color: var(--dx-ink-2);
	}
	.strip {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		margin-block-start: 5px;
	}
	.pic {
		display: inline-grid;
		border-radius: 2px;
		transition: translate 120ms var(--dx-ease);
	}
	.pic:hover,
	.pic:focus-visible {
		translate: 0 -2px;
		outline: 1px solid var(--dx-line-3);
	}

	/*
	 * The actions: a raised strip over the row's end while it is pointed at or holds focus. At rest only what is set
	 * on the source shows (its lit flag, its comment, its voice), as plain marks; on touch the strip always shows.
	 */
	.acts {
		position: absolute;
		inset-block-start: 10px;
		inset-inline-end: 8px;
		display: flex;
		align-items: center;
		gap: 2px;
		padding-inline-start: 28px;
		background: linear-gradient(to right, transparent, var(--dx-pane-solid) 26px);
		pointer-events: none;
	}
	.acts .set {
		color: var(--dx-accent-ink);
	}
	.row:hover > .acts,
	.row:focus-within > .acts {
		pointer-events: auto;
	}
	/* at rest: only the marks, plain and at the row's end, over nothing (the name's link takes focus first, which
	   brings the rest in for the keyboard) */
	@media (hover: hover) {
		.row:not(:hover):not(:focus-within) > .acts {
			background: none;
		}
		.row:not(:hover):not(:focus-within) > .acts > :not(.set) {
			display: none;
		}
		.row:not(:hover):not(:focus-within) > .acts > .set {
			border-color: transparent;
			background: none;
		}
		.row:hover > .acts > *,
		.row:focus-within > .acts > * {
			animation: acts-in 140ms var(--dx-ease);
		}
	}
	@keyframes acts-in {
		from {
			opacity: 0;
			translate: 4px 0;
		}
	}
	.act {
		--dx-tap: 32px;
		color: var(--dx-ink-3);
	}
	.act :global(svg) {
		inline-size: 15px;
		block-size: 15px;
	}
	.act:hover {
		color: var(--dx-ink);
	}
	.warn-hover:hover {
		color: var(--dx-a2);
	}
	.kind :global(.dx-chip),
	.kind :global(button) {
		min-block-size: 28px;
		font-size: 11.5px;
	}
	@media (hover: none) {
		.acts {
			position: static;
			flex-basis: 100%;
			justify-content: flex-end;
			padding: 0;
			background: none;
			pointer-events: auto;
		}
		.lead .pick {
			opacity: 1;
		}
	}
	.warn {
		color: var(--dx-a2);
	}
	.comment,
	.ask {
		flex-basis: 100%;
		padding-inline-start: 48px;
	}
	.comment {
		display: grid;
		gap: 8px;
		padding-block: 6px 2px;
	}
	.ask {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 12px;
		font-size: 14px;
		color: var(--dx-ink-2);
	}
	.comment-actions {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 12px;
	}
	/* a square box like dx Check's: checked fills with the accent, part of the shown selected shows a bar */
	.pick {
		appearance: none;
		flex: none;
		inline-size: 16px;
		block-size: 16px;
		margin: 0;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r-sm);
		background: var(--dx-sunk);
		cursor: pointer;
	}
	.pick:hover {
		border-color: var(--dx-line-3);
	}
	.pick:checked {
		border-color: var(--dx-accent);
		background: var(--dx-accent);
		box-shadow: inset 0 0 0 2px var(--dx-sunk);
	}
	.pick:indeterminate {
		border-color: var(--dx-accent);
		background: linear-gradient(var(--dx-accent), var(--dx-accent)) center / 8px 2px no-repeat var(--dx-sunk);
	}
	.pick:focus-visible {
		outline: 1px solid var(--dx-accent-ink);
		outline-offset: 1px;
	}
	.pick.all {
		margin-inline: 2px 4px;
	}

	/* nothing yet: the whole space invites a drop */
	.empty {
		position: relative;
		isolation: isolate;
		display: grid;
		justify-items: center;
		gap: 10px;
		padding: 64px 24px;
		overflow: hidden;
		border: 1px dashed var(--dx-line-3);
		background: var(--dx-sunk);
		color: var(--dx-ink-2);
		font: inherit;
		text-align: center;
		cursor: pointer;
	}
	.empty .dith {
		position: absolute;
		inset: 0;
		z-index: -1;
		opacity: 0.35;
	}
	.empty > :global(svg) {
		inline-size: 22px;
		block-size: 22px;
	}
	.empty .big {
		font-size: 17px;
		color: var(--dx-ink);
	}

	/* Rebuild the map: a bar along the foot of the page, lit when something came in since the last build */
	.foot {
		position: sticky;
		inset-block-end: 0;
		z-index: 3;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px 14px;
		padding: 12px 22px;
		border-block-start: 1px solid var(--dx-line-2);
		background: var(--dx-pane-2);
		box-shadow: 0 -14px 40px -18px oklch(0 0 0 / 0.7);
	}
	.foot.fresh {
		border-block-start-color: color-mix(in oklch, var(--dx-accent) 55%, transparent);
	}
	.foot > :global(svg) {
		flex: none;
		inline-size: 16px;
		block-size: 16px;
		color: var(--dx-ink-3);
	}
	.foot.fresh > :global(svg) {
		color: var(--dx-accent-ink);
	}
	.said {
		flex: 0 1 auto;
		margin: 0;
		max-inline-size: 52ch;
		font-size: 14px;
		color: var(--dx-ink-2);
	}
	.said b {
		font-weight: 500;
		color: var(--dx-ink);
	}
	.foot .note {
		flex: 1 1 220px;
		min-inline-size: 0;
	}
	.effort {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	/* files dragged over: the whole page is the drop zone */
	.dropall {
		position: absolute;
		z-index: 10;
		inset: 8px;
		display: grid;
		place-items: end center;
		padding-block-end: 96px;
		border: 2px dashed var(--dx-accent);
		background: color-mix(in oklch, var(--dx-accent) 6%, transparent);
		pointer-events: none;
	}
	.pill {
		display: inline-flex;
		align-items: center;
		gap: 10px;
		padding: 10px 18px;
		border: 1px solid var(--dx-accent);
		font-size: 15px;
	}
	.pill :global(svg) {
		inline-size: 16px;
		block-size: 16px;
		color: var(--dx-accent-ink);
	}
	.text-form {
		display: grid;
		gap: 10px;
	}

	@media (max-width: 760px) {
		.body {
			padding: 16px 12px 24px;
			font-size: 14px;
		}
		.addbar {
			flex-wrap: wrap;
			padding: 6px 10px;
		}
		.ways {
			flex-basis: 100%;
			flex-wrap: wrap;
			padding: 0 0 4px;
			white-space: normal;
		}
		.row {
			padding: 10px 12px;
		}
		.comment,
		.ask {
			padding-inline-start: 0;
		}
		/* a phone has no room to spare for a bar that stays: it sits after the boxes */
		.foot {
			position: static;
			padding: 12px;
		}
		.said {
			flex-basis: calc(100% - 30px);
		}
	}
</style>
