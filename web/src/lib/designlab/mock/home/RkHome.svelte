<script lang="ts">
	import type { Snippet } from 'svelte';
	import Search from '@lucide/svelte/icons/search';
	import Import from '@lucide/svelte/icons/import';
	import Plus from '@lucide/svelte/icons/plus';
	import { rkVars, type Look } from '../../looks.ts';

	/**
	 * Home in Rika's look: the 52px system bar (brand and the cram! wordmark, nothing centred, then search, Import and
	 * New course as the one primary pill) over the screen in `children`, which fills the rest.
	 */
	let { look, extra = {}, children }: { look: Look; extra?: Record<string, string>; children: Snippet } = $props();
</script>

<div class="rk home" style={rkVars(look, extra)}>
	<header class="rk-bar">
		<div class="rk-bar-start">
			<span class="rk-brand">c</span>
			<span class="rk-word">cram<span class="bang">!</span></span>
		</div>
		<span></span>
		<div class="rk-bar-end">
			<span class="rk-icon"><Search /></span>
			<span class="rk-btn"><Import />Import</span>
			<span class="rk-btn primary"><Plus />New course</span>
		</div>
	</header>
	<main class="screen">{@render children()}</main>
</div>

<style>
	.home {
		display: grid;
		grid-template-rows: auto minmax(0, 1fr);
		block-size: 100%;
		overflow: hidden;
	}
	.rk-bar {
		position: relative;
		z-index: 2;
		block-size: 52px;
	}
	.screen {
		position: relative;
		min-block-size: 0;
		min-inline-size: 0;
	}
</style>
