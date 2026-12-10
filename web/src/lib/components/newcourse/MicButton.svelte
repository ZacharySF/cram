<script lang="ts">
	import Mic from '@lucide/svelte/icons/mic';
	import Square from '@lucide/svelte/icons/square';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';

	/**
	 * The big mic: a square ink key with softened corners and CRAM's accent dither rising inside. Listening lifts the
	 * dither and rings it with a glow of dither dots in the accent sweep. A tap starts and stops; held down on a touch
	 * screen it talks while held (let go to stop).
	 */
	let { size = 104, listening, ontoggle }: { size?: number; listening: boolean; ontoggle: (on: boolean) => void } = $props();

	let held = $state(false);
	let touched = false;
	let downAt = 0;
	let startedByDown = false;

	function down(e: PointerEvent) {
		touched = e.pointerType === 'touch';
		if (!touched) return;
		held = true;
		downAt = Date.now();
		startedByDown = !listening;
		if (startedByDown) ontoggle(true);
	}

	function up() {
		if (!held) return;
		held = false;
		// held a while: talk while held; a quick tap that started it leaves it listening until the next tap
		if (!startedByDown || Date.now() - downAt > 450) ontoggle(false);
	}

	function click() {
		// a touch was handled on pointer down and up; a mouse click or Enter/Space toggles
		if (touched) touched = false;
		else ontoggle(!listening);
	}
</script>

<button
	type="button"
	class="mic"
	class:live={listening}
	class:held
	style:--s={`${size}px`}
	aria-pressed={listening}
	aria-label={listening ? 'Stop listening' : 'Tap to talk'}
	onpointerdown={down}
	onpointerup={up}
	onpointercancel={up}
	onclick={click}
	oncontextmenu={(e) => e.preventDefault()}
>
	{#if listening}<span class="halo" aria-hidden="true"><DitherFill ramp="center" from={-0.1} to={held ? 1.1 : 0.85} cell={3} colors={ink.sweep} /></span>{/if}
	<span class="disc">
		<DitherFill ramp="up" from={-0.9} to={0.4} lift={held ? 1 : listening ? 0.55 : 0} cell={3} colors={[ink.accent]} />
		<span class="ic">{#if listening}<Square />{:else}<Mic />{/if}</span>
	</span>
</button>

<style>
	.mic {
		position: relative;
		display: inline-grid;
		place-items: center;
		inline-size: var(--s);
		block-size: var(--s);
		flex: none;
		padding: 0;
		border: 0;
		border-radius: calc(var(--dx-r) * 2);
		background: none;
		cursor: pointer;
		touch-action: none;
		-webkit-user-select: none;
		user-select: none;
		-webkit-touch-callout: none;
	}
	.mic:focus-visible {
		outline: 2px solid var(--dx-accent-ink);
		outline-offset: 6px;
	}
	.halo {
		position: absolute;
		inset: calc(var(--s) * -0.55);
		border-radius: 0;
		overflow: hidden;
		pointer-events: none;
		mask: radial-gradient(circle closest-side, transparent 52%, #000 64%, transparent 100%);
	}
	.disc {
		position: relative;
		isolation: isolate;
		overflow: hidden;
		display: grid;
		place-items: center;
		inline-size: 100%;
		block-size: 100%;
		border: 1px solid var(--dx-ink);
		border-radius: calc(var(--dx-r) * 2);
		background: var(--dx-ink);
		color: var(--dx-ground);
		box-shadow: 0 16px 40px -14px oklch(0 0 0 / 0.7);
		transition: transform 160ms var(--dx-ease);
	}
	.live .disc {
		border-color: var(--dx-accent-ink);
	}
	.held .disc {
		transform: scale(0.96);
	}
	.ic {
		position: relative;
		z-index: 1;
		display: grid;
	}
	.ic :global(svg) {
		inline-size: calc(var(--s) * 0.34);
		block-size: calc(var(--s) * 0.34);
		stroke-width: 1.75;
	}
	.live .ic :global(svg) {
		inline-size: calc(var(--s) * 0.24);
		block-size: calc(var(--s) * 0.24);
		fill: currentColor;
	}
</style>
