<script lang="ts">
	import Upload from '@lucide/svelte/icons/upload';
	import FileText from '@lucide/svelte/icons/file-text';
	import Globe from '@lucide/svelte/icons/globe';
	import ImageIcon from '@lucide/svelte/icons/image';
	import Video from '@lucide/svelte/icons/video';
	import ArrowDownUp from '@lucide/svelte/icons/arrow-down-up';
	import ListFilter from '@lucide/svelte/icons/list-filter';
	import CalendarRange from '@lucide/svelte/icons/calendar-range';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import Flag from '@lucide/svelte/icons/flag';
	import MessageSquare from '@lucide/svelte/icons/message-square';
	import Feather from '@lucide/svelte/icons/feather';
	import { page } from '$app/state';
	import Button from '#lib/dx/Button.svelte';
	import Select from '#lib/dx/Select.svelte';
	import Segmented from '#lib/dx/Segmented.svelte';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import Loader from '#lib/dx/Loader.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import { api, type Upload as UploadFile } from '#lib/api/client.ts';
	import { live, message } from '#lib/api/events.svelte.ts';
	import type { Source } from '#lib/api/bindings.ts';
	import { SOURCE_KINDS, guessKind, sourceKindLabel } from '#lib/model.ts';
	import { bytes, date, dayKey } from '#lib/format.ts';
	import { ui } from '#lib/ui.svelte.ts';
	import EffortSlider from '#lib/components/EffortSlider.svelte';
	import { pastedName } from '#lib/components/newcourse/pasted.ts';
	import { chipAction, offersVoice } from '#lib/components/voice/voice.ts';
	import {
		SORTS,
		addedOn,
		fileType,
		filterOptions,
		filterSources,
		parseArrangement,
		rangeSelect,
		sortSources,
		toggled,
		withAll,
		type Arrangement
	} from '#lib/components/sources/arrange.ts';

	/**
	 * The course's material: open, add (files, or a web page or video by its address), remove, and rebuild the map
	 * from it. A link that came in an imported course stays closed to the agents until it is allowed here. Any source
	 * can be flagged as a priority (listed first, and the agents use it first) and carry a comment for the agents.
	 * The list sorts and filters (by file type or label), remembered per course on this device; rows can be selected
	 * (a click, shift-click for a run, all shown, or everything added on, before or after a day) and removed together.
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

	// the selected rows; only the shown ones count, and changing the filter clears it
	let selected = $state<Set<string>>(new Set());
	let anchor: string | null = null;
	let confirmMany = $state(false);
	const chosen = $derived(listed.filter((s) => selected.has(s.id)));
	function pick(s: Source, shift: boolean) {
		selected = shift ? rangeSelect(listed.map((x) => x.id), selected, anchor, s.id) : toggled(selected, s.id);
		anchor = s.id;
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
	const OWN_CLICK = 'a, button, input, textarea, select, label, [role="combobox"], .comment, .ask';
	function rowClick(e: MouseEvent, s: Source) {
		if ((e.target as Element).closest(OWN_CLICK) || window.getSelection()?.toString()) return;
		pick(s, e.shiftKey);
	}
	async function removeMany() {
		const gone = chosen;
		const ids = new Set(gone.map((s) => s.id));
		confirmMany = false;
		selected = new Set();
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

	// select by the day they were added
	let dating = $state(false);
	let when = $state<'on' | 'before' | 'after'>('on');
	let day = $state(dayKey(Date.now()));
	const onDay = $derived(addedOn(listed, when, day));

	let pending = $state<(UploadFile & { key: number })[]>([]);
	let dragging = $state(false);
	let uploading = $state(false);
	let error = $state<string | null>(null);
	let picker = $state<HTMLInputElement>();
	let confirm = $state<string | null>(null);
	let instructions = $state('');
	// this run's effort, starting from the course's
	let effort = $state(live.course(page.params.id ?? '').graph.value?.course.settings.effort ?? 'normal');
	let building = $state(false);
	let n = 0;

	function add(list: FileList | null | undefined) {
		if (!list) return;
		for (const f of list) pending.push({ file: f, kind: guessKind(f.name), key: ++n });
	}

	// a text excerpt pasted or typed here becomes a Markdown file beside the others, named by its title if it has one
	let pastedText = $state('');
	let pastedTitle = $state('');
	function addText() {
		const t = pastedText.trim();
		if (!t) return;
		const title = pastedTitle.trim().replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 80).trim();
		const names = [...g.sources.map((s) => s.name), ...pending.map((p) => p.file.name)];
		const name = title ? `${title}.md` : pastedName(names);
		pending.push({ file: new File([t], name, { type: 'text/markdown' }), kind: 'notes', key: ++n });
		pastedText = '';
		pastedTitle = '';
	}
	async function upload() {
		uploading = true;
		error = null;
		try {
			const out = await api.uploadSources(store.id, pending.map(({ file, kind }) => ({ file, kind })));
			for (const s of out) if (!g.sources.some((x) => x.id === s.id)) g.sources.push(s);
			pending = [];
		} catch (e) {
			error = message(e);
		} finally {
			uploading = false;
		}
	}
	async function remove(s: Source) {
		const i = g.sources.findIndex((x) => x.id === s.id);
		g.sources.splice(i, 1);
		confirm = null;
		try {
			await api.deleteSource(s.id);
			if (store.voice.value?.sourceId === s.id) void store.voice.load();
		} catch (e) {
			g.sources.splice(i, 0, s);
			ui.say(`Couldn’t remove it: ${message(e)}`);
		}
	}

	let url = $state('');
	let linking = $state(false);
	let linkError = $state<string | null>(null);
	async function addLink(e: SubmitEvent) {
		e.preventDefault();
		const raw = url.trim();
		if (!raw) return;
		linking = true;
		linkError = null;
		try {
			const s = await api.addLink(store.id, { url: /^https?:\/\//i.test(raw) ? raw : `https://${raw}`, title: '' });
			if (!g.sources.some((x) => x.id === s.id)) g.sources.push(s);
			url = '';
		} catch (err) {
			linkError = message(err);
		} finally {
			linking = false;
		}
	}

	let allowing = $state<string | null>(null);
	async function allow(s: Source) {
		allowing = s.id;
		try {
			const a = await api.acceptSource(s.id);
			const i = g.sources.findIndex((x) => x.id === s.id);
			if (i >= 0) g.sources[i] = a;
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
	async function togglePriority(s: Source) {
		const before = { ...s };
		put({ ...s, priority: !s.priority });
		try {
			put(await api.patchSource(s.id, { priority: !before.priority }));
		} catch (err) {
			put(before);
			ui.say(`Couldn’t change its priority: ${message(err)}`);
		}
	}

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
</script>

<section class="page dx-pane">
	<header>
		<h1 class="dx-title">Sources</h1>
		<p class="dx-soft">What the agents read. Each unit points back to where it’s taught.</p>
	</header>

	{#if g.sources.length}
		<div class="tools">
			<input
				type="checkbox"
				class="pick"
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
						<button type="button" class="dx-link warn" onclick={removeMany}>Remove {chosen.length === 1 ? '1 source' : `${chosen.length} sources`}</button>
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
	{/if}

	<ul class="list" class:selecting={chosen.length > 0}>
		{#each listed as s (s.id)}
			{@const type = fileType(s)}
			<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
			<li
				class:priority={s.priority}
				class:selected={selected.has(s.id)}
				onclick={(e) => rowClick(e, s)}
				onmousedown={(e) => {
					// a shift-click picks a run of rows, not a run of text
					if (e.shiftKey && !(e.target as Element).closest(OWN_CLICK)) e.preventDefault();
				}}
			>
				<span class="lead">
					<span class="kind">
						{#if type === 'link'}<Globe size={18} aria-hidden="true" />{:else if type === 'video'}<Video size={18} aria-hidden="true" />{:else if type === 'image'}<ImageIcon size={18} aria-hidden="true" />{:else}<FileText size={18} aria-hidden="true" />{/if}
					</span>
					<input type="checkbox" class="pick" checked={selected.has(s.id)} aria-label={`Select ${s.name}`} onclick={(e) => pick(s, e.shiftKey)} />
				</span>
				<span class="main">
					<span class="title">
						<a href="/c/{store.id}/sources/{s.id}" class="name" title="Open it in the reader">{s.name}</a>
						<a href={api.sourceUrl(s.id)} target="_blank" rel="noreferrer" class="raw" title={s.kind === 'link' ? 'Open the page in a new tab' : 'Open the file in a new tab'} aria-label={`Open ${s.name} in a new tab`}><ExternalLink size={13} aria-hidden="true" /></a>
					</span>
					<span class="dx-label"
						>{s.kind === 'link' ? s.path.replace(/^https?:\/\//, '').split('/')[0] : bytes(s.bytes)} · added
						<button type="button" class="day" title="Select all added this day" onclick={() => pickBatch(addedOn(listed, 'on', dayKey(s.addedAt)))}>{date(s.addedAt)}</button></span
					>
					{#if s.note && commenting !== s.id}<span class="note">{s.note}</span>{/if}
				</span>
				<button
					type="button"
					class="dx-chip"
					aria-pressed={!!s.priority}
					title={s.priority ? 'Priority: the agents use this one first. Click to take it back.' : 'Make it a priority: listed first, and the agents use it first'}
					onclick={() => togglePriority(s)}><Flag size={12} aria-hidden="true" /><span>{s.priority ? 'Priority' : 'Prioritize'}</span></button
				>
				<button
					type="button"
					class="dx-chip"
					aria-pressed={commenting === s.id}
					aria-expanded={commenting === s.id}
					title="A comment for the agents: what to use it for, which parts matter"
					onclick={() => (commenting === s.id ? (commenting = null) : openComment(s))}><MessageSquare size={12} aria-hidden="true" /><span>{s.note ? 'Edit comment' : 'Comment'}</span></button
				>
				{#if offersVoice(voice, s)}
					{@const act = chipAction(voice, s)}
					{@const mine = act === 'off'}
					<button
						type="button"
						class="dx-chip"
						aria-pressed={mine}
						aria-expanded={act === 'replace' || mine ? voiceAsk === s.id : undefined}
						disabled={act === 'wait' || voicing || (agentOff && !mine)}
						title={voiceTitle(s)}
						onclick={() => voiceClick(s)}
						>{#if mine && voice?.status === 'writing'}<Loader kind="scan" size={12} label="Writing the voice card" />{:else}<Feather size={12} aria-hidden="true" />{/if}<span
							>{mine ? { writing: 'Writing voice', failed: 'Voice failed', ready: 'Voice on', off: 'Voice' }[voice?.status ?? 'off'] : 'Voice'}</span
						></button
					>
					{#if mine}<a class="dx-link" href="/c/{store.id}/settings#voice" title="See and edit the voice card">Card</a>{/if}
				{/if}
				{#if s.accepted === false}
					<span class="dx-hint closed" title="It came in an imported course. The agents don't open it until you allow it.">Agents don’t open it yet</span>
					<Button variant="secondary" busy={allowing === s.id} disabled={allowing !== null} onclick={() => allow(s)}>Allow</Button>
				{:else}
					<span class="dx-chip">{sourceKindLabel(s.kind)}</span>
				{/if}
				{#if confirm === s.id}
					<button type="button" class="dx-link warn" onclick={() => remove(s)}>Remove it</button>
					<button type="button" class="dx-link" onclick={() => (confirm = null)}>Keep</button>
				{:else}
					<button type="button" class="dx-link" onclick={() => (confirm = s.id)}>Remove</button>
				{/if}
				{#if voiceAsk === s.id}
					<div class="ask" role="group" aria-label="Voice">
						{#if chipAction(voice, s) === 'replace'}
							<span>Replace {voice?.sourceName}’s voice card with this book’s?</span>
							<button type="button" class="dx-link warn" onclick={() => setVoice(() => api.writeVoice(store.id, s.id), 'Couldn’t turn on its voice')}>Replace</button>
						{:else}
							<span>Turn Voice off? Its card goes.</span>
							<button type="button" class="dx-link warn" onclick={() => setVoice(() => api.voiceOff(store.id), 'Couldn’t turn Voice off')}>Turn off</button>
						{/if}
						<button type="button" class="dx-link" onclick={() => (voiceAsk = null)}>Keep</button>
					</div>
				{/if}
				{#if commenting === s.id}
					<div class="comment">
						<!-- svelte-ignore a11y_autofocus -->
						<textarea
							class="dx-textarea"
							bind:value={draft}
							rows="2"
							maxlength="2000"
							autofocus
							aria-label={`Comment on ${s.name}`}
							placeholder="Only chapters 4–6 are on the exam. Use its notation for the questions."
							onkeydown={(e) => commentKey(e, s)}
						></textarea>
						<div class="comment-actions">
							<Button variant="secondary" busy={saving} disabled={saving || draft.trim() === (s.note ?? '')} onclick={() => saveComment(s)}>Save comment</Button>
							{#if s.note}<button type="button" class="dx-link" disabled={saving} onclick={() => ((draft = ''), saveComment(s))}>Delete comment</button>{/if}
							<button type="button" class="dx-link" onclick={() => (commenting = null)}>Cancel</button>
							<span class="dx-hint">Ctrl Enter saves · the agents read it</span>
						</div>
					</div>
				{/if}
			</li>
		{:else}
			<li class="dx-hint">No sources yet.</li>
		{/each}
	</ul>

	<form class="link" onsubmit={addLink}>
		<Globe size={18} aria-hidden="true" />
		<input
			class="dx-input"
			type="text"
			inputmode="url"
			bind:value={url}
			placeholder="Add a web page or video: https://…"
			aria-label="A web page or video"
			aria-invalid={linkError ? 'true' : undefined}
			oninput={() => (linkError = null)}
			autocomplete="off"
		/>
		<Button type="submit" size="lg" busy={linking} disabled={!url.trim() || linking}>Add link</Button>
	</form>
	{#if linkError}<p class="dx-hint bad" role="alert">{linkError}</p>{/if}

	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		class="drop"
		class:on={dragging}
		ondragover={(e) => {
			e.preventDefault();
			dragging = true;
		}}
		ondragleave={() => (dragging = false)}
		ondrop={(e) => {
			e.preventDefault();
			dragging = false;
			add(e.dataTransfer?.files);
		}}
	>
		{#if dragging}<DitherFill ramp="center" from={0} to={0.5} cell={3} colors={ink.sweep} opacity={0.5} />{/if}
		<Upload size={20} aria-hidden="true" />
		<p>Drop more files here</p>
		<button type="button" class="dx-link" onclick={() => picker?.click()}>or choose files</button>
		<input bind:this={picker} type="file" multiple hidden onchange={(e) => add(e.currentTarget.files)} />
	</div>
	<section class="paste" aria-label="Add text">
		<span class="dx-label">Paste text</span>
		<input class="dx-input" type="text" bind:value={pastedTitle} placeholder="Title (optional), e.g. Lecture 12 notes" aria-label="Title for the text" autocomplete="off" />
		<textarea class="dx-textarea" bind:value={pastedText} rows="6" aria-label="Text for the agents to read" placeholder="Paste an excerpt, your notes, a page of the textbook…"></textarea>
		<div><Button size="lg" onclick={addText} disabled={!pastedText.trim()}>Add text</Button></div>
	</section>
	{#if pending.length}
		<ul class="list">
			{#each pending as f (f.key)}
				<li>
					<FileText size={18} aria-hidden="true" />
					<span class="main"><span class="name">{f.file.name}</span><span class="dx-label">{bytes(f.file.size)}</span></span>
					<Select look="chip" options={SOURCE_KINDS} bind:value={f.kind} label={`Kind of ${f.file.name}`} />
					<button type="button" class="dx-link" onclick={() => (pending = pending.filter((x) => x.key !== f.key))}>Drop</button>
				</li>
			{/each}
		</ul>
		{#if error}<div class="dx-error" role="alert"><span>Upload failed: {error}</span><button type="button" class="dx-link" onclick={upload}>Try again</button></div>{/if}
		<div><Button variant="secondary" size="lg" busy={uploading} onclick={upload}>Upload {pending.length === 1 ? 'the file' : `${pending.length} files`}</Button></div>
	{/if}

	<section class="rebuild">
		<h2 class="dx-label">Rebuild the map from sources</h2>
		<p class="dx-hint">The builder re-reads everything and adds or adjusts units and links. Your progress stays.</p>
		<textarea class="dx-textarea" bind:value={instructions} rows="2" placeholder="Anything it should know (optional)"></textarea>
		<EffortSlider bind:value={effort} model={g.course.settings.model} agent={live.agent.value} />
		<div><Button variant="secondary" size="lg" busy={building} disabled={agentOff || !g.sources.length} onclick={rebuild}>Rebuild the map</Button></div>
	</section>
</section>

<style>
	/* the page's width, capped only where rows would stretch too far to scan; fields and controls a notch up */
	.page {
		position: absolute;
		inset: 0;
		overflow: auto;
		padding: 28px 32px 48px;
		display: grid;
		grid-template-columns: minmax(0, 1240px);
		justify-content: center;
		align-content: start;
		gap: 22px;
		font-size: 15px;
		--dx-tap: 40px;
	}
	@media (pointer: coarse) {
		.page {
			--dx-tap: 44px;
		}
	}
	header p {
		margin-block-start: 8px;
	}
	.list {
		list-style: none;
		margin: 0;
		padding: 0;
		border: 1px solid var(--dx-line);
		container-type: inline-size;
	}
	.list li {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 14px;
		padding: 14px 18px;
		min-block-size: 68px;
	}
	/* a priority source: the accent down its edge */
	.list li.priority {
		box-shadow: inset 2px 0 0 var(--dx-accent);
	}
	/* a selected row: a faint accent wash */
	.list li.selected {
		background: color-mix(in oklch, var(--dx-accent) 10%, transparent);
	}
	.tools,
	.dates {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px;
		margin-block-end: -8px;
		/* lines the select-all box up with the rows' boxes */
		padding-inline-start: 19px;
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
	/* a row's type icon gives way to its box on hover, on focus, once anything is selected, or when it is */
	.lead {
		display: grid;
		place-items: center;
		flex: none;
		inline-size: 18px;
	}
	/* faded, it would still take the box's clicks (opacity lifts it above) */
	.lead .kind {
		pointer-events: none;
	}
	.lead > * {
		grid-area: 1 / 1;
		display: grid;
	}
	.lead .pick {
		opacity: 0;
	}
	.list li:hover .pick,
	.list li:focus-within .pick,
	.list.selecting .pick {
		opacity: 1;
	}
	.list li:hover .kind,
	.list li:focus-within .kind,
	.list.selecting .kind {
		opacity: 0;
	}
	.day {
		padding: 0;
		border: 0;
		background: none;
		font: inherit;
		letter-spacing: inherit;
		text-transform: inherit;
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
	.comment {
		flex-basis: 100%;
		display: grid;
		gap: 8px;
		padding-inline-start: 32px;
	}
	.ask {
		flex-basis: 100%;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 12px;
		padding-inline-start: 32px;
		font-size: 14px;
		color: var(--dx-ink-2);
	}
	.comment-actions {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 12px;
	}
	.list li + li {
		border-block-start: 1px solid var(--dx-line);
	}
	.list :global(svg) {
		flex: none;
		color: var(--dx-ink-3);
	}
	.main {
		flex: 1;
		min-inline-size: 0;
		display: grid;
		gap: 4px;
	}
	/* a narrow list (the dock open, a phone): the name takes its own line and the chips go under it */
	@container (max-width: 760px) {
		.main {
			flex-basis: calc(100% - 32px);
		}
	}
	.main .dx-label {
		font-size: 12.5px;
	}
	.name {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 16px;
		color: var(--dx-ink);
	}
	.title {
		display: flex;
		align-items: center;
		gap: 6px;
		min-inline-size: 0;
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
	.warn {
		color: var(--dx-a2);
	}
	.closed {
		white-space: nowrap;
	}
	.link {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.link :global(svg) {
		flex: none;
		color: var(--dx-ink-3);
	}
	.link input {
		flex: 1;
		min-inline-size: 0;
	}
	.paste {
		display: grid;
		gap: 10px;
	}
	/* the two section names */
	.paste > .dx-label,
	.rebuild h2 {
		font-size: 13px;
	}
	.bad {
		margin: -10px 0 0;
		color: var(--dx-a2);
	}
	.drop {
		position: relative;
		isolation: isolate;
		display: grid;
		justify-items: center;
		gap: 8px;
		padding: 30px 22px;
		border: 1px dashed var(--dx-line-3);
		background: var(--dx-sunk);
		color: var(--dx-ink-2);
	}
	.drop > :not(:global(canvas)) {
		position: relative;
	}
	.drop.on {
		border-color: var(--dx-accent);
	}
	.rebuild {
		display: grid;
		gap: 10px;
		padding-block-start: 18px;
		border-block-start: 1px solid var(--dx-line);
	}
	@media (max-width: 600px) {
		.page {
			padding: 16px 12px 32px;
			font-size: 14px;
		}
		.list li {
			gap: 8px 10px;
			padding: 12px 14px;
		}
		.tools,
		.dates {
			padding-inline-start: 15px;
		}
		.main {
			flex-basis: calc(100% - 28px);
		}
		.comment,
		.ask {
			padding-inline-start: 28px;
		}
	}
</style>
