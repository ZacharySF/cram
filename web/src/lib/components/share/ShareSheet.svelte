<script lang="ts">
	import { tick, untrack } from 'svelte';
	import X from '@lucide/svelte/icons/x';
	import Copy from '@lucide/svelte/icons/copy';
	import Check from '@lucide/svelte/icons/check';
	import Download from '@lucide/svelte/icons/download';
	import LinkIcon from '@lucide/svelte/icons/link';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import Send from '@lucide/svelte/icons/send';
	import Button from '#lib/dx/Button.svelte';
	import Segmented from '#lib/dx/Segmented.svelte';
	import Sheet from '#lib/dx/Sheet.svelte';
	import Toggle from '#lib/dx/Toggle.svelte';
	import { api } from '#lib/api/client.ts';
	import { live, message, type CourseStore } from '#lib/api/events.svelte.ts';
	import type { Person, ShareOptions } from '#lib/api/bindings.ts';
	import { account } from '#lib/account.svelte.ts';
	import Face from '#lib/components/account/Face.svelte';
	import { ancestors } from '#lib/model.ts';
	import { ago, bytes, date } from '#lib/format.ts';
	import { saveAuthor, saveFile, savedAuthor } from '#lib/share.ts';
	import { ui } from '#lib/ui.svelte.ts';

	/**
	 * Share a course: send it to friends (when signed in), or pick what goes in, then download a `.cram` or publish a
	 * link. Once published: the link, its revision, "Publish update" when the course has changed since, and stopping
	 * the share. Progress never leaves.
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
	let author = $state(saved?.author || savedAuthor());
	let note = $state(saved?.note ?? '');
	let adding = $state('');
	let showOptions = $state(!saved);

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
		author: author.trim(),
		note: note.trim()
	});
	const key = (o: ShareOptions) => JSON.stringify({ ...o, unitIds: [...o.unitIds].sort() });
	const changed = $derived(!!share && key(options) !== key(share.options));
	const needsUpdate = $derived(!!share && (share.stale || changed));
	const included = $derived(
		[
			share?.options.unitIds.length ? plural(share.options.unitIds.length, 'unit') : 'whole course',
			share?.options.includeQuizzes && 'quizzes',
			share?.options.includeChats && 'chats',
			share?.options.includeExamDate && 'exam date',
			share?.options.includeSources && 'sources and links',
			share?.options.author && `from ${share.options.author}`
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
			status = `Saved ${file.filename}. Send it any way you like; opening it in CRAM shows what’s inside first.`;
		});
	}

	function publish() {
		saveAuthor(author.trim());
		const again = !!share;
		void run('publish', again ? 'publish the update' : 'publish the link', async () => {
			const r = await api.publish(store.id, $state.snapshot(options));
			g.course.share = r.share;
			showOptions = false;
			// the button that had focus is gone: hand it to the link, selected and ready to copy
			await tick();
			linkEl?.focus();
			void live.courses.load();
			status = again ? `Revision ${r.share.revision} is live. People who added it see the update next time they open it.` : 'Published. Anyone with the link can add this course to their CRAM.';
		});
	}

	let confirming = $state(false);
	function unpublish() {
		void run('unpublish', 'stop sharing', async () => {
			await api.unpublish(store.id);
			g.course.share = null;
			confirming = false;
			showOptions = true;
			await tick();
			body?.closest<HTMLElement>('[role=dialog]')?.focus();
			void live.courses.load();
			status = 'Stopped sharing. The link no longer works; copies people already added stay theirs.';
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

	// friends on top, when signed in and there are any. The note to them is theirs only (never the share's public
	// note); a course not shared yet is published with the choices below first, which the sheet says before sending.
	void account.load();
	const signedIn = $derived(!!account.current?.signedIn);
	let friends = $state<Person[]>([]);
	let ticked = $state<string[]>([]);
	let sending = $state(false);
	let friendNote = $state('');
	let sendError = $state<string | null>(null);
	let sentTo = $state('');
	$effect(() => {
		if (!signedIn) {
			friends = [];
			return;
		}
		let alive = true;
		api.friends().then(
			(f) => {
				if (alive) friends = f.friends;
			},
			() => {
				// no friends row when they can't be loaded; the link and file still work
				if (alive) friends = [];
			}
		);
		return () => {
			alive = false;
		};
	});
	const firstName = (name: string) => name.trim().split(/\s+/)[0] || name;
	const names = (ps: Person[]) => {
		const n = ps.map((p) => firstName(p.name));
		return n.length < 2 ? n.join('') : `${n.slice(0, -1).join(', ')} and ${n.at(-1)}`;
	};
	function toggle(id: string) {
		ticked = ticked.includes(id) ? ticked.filter((t) => t !== id) : [...ticked, id];
		sentTo = '';
	}
	async function send() {
		const to = friends.filter((f) => ticked.includes(f.id));
		if (!to.length || sending) return;
		sending = true;
		sendError = null;
		sentTo = '';
		try {
			const r = await api.sendCourse(store.id, {
				to: to.map((f) => f.id),
				note: friendNote.trim(),
				publish: share ? undefined : $state.snapshot(options)
			});
			const published = !share && r.course.share;
			g.course.share = r.course.share;
			// sending published it: the form now shows what went out, as after Get a link
			if (published) {
				const o = published.options;
				scope = o.unitIds.length ? 'units' : 'all';
				picked = [...o.unitIds];
				includeQuizzes = o.includeQuizzes;
				includeChats = o.includeChats;
				includeExamDate = o.includeExamDate;
				includeSources = o.includeSources;
				author = o.author;
				note = o.note;
				showOptions = false;
			}
			ticked = [];
			sentTo = `Sent to ${names(to)}`;
			friendNote = '';
			void live.courses.load();
		} catch (e) {
			sendError = `Couldn’t send it: ${message(e)}`;
		} finally {
			sending = false;
		}
	}

	const close = () => (ui.share = null);
</script>

<Sheet title={`Share ${course.title}`} about="Others get the map and the cards and start with fresh progress. Your progress, reviews and quiz answers stay here." onclose={close} width={640}>
	<div class="body" bind:this={body}>
		{#if signedIn && friends.length}
			<section class="friends" aria-label="Send to friends">
				<span class="dx-label">Send to friends</span>
				<div class="faces">
					{#each friends as f (f.id)}
						{@const on = ticked.includes(f.id)}
						<button type="button" class="pill" class:on aria-pressed={on} onclick={() => toggle(f.id)}>
							<Face person={f} size={30} />
							<span class="name">{firstName(f.name)}</span>
							<span class="tick" aria-hidden="true">{#if on}<Check />{/if}</span>
						</button>
					{/each}
				</div>
				{#if ticked.length}
					<textarea class="dx-textarea" bind:value={friendNote} rows="2" maxlength="600" aria-label="A note just for them" placeholder="A note just for them (optional)"></textarea>
				{/if}
				<div class="send">
					{#if sendError}
						<span class="line dx-error" role="alert">{sendError}</span>
					{:else if sentTo}
						<span class="line dx-hint sent" role="status"><Check size={14} aria-hidden="true" />{sentTo}</span>
					{:else if ticked.length && !share}
						<span class="line dx-hint">Sending makes a link with the choices below first.</span>
					{/if}
					<Button variant="secondary" busy={sending} disabled={!ticked.length || sending} onclick={send}>
						{#snippet icon()}<Send />{/snippet}
						{ticked.length ? `Send to ${ticked.length} friend${ticked.length === 1 ? '' : 's'}` : 'Send to friends'}
					</Button>
				</div>
			</section>
		{/if}

		{#if share}
			<section class="link" aria-label="Share link">
				<span class="dx-label">Share link</span>
				<div class="row">
					<input bind:this={linkEl} class="dx-input url" readonly value={share.url} aria-label="Share link" onfocus={(e) => e.currentTarget.select()} />
					<Button variant="secondary" onclick={() => copy(share.url)}>
						{#snippet icon()}{#if copied}<Check />{:else}<Copy />{/if}{/snippet}
						{copied ? 'Copied' : 'Copy'}
					</Button>
				</div>
				<div class="meta">
					<a class="dx-link open" href={share.url} target="_blank" rel="noopener noreferrer">Open share page <ExternalLink size={12} aria-hidden="true" /></a>
					<span class="dx-label num" title={date(share.publishedAt)}>Revision {share.revision} · published {ago(share.publishedAt)}</span>
				</div>
				<p class="state dx-hint">
					{#if share.stale}<span class="dot" aria-hidden="true"></span>You’ve changed the course since this revision. Publish an update to send the changes to everyone who added it.{:else}People who added it have everything you’ve shared.{/if}
				</p>
				<p class="dx-hint">Includes: {included}.</p>
				{#if !showOptions}
					<button type="button" class="dx-link" aria-expanded="false" onclick={() => (showOptions = true)}>Change what’s included…</button>
				{/if}
			</section>
		{/if}

		{#if showOptions}
			<form class="form" onsubmit={(e) => e.preventDefault()} aria-label="What to share">
				<div class="dx-field">
					<span class="dx-label">What to share</span>
					<div class="wrap"><Segmented options={SCOPES} bind:value={scope} label="What to share" /></div>
					{#if scope === 'units'}
						<div class="chips">
							{#each picked.filter(exists) as id (id)}
								<span class="dx-chip">
									{title(id)}
									<button type="button" class="x" aria-label={`Leave out ${title(id)}`} onclick={() => (picked = picked.filter((x) => x !== id))}><X size={12} /></button>
								</span>
							{/each}
							<select
								class="dx-select add"
								bind:value={adding}
								aria-label="Add a unit"
								onchange={() => {
									if (adding && !picked.includes(adding)) picked = [...picked, adding];
									adding = '';
								}}
							>
								<option value="">{picked.length ? 'Add a unit…' : 'Pick a unit…'}</option>
								{#each g.units as u (u.id)}<option value={u.id} disabled={picked.includes(u.id)}>{u.title}</option>{/each}
							</select>
						</div>
						<p class="dx-hint">
							{fromMap.length && !saved ? 'Starts from the units selected on the map. ' : ''}Prerequisites to units left out are dropped.
						</p>
					{:else if scope === 'branch'}
						<select class="dx-select" bind:value={branchOf} aria-label="The unit the branch leads to">
							<option value="">Pick the unit it leads to…</option>
							{#each g.units as u (u.id)}<option value={u.id}>{u.title}</option>{/each}
						</select>
						<p class="dx-hint">
							{branchOf && unitIds.length > 1 ? `${title(branchOf)} and the ${plural(unitIds.length - 1, 'unit')} it builds on.` : branchOf ? `${title(branchOf)} builds on nothing else, so it goes alone.` : 'A unit and everything it builds on.'}
						</p>
					{/if}
					<p class="dx-hint num">{scopeOk ? `${plural(inScope.length, 'unit')} and ${plural(cardCount, 'card')}.` : 'Nothing picked yet.'}</p>
				</div>

				<div class="dx-field">
					<span class="dx-label">Also include</span>
					<div class="toggles">
						<Toggle bind:checked={includeQuizzes} label="Quizzes" hint="The questions only; your answers and scores stay here." />
						<Toggle bind:checked={includeChats} label="Chats" hint="Your conversations with the agents, read-only on their side." />
						<Toggle
							bind:checked={includeExamDate}
							disabled={course.examAt === null}
							label="Exam date"
							hint={course.examAt === null ? 'This course has no exam date.' : `${course.examLabel || 'Exam'}, ${date(course.examAt)}. Classmates usually share it.`}
						/>
						<Toggle
							bind:checked={includeSources}
							disabled={!g.sources.length}
							label="Sources and links"
							hint={g.sources.length
								? [
										sourceFiles.length &&
											`${plural(sourceFiles.length, 'file')}, ${bytes(sourceBytes)}. Only if you may share them: textbooks are usually copyrighted.`,
										sourceLinks.length && `${plural(sourceLinks.length, 'link')} with their addresses.`,
										'Page references go either way.'
									]
										.filter(Boolean)
										.join(' ')
								: 'This course has no sources.'}
						/>
						{#if includeSources && sourceLinks.length}
							<ul class="links dx-hint" aria-label="Links that will be shared">
								{#each sourceLinks as l (l.id)}<li>{l.name} · {host(l.path)}</li>{/each}
							</ul>
						{/if}
					</div>
				</div>

				<div class="two">
					<label class="dx-field">
						<span class="dx-label">Your name</span>
						<input class="dx-input" bind:value={author} placeholder="Michael" autocomplete="name" maxlength="80" />
						<span class="dx-hint">Shown as “from {author.trim() || 'you'}”. Remembered on this device.</span>
					</label>
					<label class="dx-field">
						<span class="dx-label">Note <span class="dx-faint">(optional)</span></span>
						<textarea class="dx-textarea" bind:value={note} rows="2" maxlength="600" placeholder="Chapters 12–16, the way Prof. Lee teaches them."></textarea>
					</label>
				</div>
			</form>
		{/if}

		{#if share}
			<section class="stop">
				{#if confirming}
					<p class="dx-hint">The link stops working. People who already added the course keep their copy but get no more updates.</p>
					<div class="row">
						<Button variant="quiet" onclick={() => (confirming = false)}>Keep sharing</Button>
						<Button variant="secondary" busy={busy === 'unpublish'} disabled={busy !== null} onclick={unpublish}>Stop sharing</Button>
					</div>
				{:else}
					<button type="button" class="dx-link" onclick={() => (confirming = true)}>Stop sharing this link…</button>
				{/if}
			</section>
		{/if}

		{#if error}
			<div class="dx-error" role="alert"><span>{error.text}</span><button type="button" class="dx-link" onclick={error.retry}>Try again</button></div>
		{/if}
		{#if status}<p class="done dx-hint" role="status">{status}</p>{/if}
	</div>

	{#snippet footer()}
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
	{/snippet}
</Sheet>

<style>
	.links {
		display: grid;
		gap: 2px;
		margin: -4px 0 0;
		padding-inline-start: 18px;
	}
	.body {
		display: grid;
		gap: 20px;
	}
	.friends {
		display: grid;
		gap: 10px;
		padding-block-end: 18px;
		border-block-end: 1px solid var(--dx-line);
	}
	.faces {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.pill {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		padding: 4px 8px 4px 4px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r-sm);
		background: var(--dx-sunk);
		color: var(--dx-ink);
		font: 500 13.5px / 1.2 var(--dx-sans);
		cursor: pointer;
	}
	.pill:hover {
		border-color: var(--dx-line-3);
	}
	.pill.on {
		border-color: var(--dx-accent);
		background: color-mix(in oklch, var(--dx-accent) 14%, var(--dx-sunk));
	}
	.tick {
		display: inline-grid;
		place-items: center;
		inline-size: 18px;
		block-size: 18px;
		border: 1.5px solid var(--dx-line-3);
		border-radius: var(--dx-r-sm);
	}
	.on .tick {
		border-color: var(--dx-accent);
		background: var(--dx-accent);
		color: var(--dx-ground);
	}
	.tick :global(svg) {
		inline-size: 11px;
		block-size: 11px;
		stroke-width: 3;
	}
	.send {
		display: flex;
		align-items: center;
		justify-content: flex-end;
		gap: 12px;
		flex-wrap: wrap;
	}
	.sent {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		color: var(--dx-ink-2);
	}
	.sent :global(svg) {
		color: var(--dx-accent-ink);
	}
	.send .line {
		flex: 1;
		min-inline-size: 0;
	}
	.link {
		display: grid;
		gap: 8px;
		padding: 14px 16px 16px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-sunk);
	}
	.row {
		display: flex;
		gap: 8px;
		align-items: center;
		flex-wrap: wrap;
	}
	.url {
		flex: 1;
		min-inline-size: 0;
		inline-size: auto;
		font-family: var(--dx-mono);
		font-size: 12.5px;
	}
	.meta {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: baseline;
		gap: 6px 14px;
	}
	.open {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		text-decoration: none;
	}
	.state {
		color: var(--dx-ink-2);
	}
	.dot {
		display: inline-block;
		inline-size: 7px;
		block-size: 7px;
		margin-inline-end: 8px;
		background: var(--dx-accent-ink);
	}
	.form {
		display: grid;
		gap: 18px;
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
	.add {
		inline-size: auto;
		min-inline-size: 180px;
		flex: 1;
	}
	.toggles {
		display: grid;
		gap: 6px;
	}
	.two {
		display: grid;
		grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr);
		gap: 14px;
		align-items: start;
	}
	.stop {
		display: grid;
		gap: 8px;
		padding-block-start: 14px;
		border-block-start: 1px dashed var(--dx-line);
	}
	.done {
		color: var(--dx-ink-2);
	}
	@media (max-width: 600px) {
		.two {
			grid-template-columns: 1fr;
		}
		.url {
			flex-basis: 100%;
		}
	}
</style>
