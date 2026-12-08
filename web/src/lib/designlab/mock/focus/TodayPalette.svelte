<script lang="ts">
	import Box from '@lucide/svelte/icons/box';
	import BookOpen from '@lucide/svelte/icons/book-open';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import CornerDownLeft from '@lucide/svelte/icons/corner-down-left';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { levelTile } from '#lib/dx/dither.ts';
	import { cssVars, ink } from '#lib/dx/theme.svelte.ts';
	import { PALETTE_ITEMS, PALETTE_QUERY } from '../data.ts';

	/**
	 * CRAM's Ctrl K palette today (dx/Palette.svelte), static and inert, laid over a shell: the dithered scrim, the
	 * square raised pane at 14% of the height, the field with its centre dither and the typed query, the results with
	 * the first one selected (accent dither from the left), mono hints and the key footer. The real one focus-traps,
	 * so it is redrawn here rather than mounted.
	 */
	const scrim = $derived(levelTile(20, 2, ink.scrim));
	const at = 0;
</script>

<div class="dx layer" style={cssVars()}>
	<div class="scrim dx-scrim" style:--scrim-tile={`url(${scrim.url})`} style:--scrim-size={`${scrim.css}px`}></div>
	<div class="palette dx-pane dx-raised" role="dialog" aria-label="Go to or do">
		<div class="field">
			<DitherFill ramp="center" from={-0.2} to={0.4} cell={3} colors={ink.sweep} opacity={0.4} />
			<input value={PALETTE_QUERY} readonly tabindex="-1" placeholder="Jump to a unit, begin a review, start a quiz…" aria-label="Search units and commands" />
		</div>
		<ul role="listbox" aria-label="Results">
			{#each PALETTE_ITEMS as item, i (item.label)}
				<li role="option" aria-selected={i === at}>
					<span class="row" class:on={i === at}>
						{#if i === at}<DitherFill ramp="left" from={-0.3} to={0.5} cell={2} colors={[ink.accent]} />{/if}
						<span class="ic" aria-hidden="true">
							{#if item.kind === 'unit'}<Box />{:else if item.kind === 'course'}<BookOpen />{:else}<ChevronRight />{/if}
						</span>
						<span class="label">{item.label}</span>
						{#if item.hint}<span class="hint dx-label">{item.hint}</span>{/if}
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
	input {
		position: relative;
		display: block;
		inline-size: 100%;
		block-size: 52px;
		padding: 0 18px;
		background: transparent;
		border: 0;
		outline: none;
		font: inherit;
		font-size: 16px;
		color: var(--dx-ink);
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
	.row.on {
		color: var(--dx-ink);
	}
	.ic {
		display: grid;
		place-items: center;
		inline-size: 16px;
		color: var(--dx-ink-3);
	}
	.ic :global(svg) {
		inline-size: 14px;
		block-size: 14px;
	}
	.label {
		flex: 1;
		min-inline-size: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	footer {
		display: flex;
		gap: 16px;
		padding: 8px 14px;
		border-block-start: 1px solid var(--dx-line);
	}
</style>
