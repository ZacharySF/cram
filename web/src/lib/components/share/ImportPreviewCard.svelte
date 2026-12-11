<script lang="ts">
	import { goto } from '$app/navigation';
	import Button from '#lib/dx/Button.svelte';
	import Check from '#lib/dx/Check.svelte';
	import DotField from '#lib/dx/DotField.svelte';
	import Loader from '#lib/dx/Loader.svelte';
	import { api } from '#lib/api/client.ts';
	import { live, message } from '#lib/api/events.svelte.ts';
	import type { ImportPreview, UpdateCheck } from '#lib/api/bindings.ts';
	import { bytes, date } from '#lib/format.ts';
	import { changeWords } from '#lib/share.ts';
	import { startPriming } from '#lib/actions.ts';
	import { ui } from '#lib/ui.svelte.ts';

	/**
	 * What a `.cram` file or share link holds, before anything is added: title, author, note, exam, modules, counts and
	 * size, the web links in it, and one action. Agents open those links only when the learner ticks "Let the agents
	 * open these links" here (or allows each later on the Sources page). When the same share was imported before, the
	 * action updates that copy and says what changes; the import then opens the course on its map, where a course
	 * never primed offers "Find what you know" (the notice carries the same action).
	 */
	let { preview, oncancel, ondone }: { preview: ImportPreview; oncancel?: () => void; ondone?: () => void } = $props();

	const p = $derived(preview);
	const who = $derived(p.author || 'the sharer');
	const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
	const contents = $derived(
		[
			plural(p.units, 'unit'),
			plural(p.cards, 'card'),
			p.quizzes && plural(p.quizzes, 'quiz', 'quizzes'),
			p.chats && plural(p.chats, 'chat'),
			p.sources && `${plural(p.sources, 'source')}, ${p.sourcesIncluded ? 'files included' : 'page references only'}`
		]
			.filter(Boolean)
			.join(' · ')
	);

	// an earlier copy of the same share: ask that course what the update would do
	let check = $state<UpdateCheck | null>(null);
	let checkError = $state<string | null>(null);
	$effect(() => {
		const existing = p.existingCourseId;
		check = null;
		checkError = null;
		if (!existing) return;
		let alive = true;
		api.checkUpdate(existing).then(
			(c) => {
				if (alive) check = c;
			},
			(e) => {
				if (alive) checkError = message(e);
			}
		);
		return () => {
			alive = false;
		};
	});
	const existing = $derived(p.existingCourseId ? live.courses.value?.find((c) => c.id === p.existingCourseId) : undefined);
	const upToDate = $derived(!!check && !check.error && !check.available);

	let busy = $state(false);
	let error = $state<string | null>(null);
	let acceptLinks = $state(false);
	const links = $derived(p.links ?? []);

	async function add() {
		busy = true;
		error = null;
		try {
			const c = await api.importCourse(p.token, { acceptLinks: links.length > 0 && acceptLinks });
			await live.courses.load();
			const store = live.course(c.id);
			if (p.existingCourseId) {
				void store.graph.load();
				store.checkForUpdate(true);
			}
			ui.selected = [];
			// the map shows the "Find what you know" card again, even if it was closed before this import or update
			delete ui.offerClosed[c.id];
			ondone?.();
			await goto(`/c/${c.id}`);
			const prime = c.priming === 'notStarted' && p.units > 0 ? { label: 'Find what you know', run: () => void startPriming(store) } : undefined;
			ui.say(p.existingCourseId ? `Updated ${c.title} to revision ${p.revision}. Your progress is as it was.` : `Added ${c.title}${p.author ? ` from ${p.author}` : ''}.`, prime);
		} catch (e) {
			error = message(e);
		} finally {
			busy = false;
		}
	}

	async function openExisting() {
		ondone?.();
		await goto(`/c/${p.existingCourseId}`);
	}
</script>

<article class="card dx-pane" aria-labelledby="import-title">
	<div class="band" aria-hidden="true"><DotField energy={busy ? 0.8 : 0.15} /></div>
	<header>
		<span class="dx-label">From {who} · revision {p.revision}</span>
		<h2 id="import-title" class="title dx-pixel">{p.title}</h2>
		{#if p.subject}<p class="dx-soft subject">{p.subject}</p>{/if}
	</header>

	{#if p.note}<blockquote class="note">{p.note}</blockquote>{/if}

	<dl>
		<div>
			<dt class="dx-label">Exam</dt>
			<dd>{p.examAt === null ? 'No exam date included' : `${p.examLabel || 'Exam'} · ${date(p.examAt)}`}</dd>
		</div>
		<div>
			<dt class="dx-label">Contents</dt>
			<dd class="num">{contents}</dd>
		</div>
		<div>
			<dt class="dx-label">Size</dt>
			<dd class="num">{bytes(p.bytes)}</dd>
		</div>
	</dl>

	{#if p.modules.length}
		<div class="dx-field">
			<span class="dx-label">Modules</span>
			<ul class="modules">
				{#each p.modules as m (m)}<li class="dx-chip">{m}</li>{/each}
			</ul>
		</div>
	{/if}

	{#if links.length || p.linksLeftOut}
		<div class="dx-field">
			<span class="dx-label">Links</span>
			{#if links.length}
				<ul class="links">
					{#each links as l (l.url)}<li><span>{l.name}</span> <span class="dx-faint">{l.host}</span></li>{/each}
				</ul>
				<Check bind:checked={acceptLinks} label="Let the agents open these links" />
				<p class="dx-hint">Off: the links come along, and you can allow each one later on the Sources page.</p>
			{/if}
			{#if p.linksLeftOut}
				<p class="dx-hint">{plural(p.linksLeftOut, 'link')} left out: not public web addresses.</p>
			{/if}
		</div>
	{/if}

	{#if p.existingCourseId}
		<div class="existing" role="status">
			<p><strong>You already have this course{existing ? ` as ${existing.title}` : ''}.</strong></p>
			{#if checkError || check?.error}
				<p class="dx-hint">Couldn’t compare it with your copy ({checkError || check?.error}). Updating keeps your progress and your own edits either way.</p>
			{:else if !check}
				<p class="dx-hint wait"><Loader kind="breathe" size={10} label="Comparing" /> Comparing with your copy…</p>
			{:else if upToDate}
				<p class="dx-hint">Your copy already has revision {check.current}. There’s nothing new to apply.</p>
			{:else}
				<p class="dx-hint">
					Updating it brings {(check.changes && changeWords(check.changes)) || 'small changes'}. Your progress and your own edits stay as they are.
				</p>
			{/if}
		</div>
	{:else}
		<p class="fresh">Your progress starts fresh. Updates from {who} can be applied later without losing it.</p>
	{/if}

	{#if error}<div class="dx-error" role="alert"><span>Couldn’t add it: {error}</span><button type="button" class="dx-link" onclick={add}>Try again</button></div>{/if}

	<div data-footer>
		{#if oncancel}<Button variant="quiet" onclick={oncancel}>Not now</Button>{/if}
		{#if upToDate}
			<Button variant="primary" onclick={openExisting}>Open my copy</Button>
		{:else}
			<Button variant="primary" {busy} onclick={add}>{p.existingCourseId ? 'Update my copy' : 'Add to my CRAM'}</Button>
		{/if}
	</div>
</article>

<style>
	.links {
		display: grid;
		gap: 4px;
		margin: 0;
		padding-inline-start: 18px;
		font-size: 14px;
	}
	.card {
		display: grid;
		gap: 16px;
		padding: 22px 22px 18px;
		overflow: hidden;
		background: var(--dx-pane-solid);
	}
	.band {
		position: absolute;
		inset: 0 0 auto;
		block-size: 56px;
		pointer-events: none;
		opacity: 0.7;
	}
	header {
		position: relative;
		display: grid;
		gap: 6px;
		padding-block-start: 18px;
	}
	.title {
		font-size: 30px;
		line-height: 1.1;
		color: var(--dx-ink);
		text-wrap: balance;
	}
	.subject {
		font-size: 14px;
	}
	.note {
		margin: 0;
		padding: 2px 0 2px 12px;
		border-inline-start: 2px solid var(--dx-accent);
		color: var(--dx-ink-2);
		font-size: 14px;
		line-height: 1.5;
		white-space: pre-line;
	}
	dl {
		margin: 0;
		display: grid;
		grid-template-columns: minmax(0, 1.2fr) minmax(0, 1.4fr) minmax(0, 0.5fr);
		gap: 12px;
	}
	dl div {
		display: grid;
		gap: 2px;
		align-content: start;
	}
	dd {
		margin: 0;
		font-size: 13.5px;
		color: var(--dx-ink);
	}
	.modules {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.fresh {
		font-size: 13.5px;
		color: var(--dx-ink-2);
		padding-block-start: 12px;
		border-block-start: 1px solid var(--dx-line);
	}
	.existing {
		display: grid;
		gap: 4px;
		padding: 10px 12px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-sunk);
		font-size: 13.5px;
	}
	.existing strong {
		font-weight: 600;
		color: var(--dx-ink);
	}
	.wait {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	[data-footer] {
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		gap: 8px;
	}
	@media (max-width: 600px) {
		.card {
			padding: 18px 16px 16px;
		}
		.title {
			font-size: 24px;
		}
		dl {
			grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		}
	}
</style>
