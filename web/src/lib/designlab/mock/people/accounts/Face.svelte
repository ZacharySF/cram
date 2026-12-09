<script lang="ts">
	import type { Person } from '../people.ts';

	/** A person's face: pk-avatar (initials on their --tone) at any size; `ring` draws the hover ring of a tappable face. */
	let { p, size = 32, ring = false }: { p: Person; size?: number; ring?: boolean } = $props();
</script>

<span class="pk-avatar face" class:ring style:--tone={p.tone} style:inline-size={`${size}px`} style:block-size={`${size}px`} style:font-size={`${Math.round(size * 0.38)}px`}>{p.initials}</span>

<style>
	/* pk-avatar mixes in oklch, which swings warm tones through purple on the blue ground; srgb keeps the hue */
	.face {
		background: color-mix(in srgb, var(--tone) 34%, var(--dx-pane-solid));
		letter-spacing: 0.01em;
	}
	.ring {
		box-shadow:
			0 0 0 2px var(--dx-ground),
			0 0 0 4px var(--tone);
	}
</style>
