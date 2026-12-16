<script lang="ts">
	import type { LabOption, LabQuestion } from './types.ts';

	/**
	 * Where an option's live mock is drawn: a box `height` tall (any CSS length) across the full width. With the
	 * question's `canvas` the mock is laid out at that size and scaled to fit, centred; without it the mock fills the
	 * box at the box's own size. `live` off makes it a picture: no pointer, no focus.
	 */
	let { option, canvas, height, live = false }: { option: LabOption; canvas?: LabQuestion['canvas']; height: string; live?: boolean } = $props();

	let w = $state(0);
	let h = $state(0);
	const scale = $derived(canvas && w && h ? Math.min(w / canvas.width, h / canvas.height) : 1);
	const Preview = $derived(option.preview);
</script>

<div class="frame" class:live style:block-size={height} bind:clientWidth={w} bind:clientHeight={h} inert={!live}>
	{#if Preview}
		{#if canvas}
			<div
				class="canvas"
				style:inline-size={`${canvas.width}px`}
				style:block-size={`${canvas.height}px`}
				style:transform={`translate(-50%, -50%) scale(${scale})`}
			>
				<Preview {...option.props} />
			</div>
		{:else}
			<div class="fill"><Preview {...option.props} /></div>
		{/if}
	{/if}
</div>

<style>
	.frame {
		position: relative;
		inline-size: 100%;
		overflow: hidden;
		background: var(--dx-sunk);
		border: 1px solid var(--dx-line);
		container-type: size;
	}
	.frame:not(.live) {
		pointer-events: none;
		user-select: none;
	}
	.canvas {
		position: absolute;
		inset-block-start: 50%;
		inset-inline-start: 50%;
		transform-origin: center;
	}
	.fill {
		position: absolute;
		inset: 0;
		overflow: auto;
	}
</style>
