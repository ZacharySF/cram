<script lang="ts">
	import type { Snippet } from 'svelte';
	import { untrack } from 'svelte';
	import { reducedMotion } from '#lib/dx/dither.ts';
	import { FLIP_MS, SWAP_MS, heightTiming, settle, sideFor } from './flip.ts';

	/**
	 * A flashcard that turns over: `front` up until `revealed`, then it rotates about its upright axis to `back` (with
	 * motion reduced, here or in the system, the sides just swap). The two sides lie in one place; the card is as tall
	 * as the side up, at least the space it is given, and a turn moves the height while the side in view still fits
	 * (flip.ts). The side down is inert and hidden. `card` names the card: another one arrives front-up, unturned.
	 * `prompt` is the terminal look: both sides in mono type on a face a shade darker, nearer the sky.
	 */
	let { card, revealed, front, back, prompt = false }: { card: string; revealed: boolean; front: Snippet; back: Snippet; prompt?: boolean } = $props();

	let side = $state(untrack(() => sideFor(null, card, revealed, false)));
	$effect.pre(() => {
		const next = sideFor(
			untrack(() => side),
			card,
			revealed,
			reducedMotion()
		);
		if (next !== untrack(() => side)) side = next;
	});
	$effect(() => {
		const now = side;
		if (!now.turn) return;
		const t = setTimeout(() => (side = settle(now)), now.turn === 'turn' ? FLIP_MS : SWAP_MS);
		return () => clearTimeout(t);
	});

	let frontH = $state(0);
	let backH = $state(0);
	// the pane's 1px border, top and bottom
	const height = $derived((side.face === 'back' ? backH : frontH) + 2);
	const timing = $derived(side.turn === 'turn' ? heightTiming(frontH, backH) : null);
</script>

<div
	class="flip"
	class:turning={side.turn === 'turn'}
	class:swapping={side.turn === 'swap'}
	style:min-block-size={`${height}px`}
	style:--flip={`${FLIP_MS}ms`}
	style:--swap={`${SWAP_MS}ms`}
	style:--h-delay={timing && `${timing.delay}ms`}
	style:--h-ms={timing && `${timing.duration}ms`}
>
	<div class="face dx-pane front" class:prompt class:down={side.face === 'back'} inert={side.face === 'back'} aria-hidden={side.face === 'back'}>
		<div class="side" bind:offsetHeight={frontH}>{@render front()}</div>
	</div>
	<div class="face dx-pane back" class:prompt class:down={side.face === 'front'} inert={side.face === 'front'} aria-hidden={side.face === 'front'}>
		<div class="side" bind:offsetHeight={backH}>{@render back()}</div>
	</div>
</div>

<style>
	.flip {
		position: relative;
		perspective: 3200px;
	}
	.turning {
		transition: min-block-size var(--h-ms) var(--dx-ease) var(--h-delay);
	}
	.face {
		position: absolute;
		inset: 0;
		display: grid;
		align-content: safe center;
		background: var(--dx-pane-solid);
		backface-visibility: hidden;
	}
	.face.prompt {
		--dx-sans: var(--dx-mono);
		font-family: var(--dx-mono);
		background: color-mix(in oklch, var(--dx-ground) 70%, var(--dx-pane-solid));
	}
	.side {
		display: grid;
		gap: 30px;
		padding: clamp(20px, 4vw, 44px) clamp(16px, 4vw, 56px);
	}
	/* the side down faces away, out of sight and out of find-in-page */
	.front.down {
		transform: rotateY(-180deg);
	}
	.back.down {
		transform: rotateY(180deg);
	}
	.down {
		visibility: hidden;
		opacity: 0;
	}
	.turning .face {
		visibility: visible;
		opacity: 1;
		transition: transform var(--flip) cubic-bezier(0.45, 0, 0.2, 1);
	}
	/* reduced motion: no turn, the sides cross-fade in place */
	.swapping .face {
		transform: none;
		visibility: visible;
		transition: opacity var(--swap) linear;
	}
	@media (max-width: 760px) {
		.side {
			gap: 22px;
		}
	}
</style>
