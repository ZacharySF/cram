<script lang="ts">
	import Camera from '@lucide/svelte/icons/camera';
	import Check from '@lucide/svelte/icons/check';
	import FileText from '@lucide/svelte/icons/file-text';
	import Globe from '@lucide/svelte/icons/globe';
	import Link from '@lucide/svelte/icons/link';
	import MessageSquare from '@lucide/svelte/icons/message-square';
	import Upload from '@lucide/svelte/icons/upload';
	import X from '@lucide/svelte/icons/x';
	import Button from '#lib/dx/Button.svelte';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import Loader from '#lib/dx/Loader.svelte';
	import Select from '#lib/dx/Select.svelte';
	import { dissolve } from '#lib/dx/dither.ts';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import { bytes } from '#lib/format.ts';
	import { SOURCE_KINDS } from '#lib/model.ts';
	import type { Draft, Item } from './draft.svelte.ts';
	import { linksIn } from './pasted.ts';

	/**
	 * One big drop zone with three doors under it (Documents, Photos, Links), and everything added listed with what it
	 * is, its state once Build sends it, and remove. Links are web pages and videos omp reads by address; each is
	 * checked as it is added (public web addresses only), so a bad one is named here and not at Build. Pasted or dropped
	 * text that isn't a list of addresses goes in as notes. Anything added can carry a comment for the agents, which
	 * becomes its source's Comment. Material the learner mentioned on the first step is listed as a reminder.
	 */
	let { draft }: { draft: Draft } = $props();

	let docs = $state<HTMLInputElement>();
	let photos = $state<HTMLInputElement>();
	let dragging = $state(false);
	let linking = $state(false);
	let pasting = $state(false);
	let pasted = $state('');
	let pasteField = $state<HTMLTextAreaElement>();
	let checking = $state(false);
	let url = $state('');
	let title = $state('');
	let note = $state('');
	let linkError = $state<string | null>(null);
	let urlField = $state<HTMLInputElement>();
	/** The item whose comment is open: one at a time. */
	let commenting = $state<number | null>(null);

	async function drop(e: DragEvent) {
		e.preventDefault();
		dragging = false;
		const dt = e.dataTransfer;
		if (!dt) return;
		if (dt.files.length) {
			draft.addFiles(dt.files);
			return;
		}
		// a link dragged from another tab (one that can't be a source says why in the link form), or text as notes
		const text = dt.getData('text/uri-list') || dt.getData('text/plain');
		const links = linksIn(text);
		if (!links) {
			draft.addPasted(text);
			return;
		}
		for (const u of links) {
			const wrong = await draft.addLink(u);
			if (wrong) {
				linking = true;
				url = u;
				linkError = wrong;
			}
		}
	}

	function addPasted() {
		draft.addPasted(pasted);
		pasted = '';
		pasting = false;
	}

	async function addLink(e: SubmitEvent) {
		e.preventDefault();
		if (!url.trim() || checking) return;
		checking = true;
		linkError = await draft.addLink(url, title, note);
		checking = false;
		if (linkError) return;
		url = '';
		title = '';
		note = '';
		urlField?.focus();
	}

	function meta(it: Item): string {
		if (it.kind === 'link') return `Link · ${it.host}`;
		return `${it.photo ? 'Photo' : (SOURCE_KINDS.find((k) => k.value === it.source)?.label ?? 'File')} · ${bytes(it.file.size)}`;
	}

	function commentKey(e: KeyboardEvent) {
		// the comment is kept as it is typed: these only close it, and Escape stays out of the window's own close
		if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) {
			e.preventDefault();
			e.stopPropagation();
			commenting = null;
		}
	}

	const ready = $derived(draft.items.filter((i) => !i.error).length);
</script>

{#if draft.mentioned.length}
	<p class="mentioned">
		<span class="dx-label">You mentioned</span>
		<span class="dx-soft">{draft.mentioned.join(' · ')}</span>
	</p>
{/if}

<div class="zone">
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		class="drop"
		class:on={dragging}
		ondragover={(e) => {
			e.preventDefault();
			dragging = true;
		}}
		ondragleave={() => (dragging = false)}
		ondrop={drop}
	>
		<DitherFill ramp="up" from={-0.7} to={dragging ? 0.5 : 0.14} cell={3} colors={[ink.accent]} opacity={0.35} />
		<button type="button" class="disc" aria-label="Choose files" onclick={() => docs?.click()}><Upload /></button>
		<span class="words">
			<span class="line">Drop files, photos or links here</span>
			<span class="dx-faint sub"
				>or <button type="button" class="dx-link" onclick={() => docs?.click()}>choose from your computer</button>, or
				<button
					type="button"
					class="dx-link"
					aria-expanded={pasting}
					onclick={() => {
						pasting = !pasting;
						if (pasting) queueMicrotask(() => pasteField?.focus());
					}}>paste text</button
				></span
			>
		</span>
	</div>
	<div class="doors">
		<button type="button" class="door" onclick={() => docs?.click()}>
			<span class="ic"><FileText /></span>
			<span class="t"><span class="dt">Documents</span><span class="dx-faint">PDF, Word, slides</span></span>
		</button>
		<button type="button" class="door" onclick={() => photos?.click()}>
			<span class="ic"><Camera /></span>
			<span class="t"><span class="dt">Photos</span><span class="dx-faint">Notes, the board, book pages</span></span>
		</button>
		<button
			type="button"
			class="door"
			aria-expanded={linking}
			onclick={() => {
				linking = !linking;
				if (linking) queueMicrotask(() => urlField?.focus());
			}}
		>
			<span class="ic"><Link /></span>
			<span class="t"><span class="dt">Links</span><span class="dx-faint">Web pages and videos</span></span>
		</button>
	</div>
	<input bind:this={docs} type="file" multiple hidden accept=".pdf,.doc,.docx,.ppt,.pptx,.key,.odt,.odp,.rtf,.txt,.md,.epub,.tex,.html,image/*" onchange={(e) => (draft.addFiles(e.currentTarget.files), (e.currentTarget.value = ''))} />
	<input bind:this={photos} type="file" multiple hidden accept="image/*" capture="environment" onchange={(e) => (draft.addFiles(e.currentTarget.files, true), (e.currentTarget.value = ''))} />
</div>

{#if pasting}
	<div class="dx-field paste" transition:dissolve={{ duration: 160 }}>
		<textarea bind:this={pasteField} class="dx-textarea" bind:value={pasted} rows="6" aria-label="Text for CRAM to read" placeholder="Paste notes, the syllabus, a page of the textbook…"></textarea>
		<div class="paste-foot">
			<span class="dx-hint">It goes in as notes CRAM reads.</span>
			<Button onclick={addPasted} disabled={!pasted.trim()}>Add text</Button>
		</div>
	</div>
{/if}

{#if linking}
	<form class="link" onsubmit={addLink} transition:dissolve={{ duration: 160 }} novalidate>
		<label class="dx-field url">
			<span class="dx-label">Paste a link</span>
			<input bind:this={urlField} class="dx-input" type="url" inputmode="url" bind:value={url} placeholder="https://www.khanacademy.org/…" aria-invalid={linkError ? 'true' : undefined} autocomplete="off" />
		</label>
		<label class="dx-field name">
			<span class="dx-label">Call it <span class="dx-faint">(optional)</span></span>
			<input class="dx-input" bind:value={title} placeholder="Multivariable chain rule" autocomplete="off" />
		</label>
		<label class="dx-field note">
			<span class="dx-label">Comment <span class="dx-faint">(optional)</span></span>
			<input class="dx-input" bind:value={note} placeholder="A note for the agents" maxlength="2000" autocomplete="off" />
		</label>
		<Button type="submit" disabled={!url.trim()} busy={checking}>Add link</Button>
		{#if linkError}<p class="dx-hint bad" role="alert">{linkError}</p>{/if}
	</form>
{/if}

{#if draft.items.length}
	<ul class="list" aria-label="Added">
		{#each draft.items as it (it.key)}
			<li class="row" class:failed={it.error || it.status === 'failed'} transition:dissolve={{ duration: 160 }}>
				{#if it.kind === 'file' && it.photo}
					<img class="thumb" src={it.photo} alt="" />
				{:else}
					<span class="ric">{#if it.kind === 'link'}<Globe />{:else}<FileText />{/if}</span>
				{/if}
				<span class="text">
					<span class="name" title={it.kind === 'link' ? it.url : it.file.name}>{it.kind === 'link' ? it.title || it.url.replace(/^https?:\/\//, '') : it.file.name}</span>
					<span class="meta">{it.error || meta(it)}</span>
					{#if it.note.trim() && commenting !== it.key}<span class="said">{it.note}</span>{/if}
				</span>
				{#if it.kind === 'file' && !it.photo && it.status === 'added'}
					<Select look="chip" options={SOURCE_KINDS} bind:value={it.source} label={`Kind of ${it.file.name}`} />
				{/if}
				{#if it.status === 'sending'}
					<span class="state reading"><Loader kind="breathe" size={12} color={ink.accent} label="Sending" />Sending…</span>
				{:else if it.status === 'sent'}
					<span class="state ready"><Check />Added</span>
				{:else if it.status === 'failed' || it.error}
					<span class="state bad">{it.status === 'failed' ? 'Didn’t go' : 'Can’t use'}</span>
				{/if}
				{#if it.status !== 'sent' && it.status !== 'sending' && !(it.error && it.status === 'added')}
					<button
						type="button"
						class="dx-icon"
						class:set={!!it.note.trim()}
						aria-expanded={commenting === it.key}
						title="A comment for the agents: what to use it for, which parts matter"
						aria-label={`${it.note.trim() ? 'Edit comment on' : 'Comment on'} ${it.kind === 'link' ? it.url : it.file.name}`}
						onclick={() => (commenting = commenting === it.key ? null : it.key)}><MessageSquare /></button
					>
				{/if}
				{#if it.status !== 'sent' && it.status !== 'sending' && !it.sourceId}
					<button type="button" class="dx-icon" aria-label={`Remove ${it.kind === 'link' ? it.url : it.file.name}`} onclick={() => draft.remove(it.key)}><X /></button>
				{/if}
				{#if commenting === it.key}
					<div class="comment" transition:dissolve={{ duration: 160 }} {@attach (el) => el.scrollIntoView({ block: 'nearest' })}>
						<textarea
							class="dx-textarea"
							bind:value={it.note}
							rows="2"
							maxlength="2000"
							{@attach (el) => el.focus({ preventScroll: true })}
							aria-label={`Comment on ${it.kind === 'link' ? it.url : it.file.name}`}
							placeholder="Only chapters 4–6 are on the exam. Use its notation for the questions."
							onkeydown={commentKey}
						></textarea>
						<span class="dx-hint"
							>The agents read it with this source; it shows as its Comment on Sources. <button type="button" class="dx-link" onclick={() => (commenting = null)}>Done</button></span
						>
					</div>
				{/if}
			</li>
		{/each}
	</ul>
	<p class="dx-hint count">{ready === 1 ? 'One thing' : `${ready} things`} for CRAM to read. Empty files are left out.</p>
{:else}
	<p class="dx-hint">Nothing yet? That’s fine: CRAM builds from the name and what you told it, and you can add material later.</p>
{/if}

<style>
	.zone {
		display: grid;
		gap: 10px;
	}
	.drop {
		position: relative;
		isolation: isolate;
		overflow: hidden;
		display: grid;
		place-content: center;
		justify-items: center;
		gap: 6px;
		min-block-size: 150px;
		padding: 18px;
		border: 1.5px dashed var(--dx-line-3);
		border-radius: var(--dx-r);
		background: var(--dx-sunk);
		text-align: center;
		transition: border-color 140ms var(--dx-ease);
	}
	.drop.on {
		border-color: var(--dx-accent);
	}
	.drop > :not(:global(canvas)) {
		position: relative;
	}
	.mentioned {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 6px 12px;
		margin: 0;
		font-size: 14px;
	}
	.disc {
		display: grid;
		place-items: center;
		inline-size: 48px;
		block-size: 48px;
		margin-block-end: 4px;
		padding: 0;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: var(--dx-pane-2);
		color: var(--dx-ink);
		cursor: pointer;
	}
	.disc :global(svg) {
		inline-size: 20px;
		block-size: 20px;
	}
	.words {
		display: grid;
		gap: 4px;
	}
	.line {
		font-size: 17px;
		font-weight: 500;
	}
	.sub {
		font-size: 13.5px;
	}
	.sub .dx-link {
		font-size: inherit;
	}
	.doors {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 10px;
	}
	.door {
		display: flex;
		align-items: center;
		gap: 10px;
		min-inline-size: 0;
		padding: 10px 14px 10px 10px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: var(--dx-pane);
		color: var(--dx-ink);
		font: inherit;
		text-align: start;
		cursor: pointer;
		transition: border-color 140ms var(--dx-ease);
	}
	.door:hover,
	.door[aria-expanded='true'] {
		border-color: var(--dx-line-3);
	}
	.door[aria-expanded='true'] .ic {
		background: color-mix(in oklch, var(--dx-accent) 22%, transparent);
	}
	.ic {
		display: grid;
		place-items: center;
		inline-size: 34px;
		block-size: 34px;
		flex: none;
		border-radius: var(--dx-r-sm);
		background: var(--dx-line);
	}
	.ic :global(svg) {
		inline-size: 16px;
		block-size: 16px;
	}
	.t {
		display: grid;
		gap: 1px;
		min-inline-size: 0;
		font-size: 12.5px;
	}
	.dt {
		font-size: 14px;
		font-weight: 600;
	}
	.t .dx-faint {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.link {
		display: grid;
		grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr) minmax(0, 1fr) auto;
		align-items: end;
		gap: 10px;
	}
	.link .dx-hint {
		grid-column: 1 / -1;
		margin: 0;
	}
	.bad {
		color: var(--dx-a2);
	}
	.paste-foot {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	.paste-foot .dx-hint {
		flex: 1;
		margin: 0;
	}
	.list {
		list-style: none;
		margin: 0;
		padding: 0 4px;
		border: 1px solid var(--dx-line);
		background: var(--dx-pane);
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 12px;
		min-block-size: 56px;
		padding: 8px 4px 8px 8px;
		border-block-start: 1px solid var(--dx-line);
	}
	.row:first-child {
		border-block-start: 0;
	}
	.ric,
	.thumb {
		inline-size: 38px;
		block-size: 38px;
		flex: none;
		border: 1px solid var(--dx-line-2);
		border-radius: 6px;
		background: var(--dx-sunk);
	}
	.ric {
		display: grid;
		place-items: center;
		color: var(--dx-ink-2);
	}
	.ric :global(svg) {
		inline-size: 17px;
		block-size: 17px;
	}
	.thumb {
		object-fit: cover;
	}
	.text {
		flex: 1;
		min-inline-size: 0;
		display: grid;
		gap: 2px;
	}
	.name {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 14.5px;
		font-weight: 500;
	}
	.meta {
		color: var(--dx-ink-3);
		font-size: 12.5px;
	}
	.failed .meta {
		color: var(--dx-a2);
	}
	.said {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--dx-ink-2);
		font-size: 13px;
	}
	.dx-icon.set {
		color: var(--dx-accent);
	}
	/* the comment opens under its row, lined up with the name, and scrolls clear of the window's sticky Back / Next */
	.comment {
		flex-basis: 100%;
		display: grid;
		gap: 6px;
		padding: 2px 4px 4px 50px;
		scroll-margin-block-end: 96px;
	}
	.comment .dx-hint {
		margin: 0;
	}
	.state {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 3px 10px;
		border-radius: var(--dx-r-sm);
		font: 500 12.5px / 1.4 var(--dx-sans);
		white-space: nowrap;
	}
	.state :global(svg) {
		inline-size: 13px;
		block-size: 13px;
	}
	.ready {
		color: var(--dx-ink-2);
		background: var(--dx-line);
	}
	.reading {
		color: var(--dx-ink);
		background: color-mix(in oklch, var(--dx-accent) 14%, transparent);
	}
	.state.bad {
		background: color-mix(in oklch, var(--dx-a2) 14%, transparent);
	}
	.count {
		margin: 0;
	}
	@media (max-width: 760px) {
		.doors {
			grid-template-columns: 1fr;
			gap: 8px;
		}
		.door {
			padding-block: 8px;
		}
		.drop {
			min-block-size: 120px;
		}
		.link {
			grid-template-columns: 1fr;
		}
		.comment {
			padding-inline-start: 0;
		}
	}
</style>
