<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { LabOption, LabQuestion } from './types.ts';

	/**
	 * Where an option's live mock is drawn: a box `height` tall (any CSS length) across the full width. With the
	 * question's `canvas` the mock is laid out at that size and scaled to fit, centred; without it the mock fills the
	 * box at the box's own size. `live` off makes it a picture: no pointer, no focus. `overlay` (the pins) is laid
	 * exactly over the mock as drawn, the scaled canvas or the whole box, so what sits on it lands on the same spot of
	 * the mock at every size.
	 */
	let {
		option,
		canvas,
		height,
		live = false,
		overlay
	}: { option: LabOption; canvas?: LabQuestion['canvas']; height: string; live?: boolean; overlay?: Snippet } = $props();

	let w = $state(0);
	let h = $state(0);
	const scale = $derived(canvas && w && h ? Math.min(w / canvas.width, h / canvas.height) : 1);
	const Preview = $derived(option.preview);
</script>

<div class="frame" style:block-size={height} bind:clientWidth={w} bind:clientHeight={h}>
	<div class="mock" class:live inert={!live}>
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
	{#if overlay}
		<div
			class="stage"
			class:fit={!!canvas}
			style:inline-size={canvas ? `${canvas.width * scale}px` : undefined}
			style:block-size={canvas ? `${canvas.height * scale}px` : undefined}
		>
			{@render overlay()}
		</div>
	{/if}
</div>

<style>
	/* Above a card's pick button (z-index 1) so its pins can be clicked, yet transparent to clicks everywhere else:
	   a click on a pictured mock still reaches the pick button under it. */
	.frame {
		position: relative;
		z-index: 2;
		inline-size: 100%;
		background: var(--dx-sunk);
		border: 1px solid var(--dx-line);
		container-type: size;
		pointer-events: none;
	}
	.mock {
		position: absolute;
		inset: 0;
		overflow: hidden;
	}
	.mock.live {
		pointer-events: auto;
	}
	.mock:not(.live) {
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
	.stage {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}
	.stage.fit {
		inset: auto;
		inset-block-start: 50%;
		inset-inline-start: 50%;
		translate: -50% -50%;
	}
</style>
