<script lang="ts">
	import Upload from '@lucide/svelte/icons/upload';
	import FileText from '@lucide/svelte/icons/file-text';
	import Globe from '@lucide/svelte/icons/globe';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import Flag from '@lucide/svelte/icons/flag';
	import MessageSquare from '@lucide/svelte/icons/message-square';
	import { page } from '$app/state';
	import Button from '#lib/dx/Button.svelte';
	import Select from '#lib/dx/Select.svelte';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import { api, type Upload as UploadFile } from '#lib/api/client.ts';
	import { live, message } from '#lib/api/events.svelte.ts';
	import type { Source } from '#lib/api/bindings.ts';
	import { SOURCE_KINDS, guessKind, sourceKindLabel } from '#lib/model.ts';
	import { bytes, date } from '#lib/format.ts';
	import { ui } from '#lib/ui.svelte.ts';
	import EffortSlider from '#lib/components/EffortSlider.svelte';
	import { pastedName } from '#lib/components/newcourse/pasted.ts';

	/**
	 * The course's material: open, add (files, or a web page or video by its address), remove, and rebuild the map
	 * from it. A link that came in an imported course stays closed to the agents until it is allowed here. Any source
	 * can be flagged as a priority (listed first, and the agents use it first) and carry a comment for the agents.
	 */
	const store = $derived(live.course(page.params.id ?? ''));
	const g = $derived(store.graph.value!);
	const agentOff = $derived(live.agent.value?.available === false);
	// priorities first, otherwise in the order they were added
	const listed = $derived([...g.sources].sort((a, b) => Number(b.priority ?? false) - Number(a.priority ?? false)));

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

	<ul class="list">
		{#each listed as s (s.id)}
			<li class:priority={s.priority}>
				{#if s.kind === 'link'}<Globe size={16} aria-hidden="true" />{:else}<FileText size={16} aria-hidden="true" />{/if}
				<span class="main">
					<span class="title">
						<a href="/c/{store.id}/sources/{s.id}" class="name" title="Open it in the reader">{s.name}</a>
						<a href={api.sourceUrl(s.id)} target="_blank" rel="noreferrer" class="raw" title={s.kind === 'link' ? 'Open the page in a new tab' : 'Open the file in a new tab'} aria-label={`Open ${s.name} in a new tab`}><ExternalLink size={11} aria-hidden="true" /></a>
					</span>
					<span class="dx-label">{s.kind === 'link' ? s.path.replace(/^https?:\/\//, '').split('/')[0] : bytes(s.bytes)} · added {date(s.addedAt)}</span>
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
		<Globe size={16} aria-hidden="true" />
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
		<Button type="submit" busy={linking} disabled={!url.trim() || linking}>Add link</Button>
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
		<Upload size={18} aria-hidden="true" />
		<p>Drop more files here</p>
		<button type="button" class="dx-link" onclick={() => picker?.click()}>or choose files</button>
		<input bind:this={picker} type="file" multiple hidden onchange={(e) => add(e.currentTarget.files)} />
	</div>
	<section class="paste" aria-label="Add text">
		<span class="dx-label">Paste text</span>
		<input class="dx-input" type="text" bind:value={pastedTitle} placeholder="Title (optional), e.g. Lecture 12 notes" aria-label="Title for the text" autocomplete="off" />
		<textarea class="dx-textarea" bind:value={pastedText} rows="6" aria-label="Text for the agents to read" placeholder="Paste an excerpt, your notes, a page of the textbook…"></textarea>
		<div><Button onclick={addText} disabled={!pastedText.trim()}>Add text</Button></div>
	</section>
	{#if pending.length}
		<ul class="list">
			{#each pending as f (f.key)}
				<li>
					<FileText size={16} aria-hidden="true" />
					<span class="main"><span class="name">{f.file.name}</span><span class="dx-label">{bytes(f.file.size)}</span></span>
					<Select look="chip" options={SOURCE_KINDS} bind:value={f.kind} label={`Kind of ${f.file.name}`} />
					<button type="button" class="dx-link" onclick={() => (pending = pending.filter((x) => x.key !== f.key))}>Drop</button>
				</li>
			{/each}
		</ul>
		{#if error}<div class="dx-error" role="alert"><span>Upload failed: {error}</span><button type="button" class="dx-link" onclick={upload}>Try again</button></div>{/if}
		<div><Button variant="secondary" busy={uploading} onclick={upload}>Upload {pending.length === 1 ? 'the file' : `${pending.length} files`}</Button></div>
	{/if}

	<section class="rebuild">
		<h2 class="dx-label">Rebuild the map from sources</h2>
		<p class="dx-hint">The builder re-reads everything and adds or adjusts units and links. Your progress stays.</p>
		<textarea class="dx-textarea" bind:value={instructions} rows="2" placeholder="Anything it should know (optional)"></textarea>
		<EffortSlider bind:value={effort} model={g.course.settings.model} agent={live.agent.value} />
		<div><Button variant="secondary" busy={building} disabled={agentOff || !g.sources.length} onclick={rebuild}>Rebuild the map</Button></div>
	</section>
</section>

<style>
	.page {
		position: absolute;
		inset: 0;
		overflow: auto;
		padding: 22px 24px 40px;
		display: grid;
		align-content: start;
		gap: 18px;
	}
	header p {
		margin-block-start: 6px;
	}
	.list {
		list-style: none;
		margin: 0;
		padding: 0;
		border: 1px solid var(--dx-line);
		max-inline-size: 900px;
	}
	.list li {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 12px;
		padding: 10px 14px;
		min-block-size: 52px;
	}
	/* a priority source: the accent down its edge */
	.list li.priority {
		box-shadow: inset 2px 0 0 var(--dx-accent);
	}
	.note {
		color: var(--dx-ink-2);
		font-size: 13px;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
	.comment {
		flex-basis: 100%;
		display: grid;
		gap: 8px;
		padding-inline-start: 28px;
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
		gap: 2px;
	}
	.name {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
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
		gap: 10px;
		max-inline-size: 900px;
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
		gap: 8px;
		max-inline-size: 900px;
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
		gap: 6px;
		padding: 22px;
		border: 1px dashed var(--dx-line-3);
		background: var(--dx-sunk);
		color: var(--dx-ink-2);
		max-inline-size: 900px;
	}
	.drop > :not(:global(canvas)) {
		position: relative;
	}
	.drop.on {
		border-color: var(--dx-accent);
	}
	.rebuild {
		display: grid;
		gap: 8px;
		max-inline-size: 900px;
		padding-block-start: 14px;
		border-block-start: 1px solid var(--dx-line);
	}
	@media (max-width: 600px) {
		.page {
			padding: 16px 12px 32px;
		}
		.list li {
			flex-wrap: wrap;
		}
	}
</style>
