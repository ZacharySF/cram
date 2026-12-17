<script lang="ts">
	import { tick, untrack } from 'svelte';
	import X from '@lucide/svelte/icons/x';
	import Copy from '@lucide/svelte/icons/copy';
	import Check from '@lucide/svelte/icons/check';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import Download from '@lucide/svelte/icons/download';
	import LinkIcon from '@lucide/svelte/icons/link';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import Button from '#lib/dx/Button.svelte';
	import Meter from '#lib/dx/Meter.svelte';
	import Segmented from '#lib/dx/Segmented.svelte';
	import Select from '#lib/dx/Select.svelte';
	import Sheet from '#lib/dx/Sheet.svelte';
	import Toggle from '#lib/dx/Toggle.svelte';
	import { api } from '#lib/api/client.ts';
	import { live, message, type CourseStore } from '#lib/api/events.svelte.ts';
	import type { ProbeBank, ShareInfo, ShareOptions } from '#lib/api/bindings.ts';
	import SendToFriends from './SendToFriends.svelte';
	import ShareQr from './ShareQr.svelte';
	import { probesState } from '#lib/share-extras.ts';
	import { ancestors, unitChoices } from '#lib/model.ts';
	import { ago, bytes, date } from '#lib/format.ts';
	import { saveAuthor, saveFile, savedAuthor, uploadShown } from '#lib/share.ts';
	import { ui } from '#lib/ui.svelte.ts';

	/**
	 * Share a course, kept short: friends (when signed in), the link in one row (copy, open, QR), one line saying what
	 * goes in that opens the options, and the actions with one status word in the footer ("Changed since revision 2",
	 * "Stop sharing…" on the left). Progress never leaves. "Works without AI" bakes the course's Find what you know
	 * questions in, and offers to have them written when there are none.
	 */
	let { store }: { store: CourseStore } = $props();

	type Scope = 'all' | 'units' | 'branch';

	const g = $derived(store.graph.value!);
	const course = $derived(g.course);
	const share = $derived(course.share);

	// the form starts from the last published options, else from the map selection and this device's name
	const first = untrack(() => store.graph.value!);
	const saved = first.course.share?.options;
	const fromMap = ui.selected.filter((id) => first.units.some((u) => u.id === id));
	let scope = $state<Scope>(saved ? (saved.unitIds.length ? 'units' : 'all') : fromMap.length ? 'units' : 'all');
	let picked = $state<string[]>(saved ? [...saved.unitIds] : fromMap);
	let branchOf = $state(fromMap.at(-1) ?? '');
	let includeQuizzes = $state(saved?.includeQuizzes ?? true);
	let includeChats = $state(saved?.includeChats ?? false);
	let includeExamDate = $state(saved?.includeExamDate ?? true);
	let includeSources = $state(saved?.includeSources ?? false);
	// on by default where quizzes go too: whoever adds it can then be placed without AI
	let includeProbes = $state(saved ? !!saved.includeProbes : includeQuizzes);
	let author = $state(saved?.author || savedAuthor());
	let note = $state(saved?.note ?? '');
	let showOptions = $state(false);

	const SCOPES: { value: Scope; label: string }[] = [
		{ value: 'all', label: 'Whole course' },
		{ value: 'units', label: 'Some units' },
		{ value: 'branch', label: 'A branch' }
	];

	const exists = (id: string) => g.units.some((u) => u.id === id);
	const title = (id: string) => g.units.find((u) => u.id === id)?.title ?? 'a removed unit';
	const unitIds = $derived(
		scope === 'all' ? [] : scope === 'units' ? picked.filter(exists) : branchOf && exists(branchOf) ? [branchOf, ...ancestors(g.prereqs, branchOf)] : []
	);
	const scopeOk = $derived(scope === 'all' ? g.units.length > 0 : unitIds.length > 0);
	const inScope = $derived(scope === 'all' ? g.units.map((u) => u.id) : unitIds);
	const cardCount = $derived(g.states.filter((s) => inScope.includes(s.unitId)).reduce((n, s) => n + s.cardsTotal, 0));
	const sourceFiles = $derived(g.sources.filter((s) => s.kind !== 'link'));
	const sourceLinks = $derived(g.sources.filter((s) => s.kind === 'link'));
	const sourceBytes = $derived(sourceFiles.reduce((n, s) => n + s.bytes, 0));
	// the course's Find what you know questions, polled while an agent writes them
	let bank = $state<ProbeBank | null>(null);
	let making = $state(false);
	let bankError = $state<string | null>(null);
	const loadBank = () =>
		api.probeBank(store.id).then(
			(b) => (bank = b),
			(e) => (bankError = message(e))
		);
	$effect(() => {
		void loadBank();
		if (!live.agent.value) void live.agent.load();
	});
	$effect(() => {
		if (!bank?.writing) return;
		const t = setInterval(() => void loadBank(), 4000);
		return () => clearInterval(t);
	});
	const probes = $derived(probesState(includeProbes, bank, inScope));
	const agentOff = $derived(live.agent.value?.available === false);
	async function makeProbes() {
		making = true;
		bankError = null;
		try {
			bank = await api.makeProbes(store.id);
		} catch (e) {
			bankError = message(e);
		} finally {
			making = false;
		}
	}

	const host = (url: string) => {
		try {
			return new URL(url).host;
		} catch {
			return url;
		}
	};
	const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

	const options = $derived<ShareOptions>({
		unitIds,
		includeQuizzes,
		includeSources,
		includeChats,
		includeExamDate: includeExamDate && course.examAt !== null,
		includeProbes,
		author: author.trim(),
		note: note.trim()
	});
	// field by field: the server's options come back in another order
	const key = (o: ShareOptions) =>
		JSON.stringify([[...o.unitIds].sort(), o.includeQuizzes, o.includeSources, o.includeChats, o.includeExamDate, !!o.includeProbes, o.author, o.note]);
	const changed = $derived(!!share && key(options) !== key(share.options));
	const needsUpdate = $derived(!!share && (share.stale || changed));
	// what goes in, as the options stand now
	const included = $derived(
		[
			scope === 'all' ? 'whole course' : scopeOk ? plural(inScope.length, 'unit') : 'nothing picked',
			includeQuizzes && 'quizzes',
			includeChats && 'chats',
			options.includeExamDate && 'exam date',
			includeSources && 'sources and links',
			probes.kind !== 'off' && probes.covered > 0 && 'works without AI',
			author.trim() && `from ${author.trim()}`
		]
			.filter(Boolean)
			.join(' · ')
	);

	let busy = $state<'download' | 'publish' | 'unpublish' | null>(null);
	let error = $state<{ text: string; retry: () => void } | null>(null);
	let status = $state('');

	async function run(kind: NonNullable<typeof busy>, what: string, work: () => Promise<void>) {
		busy = kind;
		error = null;
		status = '';
		try {
			await work();
		} catch (e) {
			error = { text: `Couldn’t ${what}: ${message(e)}`, retry: () => void run(kind, what, work) };
		} finally {
			busy = null;
		}
	}

	function download() {
		saveAuthor(author.trim());
		void run('download', 'make the file', async () => {
			const file = await api.exportCourse(store.id, $state.snapshot(options));
			saveFile(file);
			status = `Saved ${file.filename}.`;
		});
	}

	/** A course too big for one request goes up in parts; this follows them. */
	const upload = $derived(busy === 'publish' ? uploadShown(store.shareProgress) : null);

	function publish() {
		saveAuthor(author.trim());
		const again = !!share;
		void run('publish', again ? 'publish the update' : 'publish the link', async () => {
			store.shareProgress = null;
			const r = await api.publish(store.id, $state.snapshot(options)).finally(() => (store.shareProgress = null));
			g.course.share = r.share;
			showOptions = false;
			// the button that had focus is gone: hand it to the link, selected and ready to copy
			await tick();
			linkEl?.focus();
			void live.courses.load();
			status = again ? `Revision ${r.share.revision} is live.` : 'Published. Anyone with the link can add it.';
		});
	}

	let confirming = $state(false);
	function unpublish() {
		void run('unpublish', 'stop sharing', async () => {
			await api.unpublish(store.id);
			g.course.share = null;
			confirming = false;
			await tick();
			body?.closest<HTMLElement>('[role=dialog]')?.focus();
			void live.courses.load();
			status = 'Stopped sharing. Copies already added stay theirs.';
		});
	}

	let body = $state<HTMLElement>();
	let linkEl = $state<HTMLInputElement>();
	let copied = $state(false);
	async function copy(url: string) {
		try {
			if (!navigator.clipboard) throw new Error('no clipboard here');
			await navigator.clipboard.writeText(url);
			copied = true;
			setTimeout(() => (copied = false), 2000);
		} catch {
			// plain http over the tailnet has no clipboard API: hand over a selected field instead
			linkEl?.focus();
			linkEl?.select();
			status = 'The link is selected; copy it from the field.';
		}
	}

	/** Sending to a friend published it: the form now shows what went out, as after Get a link. */
	function published(s: ShareInfo) {
		const o = s.options;
		scope = o.unitIds.length ? 'units' : 'all';
		picked = [...o.unitIds];
		includeQuizzes = o.includeQuizzes;
		includeChats = o.includeChats;
		includeExamDate = o.includeExamDate;
		includeSources = o.includeSources;
		includeProbes = !!o.includeProbes;
		author = o.author;
		note = o.note;
		showOptions = false;
	}

	const close = () => (ui.share = null);
</script>
<Sheet title={`Share ${course.title}`} onclose={close} width={740}>
	<div class="body" bind:this={body}>
		<SendToFriends {store} {options} onpublished={published} />

		{#if share}
			<div class="link">
				<input bind:this={linkEl} class="dx-input url" readonly value={share.url} aria-label="Share link" onfocus={(e) => e.currentTarget.select()} />
				<Button variant="secondary" onclick={() => copy(share.url)}>
					{#snippet icon()}{#if copied}<Check />{:else}<Copy />{/if}{/snippet}
					{copied ? 'Copied' : 'Copy'}
				</Button>
				<a class="dx-icon" href={share.url} target="_blank" rel="noopener noreferrer" aria-label="Open the share page" title="Open share page"><ExternalLink /></a>
				<ShareQr url={share.url} />
			</div>
		{/if}

		<button
			type="button"
			class="included"
			aria-expanded={showOptions}
			aria-controls="share-options"
			title="Your progress, reviews and quiz answers never leave this computer."
			onclick={() => (showOptions = !showOptions)}
		>
			<span class="dx-label">Includes</span>
			<span class="what">{included}</span>
			<ChevronDown class="chev" aria-hidden="true" />
		</button>

		{#if showOptions}
			<form id="share-options" class="form" onsubmit={(e) => e.preventDefault()} aria-label="What to share">
				<div class="dx-field">
					<div class="wrap"><Segmented options={SCOPES} bind:value={scope} label="What to share" /></div>
					{#if scope === 'units'}
						<div class="chips">
							{#each picked.filter(exists) as id (id)}
								<span class="dx-chip">
									{title(id)}
									<button type="button" class="x" aria-label={`Leave out ${title(id)}`} onclick={() => (picked = picked.filter((x) => x !== id))}><X size={12} /></button>
								</span>
							{/each}
							<Select
								look="add"
								reset
								options={unitChoices(g.units, (id) => picked.includes(id) && 'Picked')}
								placeholder={picked.length ? 'Add a unit' : 'Pick a unit'}
								label="Add a unit"
								onchange={(v) => {
									if (!picked.includes(v)) picked = [...picked, v];
								}}
							/>
						</div>
					{:else if scope === 'branch'}
						<Select options={unitChoices(g.units)} bind:value={branchOf} placeholder="Pick the unit it leads to" label="The unit the branch leads to" />
					{/if}
					<p class="dx-hint num">{scopeOk ? `${plural(inScope.length, 'unit')} and ${plural(cardCount, 'card')}` : 'Nothing picked yet'}</p>
				</div>

				<div class="toggles">
					<Toggle bind:checked={includeQuizzes} label="Quizzes" />
					<Toggle bind:checked={includeChats} label="Chats" />
					<Toggle
						bind:checked={includeExamDate}
						disabled={course.examAt === null}
						label="Exam date"
						hint={course.examAt === null ? 'None set' : date(course.examAt)}
					/>
					<Toggle
						bind:checked={includeSources}
						disabled={!g.sources.length}
						label="Sources and links"
						hint={g.sources.length
							? [sourceFiles.length && `${plural(sourceFiles.length, 'file')}, ${bytes(sourceBytes)} · only if you may share them`, sourceLinks.length && plural(sourceLinks.length, 'link')]
									.filter(Boolean)
									.join(' · ')
							: 'None'}
					/>
					{#if includeSources && sourceLinks.length}
						<ul class="links dx-hint" aria-label="Links that will be shared">
							{#each sourceLinks as l (l.id)}<li>{l.name} · {host(l.path)}</li>{/each}
						</ul>
					{/if}
					<Toggle
						bind:checked={includeProbes}
						label="Works without AI"
						hint={probes.kind === 'all'
							? `Find what you know questions for all ${probes.total} units go in`
							: probes.kind === 'some'
								? `Questions for ${probes.covered} of ${probes.total} units`
								: probes.kind === 'none'
									? 'No Find what you know questions yet'
									: probes.kind === 'writing'
										? `Writing questions · ${probes.covered} of ${probes.total} units so far`
										: 'Bakes in Find what you know questions with their answers'}
					/>
					{#if probes.kind === 'none' || probes.kind === 'some'}
						<div class="make">
							<Button variant="secondary" busy={making} disabled={agentOff || making} onclick={makeProbes}>{probes.kind === 'none' ? 'Make them' : 'Make the rest'}</Button>
							<span class="dx-hint">{agentOff ? 'Needs omp, which isn’t running' : 'Uses AI, once, here'}</span>
						</div>
					{/if}
					{#if bankError}<p class="dx-hint err" role="alert">{bankError}</p>{/if}
				</div>

				<div class="two">
					<label class="dx-field">
						<span class="dx-label">Your name</span>
						<input class="dx-input" bind:value={author} placeholder="Shown as “from …”" autocomplete="name" maxlength="80" />
					</label>
					<label class="dx-field">
						<span class="dx-label">Note <span class="dx-faint">(optional)</span></span>
						<textarea class="dx-textarea" bind:value={note} rows="1" maxlength="600" placeholder="Chapters 12–16, the way Prof. Lee teaches them."></textarea>
					</label>
				</div>
			</form>
		{/if}

		{#if error}
			<div class="dx-error" role="alert"><span>{error.text}</span><button type="button" class="dx-link" onclick={error.retry}>Try again</button></div>
		{/if}
		{#if status}<p class="done dx-hint" role="status">{status}</p>{/if}
		{#if upload}
			<div class="upload" role="status">
				<Meter value={upload.fraction} height={6} label="Uploaded" />
				<span class="dx-hint num">Uploading {bytes(upload.sent)} of {bytes(upload.total)}</span>
			</div>
		{/if}
	</div>

	{#snippet footer()}
		{#if share && confirming}
			<span class="lead dx-hint">The link stops working; copies already added stay.</span>
			<Button variant="quiet" onclick={() => (confirming = false)}>Keep sharing</Button>
			<Button variant="secondary" busy={busy === 'unpublish'} disabled={busy !== null} onclick={unpublish}>Stop sharing</Button>
		{:else}
			{#if share}
				<button type="button" class="dx-link lead" onclick={() => (confirming = true)}>Stop sharing…</button>
				<span class="state dx-label num" title={`Published ${date(share.publishedAt)}`}>
					{#if needsUpdate}<span class="dot" aria-hidden="true"></span>Changed since revision {share.revision} · {ago(share.publishedAt)}{:else}Up to date · revision {share.revision}{/if}
				</span>
			{/if}
			<Button variant="secondary" busy={busy === 'download'} disabled={!scopeOk || busy !== null} onclick={download}>
				{#snippet icon()}<Download />{/snippet}
				Download .cram
			</Button>
			{#if !share}
				<Button variant="primary" busy={busy === 'publish'} disabled={!scopeOk || busy !== null} onclick={publish}>
					{#snippet icon()}<LinkIcon />{/snippet}
					Get a link
				</Button>
			{:else if needsUpdate}
				<Button variant="primary" busy={busy === 'publish'} disabled={!scopeOk || busy !== null} onclick={publish}>Publish update</Button>
			{:else}
				<Button variant="quiet" onclick={close}>Done</Button>
			{/if}
		{/if}
	{/snippet}
</Sheet>

<style>
	.body {
		display: grid;
		gap: 14px;
	}
	.link {
		display: flex;
		gap: 6px;
		align-items: center;
	}
	.url {
		flex: 1;
		min-inline-size: 0;
		inline-size: auto;
		font-family: var(--dx-mono);
		font-size: 12.5px;
	}
	.included {
		display: flex;
		align-items: baseline;
		gap: 10px;
		inline-size: 100%;
		padding: 6px 0;
		border: 0;
		border-block-end: 1px dashed var(--dx-line);
		background: none;
		color: var(--dx-ink-2);
		font: inherit;
		font-size: 13px;
		text-align: start;
		cursor: pointer;
	}
	.included:hover,
	.included:focus-visible {
		color: var(--dx-ink);
	}
	.what {
		flex: 1;
		min-inline-size: 0;
	}
	.included :global(.chev) {
		inline-size: 14px;
		block-size: 14px;
		align-self: center;
		transition: transform 120ms;
	}
	.included[aria-expanded='true'] :global(.chev) {
		transform: rotate(180deg);
	}
	.form {
		display: grid;
		gap: 14px;
	}
	.wrap {
		display: flex;
		flex-wrap: wrap;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		align-items: center;
	}
	.x {
		display: inline-grid;
		place-items: center;
		padding: 0;
		background: none;
		border: 0;
		color: var(--dx-ink-3);
		cursor: pointer;
	}
	/* two switches a row; the extras under one take the whole row */
	.toggles {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 10px 14px;
		align-items: start;
	}
	.links,
	.make,
	.err {
		grid-column: 1 / -1;
	}
	.links {
		display: grid;
		gap: 2px;
		margin: -4px 0 0;
		padding-inline-start: 18px;
	}
	.make {
		display: flex;
		align-items: center;
		gap: 10px;
		padding-inline-start: 50px;
	}
	.err {
		color: var(--dx-accent-ink);
	}
	.two {
		display: grid;
		grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr);
		gap: 14px;
		align-items: start;
	}
	.upload {
		display: grid;
		gap: 6px;
	}
	.done {
		color: var(--dx-ink-2);
	}
	/* the footer's left side: Stop sharing, or its confirmation */
	.lead {
		margin-inline-end: auto;
	}
	.state {
		display: inline-flex;
		align-items: center;
		color: var(--dx-ink-2);
	}
	.dot {
		display: inline-block;
		inline-size: 7px;
		block-size: 7px;
		margin-inline-end: 8px;
		background: var(--dx-accent-ink);
	}
	@media (max-width: 600px) {
		.two,
		.toggles {
			grid-template-columns: 1fr;
		}
	}
</style>
