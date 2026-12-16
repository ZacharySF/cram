<script lang="ts">
	import type { Snippet } from 'svelte';
	import { bayer, LEVELS } from './dither.ts';

	/**
	 * The frame every Plan & progress mock sits in: CRAM's ground and type, the Bayer masks as `--b2`…`--b14`, and the
	 * small vocabulary the mocks share (labels, panes, dither cells by level, tags, buttons), scoped under `.plm`.
	 */
	let { children, pad = 28 }: { children: Snippet; pad?: number } = $props();
	const masks = LEVELS.map((l) => `--b${l}: ${bayer(l)}`).join('; ');
</script>

<div class="plm" style={masks} style:padding={`${pad}px`}>{@render children()}</div>

<style>
	.plm {
		position: relative;
		box-sizing: border-box;
		block-size: 100%;
		overflow: hidden;
		background: var(--dx-ground);
		color: var(--dx-ink);
		font-family: var(--dx-sans);
		font-size: 14px;
		line-height: 1.4;
	}
	.plm :global(*) {
		box-sizing: border-box;
		margin: 0;
	}
	.plm :global(.lbl) {
		font-family: var(--dx-mono);
		font-size: 11px;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--dx-ink-3);
	}
	.plm :global(.px) {
		font-family: var(--dx-pixel);
		line-height: 1;
	}
	.plm :global(.mono) {
		font-family: var(--dx-mono);
	}
	.plm :global(.soft) {
		color: var(--dx-ink-3);
		font-size: 13px;
	}
	.plm :global(.pane) {
		border: 1px solid var(--dx-line-2);
		background: var(--dx-pane);
		padding: 16px;
		min-inline-size: 0;
		min-block-size: 0;
	}
	/* dither cells: density is proficiency */
	.plm :global(.dz) {
		display: block;
		background: var(--dx-accent);
		mask: var(--b12) 0 0 / 9px 9px repeat;
	}
	.plm :global(.dz.shaky) {
		mask-image: var(--b4);
	}
	.plm :global(.dz.new) {
		background: none;
		mask: none;
		box-shadow: inset 0 0 0 1px var(--dx-line-2);
	}
	.plm :global(.dz.faint) {
		mask-image: var(--b2);
	}
	.plm :global(.dz.solid) {
		mask: none;
	}
	.plm :global(.tag) {
		display: inline-block;
		padding: 1px 6px;
		border: 1px solid var(--dx-line-3);
		border-radius: var(--dx-r-sm);
		font-family: var(--dx-mono);
		font-size: 10px;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--dx-ink-2);
		white-space: nowrap;
	}
	.plm :global(.tag.acc) {
		border-color: var(--dx-chat);
		color: var(--dx-chat);
	}
	.plm :global(.btn) {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 7px 14px;
		border: 1px solid var(--dx-ink);
		border-radius: var(--dx-r);
		background: var(--dx-ink);
		color: var(--dx-ground);
		font-family: var(--dx-mono);
		font-size: 12px;
		cursor: pointer;
	}
	.plm :global(.btn.ghost) {
		background: none;
		border-color: var(--dx-line-3);
		color: var(--dx-ink);
	}
	.plm :global(.seg) {
		display: inline-flex;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		overflow: hidden;
	}
	.plm :global(.seg button) {
		position: relative;
		padding: 5px 12px;
		border: 0;
		background: none;
		color: var(--dx-ink-3);
		font-family: var(--dx-mono);
		font-size: 11px;
		cursor: pointer;
	}
	.plm :global(.seg button.on) {
		color: var(--dx-ink);
	}
	.plm :global(.seg button.on::before) {
		content: '';
		position: absolute;
		inset: 0;
		background: var(--dx-accent);
		mask: var(--b2) 0 0 / 4px 4px repeat;
		z-index: -1;
	}
	.plm :global(.seg button.on) {
		isolation: isolate;
	}
	.plm :global(.box) {
		flex: none;
		display: inline-block;
		inline-size: 14px;
		block-size: 14px;
		border: 1px solid var(--dx-line-3);
		border-radius: var(--dx-r-sm);
	}
	.plm :global(.box.on) {
		border-color: var(--dx-accent);
		background: var(--dx-accent);
		mask: var(--b12) 0 0 / 6px 6px repeat;
	}
</style>
