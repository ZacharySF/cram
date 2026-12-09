<script lang="ts">
	import type { Snippet } from 'svelte';
	import { cssVars } from '#lib/dx/theme.svelte.ts';
	import FieldFill from '../FieldFill.svelte';
	import PkFrame from '../picked/PkFrame.svelte';

	/**
	 * The 1440×900 stage for 1–3 phones side by side on the dithered field. `today` draws it as CRAM's `.dx` root
	 * (Hanken Grotesk, coarse-pointer 44px taps) instead of the picked PkFrame.
	 */
	let { today = false, children }: { today?: boolean; children: Snippet } = $props();
</script>

{#if today}
	<div class="dx today" style={cssVars()}>
		<FieldFill />
		<div class="row">{@render children()}</div>
	</div>
{:else}
	<PkFrame>
		<div class="row">{@render children()}</div>
	</PkFrame>
{/if}

<style>
	.today {
		position: relative;
		overflow: hidden;
		background: var(--dx-ground);
		color: var(--dx-ink);
		font-family: var(--dx-sans);
		--dx-tap: 44px;
	}
	.row {
		position: relative;
		z-index: 1;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 80px;
		block-size: 100%;
	}
</style>
