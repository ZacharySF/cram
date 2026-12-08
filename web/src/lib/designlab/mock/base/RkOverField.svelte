<script lang="ts">
	import { lookById } from '../../looks.ts';
	import FieldFill from '../FieldFill.svelte';
	import RkShell from '../RkShell.svelte';

	/**
	 * q1 B: Rika Black's shell with CRAM's dithered field kept behind it at a quarter of today's strength. The shell's
	 * own ground goes clear (its top-centre glow stays) so the field shows in the ground and the gaps; panels stay opaque.
	 */
	const look = lookById('black');
</script>

<div class="over" style:background={look.void}>
	<div class="faint"><FieldFill /></div>
	<RkShell {look} />
</div>

<style>
	.over {
		position: relative;
		overflow: hidden;
	}
	.faint {
		position: absolute;
		inset: 0;
		opacity: 0.25;
	}
	.over > :global(.rk) {
		position: relative;
		z-index: 1;
		background: var(--rk-backdrop);
	}
</style>
