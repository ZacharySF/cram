<script lang="ts">
	import { message } from '#lib/api/events.svelte.ts';
	import { findQuote, splitMarks } from './quote.ts';
	import type { Mark } from './view.ts';

	/**
	 * A text source (Markdown, notes, code) as one sheet of plain text, the passages cards came from marked in their
	 * unit's tone; the active card's reads strongest. Reports which quotes it found.
	 */
	let {
		url,
		marks,
		active,
		onmatch
	}: {
		url: string;
		marks: readonly Mark[];
		active: string | null;
		/** A mark's quote was looked for: where it was found (always page 1 here), or null. */
		onmatch: (key: string, page: number | null) => void;
	} = $props();

	let text = $state<string | null>(null);
	let error = $state<string | null>(null);
	let sheet = $state<HTMLElement>();

	$effect(() => {
		const from = url;
		let gone = false;
		text = null;
		error = null;
		fetch(from)
			.then((r) => (r.ok ? r.text() : Promise.reject(new Error(`The file didn’t open (${r.status}).`))))
			.then(
				(t) => !gone && (text = t),
				(e) => !gone && (error = message(e))
			);
		return () => {
			gone = true;
		};
	});

	const found = $derived(text === null ? [] : marks.map((m) => ({ m, spans: findQuote([text!], m.quote) })));
	const tones = $derived(new Map(marks.map((m) => [m.key, m.tone])));
	const pieces = $derived(
		text === null ? [] : splitMarks(text, found.flatMap(({ m, spans }) => (spans ?? []).map((s) => ({ start: s.start, end: s.end, key: m.key }))))
	);

	$effect(() => {
		for (const { m, spans } of found) onmatch(m.key, spans ? 1 : null);
	});

	/** A card to bring into view once the text is in. */
	let pending: string | null = null;
	$effect(() => {
		void pieces;
		if (pending && reveal(pending)) pending = null;
	});

	function reveal(key: string): boolean {
		const el = sheet?.querySelector(`mark[data-keys~="${CSS.escape(key)}"]`);
		el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
		return !!el;
	}

	/** Brings a card's passage into view, now or once the text is in. */
	export function scrollToMark(key: string) {
		pending = reveal(key) ? null : key;
	}
</script>

{#if error}
	<p class="dx-error" role="alert"><span>{error}</span></p>
{:else if text === null}
	<p class="dx-hint">Opening…</p>
{:else}
	<!-- one line on purpose: whitespace here would show in the pre-wrapped text -->
	<article class="sheet" bind:this={sheet}>{#each pieces as p, i (i)}{#if p.keys.length}<mark data-keys={p.keys.join(' ')} class:on={!!active && p.keys.includes(active)} style:--tone={tones.get(p.keys[0])}>{p.text}</mark>{:else}{p.text}{/if}{/each}</article>
{/if}

<style>
	.sheet {
		max-inline-size: 720px;
		margin-inline: auto;
		padding: 40px 48px 56px;
		background: var(--dx-pane-solid);
		border: 1px solid var(--dx-line);
		box-shadow: 0 18px 40px -18px oklch(0 0 0 / 0.7);
		font-size: 15px;
		line-height: 1.7;
		color: var(--dx-ink-2);
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
	mark {
		padding: 1px 0;
		color: var(--dx-ink);
		background: color-mix(in oklch, var(--tone) 16%, transparent);
		box-shadow: inset 0 -2px 0 color-mix(in oklch, var(--tone) 55%, transparent);
		box-decoration-break: clone;
		-webkit-box-decoration-break: clone;
		scroll-margin: 80px;
	}
	mark.on {
		background: color-mix(in oklch, var(--tone) 30%, transparent);
		box-shadow: inset 0 -2px 0 var(--tone);
	}
	@media (max-width: 600px) {
		.sheet {
			padding: 22px 18px 32px;
		}
	}
</style>
