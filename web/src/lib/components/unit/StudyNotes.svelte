<script lang="ts">
	import { page } from '$app/state';
	import { onDestroy, tick, type Snippet } from 'svelte';
	import { api } from '#lib/api/client.ts';
	import { message } from '#lib/api/events.svelte.ts';
	import type { NotesHighlight, NotesStudy, PartMark } from '#lib/api/bindings.ts';
	import { ui } from '#lib/ui.svelte.ts';
	import type { Form, Notes, Part } from './notes.ts';
	import { anchorOf, firstShaky, placeHighlights } from './study.ts';
	import { offsetAt, rangeOf, textMap } from './textmap.ts';

	/**
	 * The notes with what you add to them: Got it / Shaky closing each part (Shaky brings the unit back in the plan,
	 * before its next quiz) and your highlights (select words, Highlight; click one, Remove). Highlights are found
	 * again by their words, so they outlive a rewrite; in the Detailed notes those whose words are gone are listed under
	 * them. `#shaky` in the address goes to the first shaky part, open. `body` draws the notes, with the marks as its
	 * `partFoot`.
	 */
	let { unitId, notes, form, body }: { unitId: string; notes: Notes; form: Form; body: Snippet<[Snippet<[Part, number]>]> } = $props();

	let study = $state<NotesStudy | null>(null);
	$effect(() => {
		// again after a rewrite: marks on parts that went are no longer listed
		void notes;
		api.notesStudy(unitId).then(
			(s) => (study = s),
			(e: unknown) => ui.say(`Couldn’t load your marks and highlights: ${message(e)}`)
		);
	});

	// ── Got it / Shaky ──
	const markOf = (part: string) => study?.marks.find((m) => m.part === part)?.mark ?? null;
	let saving = $state<string | null>(null);
	async function setMark(part: string, mark: PartMark | null) {
		saving = part;
		try {
			study = await api.markPart(unitId, { part, mark });
		} catch (e) {
			ui.say(`Couldn’t mark it: ${message(e)}`);
		} finally {
			saving = null;
		}
	}

	// `#shaky`: the first shaky part, once the marks are in. The address then names that part, so it is gone to as any
	// part's anchor is, opened first when it is folded (NotesBody); with none Shaky, the notes.
	let arrived = false;
	$effect(() => {
		if (arrived || !study || page.url.hash !== '#shaky') return;
		arrived = true;
		const id = firstShaky(notes, study.marks);
		void tick().then(() => (id ? location.replace(`#${id}`) : document.getElementById('notes')?.scrollIntoView({ block: 'start' })));
	});

	// ── highlights ──
	const NAME = 'cram-notes';
	const painting = typeof CSS !== 'undefined' && 'highlights' in CSS;
	let box = $state<HTMLElement>();
	let placed: { id: string; start: number; end: number }[] = [];
	let orphans = $state<NotesHighlight[]>([]);

	/** Finds every highlight in the notes as they read now and paints it (nothing on the page changes). */
	function paint() {
		if (!box || !study) return;
		const map = textMap(box);
		const found = placeHighlights(map.text, study.highlights);
		placed = form === 'summary' ? [] : found.placed;
		if (form === 'detailed') orphans = found.orphans;
		if (!painting) return;
		const ranges = placed.flatMap((p) => rangeOf(map, p.start, p.end) ?? []);
		CSS.highlights.set(NAME, new Highlight(...ranges));
	}
	let frame = 0;
	const repaint = () => {
		cancelAnimationFrame(frame);
		frame = requestAnimationFrame(paint);
	};
	$effect(() => {
		void study?.highlights.length;
		void form;
		if (!box) return;
		repaint();
		// steps revealed, blocks opened: the text moved
		const watch = new MutationObserver(repaint);
		watch.observe(box, { childList: true, subtree: true, characterData: true });
		return () => watch.disconnect();
	});
	onDestroy(() => {
		cancelAnimationFrame(frame);
		if (painting) CSS.highlights.delete(NAME);
	});

	/** The little bar over a selection (Highlight) or a highlight clicked (Remove). */
	let bar = $state<{ x: number; y: number; add: { start: number; end: number; text: string } | null; remove: string[] } | null>(null);
	function selected() {
		const sel = getSelection();
		if (!box || !sel?.rangeCount || form === 'summary') return (bar = null);
		const r = sel.getRangeAt(0);
		if (!box.contains(r.commonAncestorContainer)) return (bar = null);
		const map = textMap(box);
		const start = offsetAt(map, r.startContainer, r.startOffset);
		const end = offsetAt(map, r.endContainer, r.endOffset);
		const remove = placed.filter((p) => (start === end ? p.start <= start && start < p.end : p.start < end && p.end > start)).map((p) => p.id);
		const add = start < end && map.text.slice(start, end).trim() ? { start, end, text: map.text } : null;
		if (!add && !remove.length) return (bar = null);
		const rect = r.getClientRects()[0] ?? r.getBoundingClientRect();
		bar = { x: rect.left + rect.width / 2, y: rect.top, add, remove };
	}
	async function highlight() {
		const a = bar?.add;
		bar = null;
		if (!a || !study) return;
		try {
			const h = await api.addHighlight(unitId, anchorOf(a.text, a.start, a.end));
			study.highlights.push(h);
			getSelection()?.removeAllRanges();
		} catch (e) {
			ui.say(`Couldn’t highlight it: ${message(e)}`);
		}
	}
	async function unhighlight(ids: string[]) {
		bar = null;
		try {
			for (const id of ids) study = await api.removeHighlight(unitId, id);
		} catch (e) {
			ui.say(`Couldn’t remove it: ${message(e)}`);
		}
	}
</script>

<svelte:document onscrollcapture={() => (bar = null)} />

{#snippet foot(p: Part)}
	{@const m = markOf(p.title)}
	<div class="marks" data-no-highlight aria-busy={saving === p.title || undefined}>
		<button type="button" class="mark" aria-pressed={m === 'got'} disabled={!study} onclick={() => setMark(p.title, m === 'got' ? null : 'got')}>Got it</button>
		<button
			type="button"
			class="mark shaky"
			aria-pressed={m === 'shaky'}
			disabled={!study}
			title="The plan brings this part back before the unit’s next quiz"
			onclick={() => setMark(p.title, m === 'shaky' ? null : 'shaky')}>Shaky</button
		>
	</div>
{/snippet}

<div class="study" bind:this={box} onpointerup={() => setTimeout(selected)} onkeyup={selected} role="presentation">
	{@render body(foot)}
</div>

{#if form === 'detailed' && orphans.length}
	<section class="gone" aria-label="Highlights no longer in the notes">
		<h3 class="dx-label">Highlights no longer in the notes</h3>
		<ul>
			{#each orphans as h (h.id)}
				<li><mark>{h.quote}</mark><button type="button" class="dx-link" onclick={() => unhighlight([h.id])}>Remove</button></li>
			{/each}
		</ul>
	</section>
{/if}

{#if bar}
	<div class="bar" style:left="{bar.x}px" style:top="{bar.y}px" role="toolbar" aria-label="Highlight" tabindex="-1" onpointerdown={(e) => e.preventDefault()}>
		{#if bar.add}<button type="button" onclick={highlight}>Highlight</button>{/if}
		{#if bar.remove.length}<button type="button" onclick={() => bar && unhighlight(bar.remove)}>Remove highlight</button>{/if}
	</div>
{/if}

<style>
	.study {
		display: contents;
	}
	:global(::highlight(cram-notes)) {
		background-color: oklch(0.85 0.15 90 / 0.32);
	}
	.marks {
		display: flex;
		justify-content: flex-end;
		gap: 4px;
	}
	.mark {
		padding: 3px 10px;
		border: 1px solid var(--dx-line-2);
		border-radius: 3px;
		background: none;
		color: var(--dx-ink-3);
		font: 11px var(--dx-mono);
		cursor: pointer;
	}
	.mark:hover:not(:disabled) {
		border-color: var(--dx-line-3);
		color: var(--dx-ink-2);
	}
	.mark[aria-pressed='true'] {
		border-color: var(--dx-accent);
		color: var(--dx-ink);
		background: color-mix(in oklch, var(--dx-accent) 14%, transparent);
	}
	.mark.shaky[aria-pressed='true'] {
		border-color: var(--dx-a2);
		background: color-mix(in oklch, var(--dx-a2) 16%, transparent);
	}
	.gone {
		display: grid;
		gap: 6px;
		padding: 12px 14px;
		border: 1px dashed var(--dx-line-3);
	}
	.gone h3 {
		margin: 0;
	}
	.gone ul {
		display: grid;
		gap: 4px;
		margin: 0;
		padding: 0;
		list-style: none;
		font-size: 13px;
	}
	.gone li {
		display: flex;
		align-items: baseline;
		gap: 10px;
	}
	.gone mark {
		background: oklch(0.85 0.15 90 / 0.25);
		color: var(--dx-ink);
	}
	.gone button {
		font-size: 12px;
	}
	.bar {
		position: fixed;
		z-index: 30;
		display: flex;
		gap: 2px;
		padding: 3px;
		transform: translate(-50%, calc(-100% - 6px));
		border: 1px solid var(--dx-line-3);
		border-radius: 4px;
		background: var(--dx-pane-solid, var(--dx-pane));
	}
	.bar button {
		padding: 4px 10px;
		border: 0;
		border-radius: 3px;
		background: none;
		color: var(--dx-ink);
		font: 12px var(--dx-mono);
		cursor: pointer;
	}
	.bar button:hover {
		background: color-mix(in oklch, var(--dx-accent) 18%, transparent);
	}
</style>
