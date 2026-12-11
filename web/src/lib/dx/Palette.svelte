<script lang="ts" module>
	export type PaletteItem = {
		id: string;
		label: string;
		hint?: string;
		/** Its keyboard shortcut, shown at the end of the row. */
		keys?: string;
		/** Extra words it should be found by, never shown. */
		keywords?: string;
		/** unit: jump to it; course: switch; command: do something */
		kind: 'unit' | 'course' | 'command';
		run: () => void;
	};
</script>

<script lang="ts">
	import Box from '@lucide/svelte/icons/box';
	import BookOpen from '@lucide/svelte/icons/book-open';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import CornerDownLeft from '@lucide/svelte/icons/corner-down-left';
	import Search from '@lucide/svelte/icons/search';
	import DitherFill from './DitherFill.svelte';
	import { dissolve, levelTile } from './dither.ts';
	import { ink } from './theme.svelte.ts';

	/**
	 * Ctrl+K: one 22px query line over a dithered scrim; typing filters units, courses and commands. The first row is
	 * the top hit (Enter runs it, or whichever row the arrows picked); Ctrl 1–9 runs the rows under it directly.
	 */
	let { items, onclose }: { items: PaletteItem[]; onclose: () => void } = $props();

	const ICON = { unit: Box, course: BookOpen, command: ChevronRight };
	const KIND = { unit: 'unit', course: 'course', command: 'do' };

	let query = $state('');
	let at = $state(0);
	let input = $state<HTMLInputElement>();
	let list = $state<HTMLUListElement>();
	const words = $derived(query.trim().toLowerCase().split(/\s+/).filter(Boolean));
	// the top hit plus nine more, one for each of Ctrl 1–9
	const shown = $derived(
		words.length ? items.filter((i) => words.every((w) => `${i.label} ${i.hint ?? ''} ${i.keywords ?? ''}`.toLowerCase().includes(w))).slice(0, 10) : items.slice(0, 10)
	);
	const hit = $derived(words.length ? new RegExp(`(${words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi') : null);
	const scrim = $derived(levelTile(20, 2, ink.scrim));

	$effect(() => {
		input?.focus();
	});
	$effect(() => {
		list?.querySelector(`[data-row="${at}"]`)?.scrollIntoView({ block: 'nearest' });
	});

	/** The label cut into runs, with every hit of a query word marked; split's capture group puts hits at odd places. */
	function marks(text: string): { text: string; hit: boolean }[] {
		if (!hit) return [{ text, hit: false }];
		return text
			.split(hit)
			.map((part, i) => ({ text: part, hit: i % 2 === 1 }))
			.filter((p) => p.text);
	}

	function run(item: PaletteItem) {
		onclose();
		item.run();
	}

	function key(e: KeyboardEvent) {
		const digit = /^(Digit|Numpad)([1-9])$/.exec(e.code);
		if (digit && (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey) {
			e.preventDefault();
			const item = shown[Number(digit[2])];
			if (item) run(item);
		} else if (e.key === 'ArrowDown') {
			e.preventDefault();
			at = Math.min(shown.length - 1, at + 1);
		} else if (e.key === 'ArrowUp') {
			e.preventDefault();
			at = Math.max(0, at - 1);
		} else if (e.key === 'Enter' && shown[at]) {
			e.preventDefault();
			run(shown[at]);
		} else if (e.key === 'Escape') {
			e.preventDefault();
			onclose();
		}
	}
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="scrim dx-scrim" style:--scrim-tile={`url(${scrim.url})`} style:--scrim-size={`${scrim.css}px`} onclick={onclose} transition:dissolve={{ duration: 160 }}></div>
<div class="palette dx-pane dx-raised" role="dialog" aria-modal="true" aria-label="Go to or do" transition:dissolve={{ duration: 200 }}>
	<label class="field">
		<DitherFill ramp="center" from={-0.2} to={0.4} cell={3} colors={ink.sweep} opacity={0.4} />
		<span class="glass" aria-hidden="true"><Search /></span>
		<input
			bind:this={input}
			bind:value={query}
			oninput={() => (at = 0)}
			onkeydown={key}
			placeholder="Jump to a unit, begin a review, start a quiz…"
			role="combobox"
			aria-expanded="true"
			aria-controls="palette-list"
			aria-activedescendant={shown[at] ? `pal-${shown[at].id}` : undefined}
			aria-label="Search units and commands"
			autocomplete="off"
			spellcheck="false"
		/>
	</label>
	<ul id="palette-list" role="listbox" aria-label="Results" bind:this={list}>
		{#each shown as item, i (item.id)}
			{@const Icon = ICON[item.kind]}
			{@const top = i === 0}
			<li id={`pal-${item.id}`} role="option" aria-selected={i === at} data-row={i}>
				<button type="button" tabindex="-1" class:top class:on={i === at} onpointermove={() => (at = i)} onclick={() => run(item)}>
					{#if i === at}<DitherFill ramp="up" from={-0.25} to={top ? 0.42 : 0.5} cell={2} colors={[ink.accent]} />{/if}
					<span class="ic" aria-hidden="true"><Icon /></span>
					<span class="text">
						<span class="label">{#each marks(item.label) as part, p (p)}{#if part.hit}<mark>{part.text}</mark>{:else}{part.text}{/if}{/each}</span>
						{#if top && item.hint}<span class="sub">{item.hint}</span>{/if}
					</span>
					<span class="tag">{top ? `top hit · ${KIND[item.kind]}` : KIND[item.kind]}</span>
					<span class="end">
						{#if !top && item.hint}<span class="hint dx-label">{item.hint}</span>{/if}
						{#if item.keys}<kbd class="own" aria-label={`Shortcut ${item.keys}`}>{item.keys}</kbd>{/if}
						{#if i === at}<kbd aria-label="Enter"><CornerDownLeft size={10} /></kbd>{/if}
						{#if !top}<kbd aria-label={`Control ${i}`}>ctrl {i}</kbd>{/if}
					</span>
				</button>
			</li>
		{:else}
			<li class="none">Nothing matches “{query}”.</li>
		{/each}
	</ul>
	<div data-footer class="dx-label">
		<span><kbd>↑</kbd> <kbd>↓</kbd> move</span>
		<span><kbd><CornerDownLeft size={10} /></kbd> go</span>
		<span><kbd>ctrl 1–9</kbd> pick</span>
		<span><kbd>esc</kbd> close</span>
	</div>
</div>

<style>
	.scrim {
		position: fixed;
		inset: 0;
		z-index: 80;
	}
	.palette {
		position: fixed;
		z-index: 81;
		inset-block-start: 14vh;
		inset-inline: 0;
		margin-inline: auto;
		inline-size: min(640px, calc(100% - 24px));
	}
	.field {
		position: relative;
		display: flex;
		align-items: center;
		gap: 12px;
		padding-inline: 18px;
		border-block-end: 1px solid var(--dx-line-2);
		isolation: isolate;
		cursor: text;
	}
	.field > :not(:global(canvas)) {
		position: relative;
	}
	.glass {
		display: grid;
		place-items: center;
		color: var(--dx-ink-3);
	}
	.glass :global(svg) {
		inline-size: 20px;
		block-size: 20px;
	}
	input {
		flex: 1;
		min-inline-size: 0;
		block-size: 60px;
		padding: 0;
		background: transparent;
		border: 0;
		outline: none;
		font: inherit;
		font-size: 22px;
		letter-spacing: -0.01em;
		color: var(--dx-ink);
		caret-color: var(--dx-ink);
	}
	/* the query line is the whole field; it needs no ring of its own */
	input:focus-visible {
		outline: none;
	}
	input::placeholder {
		color: var(--dx-ink-3);
	}
	ul {
		list-style: none;
		margin: 0;
		padding: 6px;
		max-block-size: 56vh;
		overflow: auto;
	}
	button {
		position: relative;
		isolation: isolate;
		display: flex;
		align-items: center;
		gap: 10px;
		inline-size: 100%;
		min-block-size: max(36px, var(--dx-tap));
		padding: 0 10px;
		background: none;
		border: 0;
		border-radius: var(--dx-r);
		overflow: hidden;
		color: var(--dx-ink-2);
		font: inherit;
		font-size: 14px;
		text-align: start;
		cursor: pointer;
	}
	button > :not(:global(canvas)) {
		position: relative;
	}
	/* the top hit: its own block, bigger, with its hint under it */
	li:first-child {
		padding-block-end: 6px;
		margin-block-end: 6px;
		border-block-end: 1px solid var(--dx-line);
	}
	button.top {
		min-block-size: max(58px, var(--dx-tap));
		padding: 6px 12px;
		font-size: 17px;
		font-weight: 500;
	}
	.text {
		display: grid;
		min-inline-size: 0;
	}
	.sub {
		font-size: 12.5px;
		font-weight: 400;
		color: var(--dx-ink-3);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	button.on {
		color: var(--dx-ink);
	}
	.ic {
		display: grid;
		place-items: center;
		inline-size: 18px;
		flex: none;
		color: var(--dx-ink-3);
	}
	.ic :global(svg) {
		inline-size: 14px;
		block-size: 14px;
	}
	.top .ic {
		color: var(--dx-ink-2);
	}
	.top .ic :global(svg) {
		inline-size: 18px;
		block-size: 18px;
	}
	.label {
		min-inline-size: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	mark {
		color: inherit;
		background: none;
		text-decoration: underline;
		text-decoration-color: var(--dx-accent);
		text-decoration-thickness: 2px;
		text-underline-offset: 3px;
	}
	.tag {
		flex: none;
		padding: 0 5px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r-sm);
		background: var(--dx-sunk);
		color: var(--dx-ink-3);
		font-family: var(--dx-mono);
		font-size: 10.5px;
		line-height: 16px;
	}
	.top .tag {
		color: var(--dx-accent-ink);
		border-color: color-mix(in oklch, var(--dx-accent) 45%, transparent);
	}
	.end {
		display: flex;
		align-items: center;
		gap: 8px;
		margin-inline-start: auto;
		padding-inline-start: 8px;
		flex: none;
	}
	.hint {
		max-inline-size: 220px;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-weight: 500;
	}
	.top .hint {
		color: var(--dx-ink-2);
	}
	.none {
		padding: 10px;
		color: var(--dx-ink-3);
	}
	[data-footer] {
		display: flex;
		flex-wrap: wrap;
		gap: 6px 16px;
		padding: 8px 14px;
		border-block-start: 1px solid var(--dx-line);
	}
	@media (max-width: 560px) {
		.palette {
			inset-block-start: 8vh;
		}
		button:not(.top) .hint,
		.end kbd {
			display: none;
		}
		.top .hint {
			max-inline-size: 120px;
		}
	}
</style>
