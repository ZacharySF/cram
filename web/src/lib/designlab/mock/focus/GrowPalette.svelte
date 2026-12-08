<script lang="ts">
	import Box from '@lucide/svelte/icons/box';
	import BookOpen from '@lucide/svelte/icons/book-open';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import CornerDownLeft from '@lucide/svelte/icons/corner-down-left';
	import Search from '@lucide/svelte/icons/search';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { levelTile } from '#lib/dx/dither.ts';
	import { cssVars, ink } from '#lib/dx/theme.svelte.ts';
	import { PALETTE_ITEMS, PALETTE_QUERY } from '../data.ts';

	/**
	 * q8 C: today's palette (TodayPalette) with Rika's spotlight (RkSpotlight) mixed in. Today's dithered scrim, square
	 * raised pane, centre-dithered field, mono kind tags and accent dither on the selected row; A's 22px query line with
	 * its search icon and caret, the bigger "Top hit" first row, and hints on the right of each row with its key.
	 */
	const scrim = $derived(levelTile(20, 2, ink.scrim));
	const ICON = { unit: Box, course: BookOpen, command: ChevronRight };
	const KIND = { unit: 'unit', course: 'course', command: 'do' };

	/** The label cut into runs, with every case-insensitive hit of the query marked. */
	function marks(text: string): [string, boolean][] {
		const q = PALETTE_QUERY.toLowerCase();
		const out: [string, boolean][] = [];
		let from = 0;
		for (let at = text.toLowerCase().indexOf(q); at !== -1; at = text.toLowerCase().indexOf(q, at + q.length)) {
			if (at > from) out.push([text.slice(from, at), false]);
			out.push([text.slice(at, at + q.length), true]);
			from = at + q.length;
		}
		if (from < text.length) out.push([text.slice(from), false]);
		return out;
	}
</script>

<div class="dx layer" style={cssVars()}>
	<div class="scrim dx-scrim" style:--scrim-tile={`url(${scrim.url})`} style:--scrim-size={`${scrim.css}px`}></div>
	<div class="palette dx-pane dx-raised" role="dialog" aria-label="Go to or do">
		<div class="field">
			<DitherFill ramp="center" from={-0.2} to={0.4} cell={3} colors={ink.sweep} opacity={0.4} />
			<span class="in">
				<Search size={20} />
				<span class="query">{PALETTE_QUERY}<i class="caret"></i></span>
			</span>
		</div>
		<ul role="listbox" aria-label="Results">
			{#each PALETTE_ITEMS as item, i (item.label)}
				{@const Icon = ICON[item.kind]}
				{@const top = i === 0}
				<li role="option" aria-selected={top}>
					<span class="row" class:top class:on={top}>
						{#if top}<DitherFill ramp="left" from={-0.3} to={0.5} cell={2} colors={[ink.accent]} />{/if}
						<span class="ic" aria-hidden="true"><Icon /></span>
						<span class="label">{#each marks(item.label) as [text, hit], part (part)}{#if hit}<mark>{text}</mark>{:else}{text}{/if}{/each}</span>
						<span class="tag">{KIND[item.kind]}</span>
						<span class="end">
							{#if top}
								<span class="hint dx-label">Top hit</span>
								<kbd><CornerDownLeft size={10} /></kbd>
							{:else}
								{#if item.hint}<span class="hint dx-label">{item.hint}</span>{/if}
								<kbd>ctrl {i}</kbd>
							{/if}
						</span>
					</span>
				</li>
			{/each}
		</ul>
		<footer class="dx-label">
			<span><kbd>↑</kbd> <kbd>↓</kbd> move</span>
			<span><kbd><CornerDownLeft size={10} /></kbd> go</span>
			<span><kbd>esc</kbd> close</span>
		</footer>
	</div>
</div>

<style>
	.layer {
		position: absolute;
		inset: 0;
		z-index: 80;
		font-family: var(--dx-sans);
		color: var(--dx-ink);
	}
	.scrim {
		position: absolute;
		inset: 0;
	}
	.palette {
		position: absolute;
		inset-block-start: 14%;
		inset-inline: 0;
		margin-inline: auto;
		inline-size: 600px;
	}
	.field {
		position: relative;
		border-block-end: 1px solid var(--dx-line-2);
		isolation: isolate;
	}
	.in {
		position: relative;
		display: flex;
		align-items: center;
		gap: 12px;
		block-size: 60px;
		padding: 0 18px;
		color: var(--dx-ink-3);
	}
	.query {
		flex: 1;
		display: flex;
		align-items: center;
		color: var(--dx-ink);
		font-size: 22px;
		line-height: 1.3;
		letter-spacing: -0.01em;
	}
	.caret {
		inline-size: 1.5px;
		block-size: 24px;
		margin-inline-start: 1px;
		background: var(--dx-ink);
	}
	ul {
		list-style: none;
		margin: 0;
		padding: 6px;
	}
	.row {
		position: relative;
		isolation: isolate;
		display: flex;
		align-items: center;
		gap: 10px;
		inline-size: 100%;
		min-block-size: max(36px, var(--dx-tap));
		padding: 0 10px;
		color: var(--dx-ink-2);
		font-size: 14px;
	}
	.row > :not(:global(canvas)) {
		position: relative;
	}
	.row.top {
		min-block-size: 50px;
		padding: 0 12px;
		font-size: 16px;
		font-weight: 500;
	}
	.row.on {
		color: var(--dx-ink);
	}
	.ic {
		display: grid;
		place-items: center;
		inline-size: 18px;
		color: var(--dx-ink-3);
	}
	.ic :global(svg) {
		inline-size: 14px;
		block-size: 14px;
	}
	.top .ic :global(svg) {
		inline-size: 18px;
		block-size: 18px;
	}
	.top .ic {
		color: var(--dx-ink-2);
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
		background: var(--dx-sunk);
		color: var(--dx-ink-3);
		font: 400 10.5px / 16px var(--dx-mono);
	}
	.end {
		display: flex;
		align-items: center;
		gap: 10px;
		margin-inline-start: auto;
		flex: none;
	}
	.top .hint {
		color: var(--dx-ink-2);
	}
	footer {
		display: flex;
		gap: 16px;
		padding: 8px 14px;
		border-block-start: 1px solid var(--dx-line);
	}
</style>
