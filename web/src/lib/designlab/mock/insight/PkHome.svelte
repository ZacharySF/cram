<script lang="ts">
	import type { Snippet } from 'svelte';
	import Plus from '@lucide/svelte/icons/plus';
	import Import from '@lucide/svelte/icons/import';
	import PkFrame from '../picked/PkFrame.svelte';
	import PkButton from '../picked/PkButton.svelte';
	import PkTop from '../people/accounts/PkTop.svelte';

	/**
	 * Home in the picked look: PkTop (with Courses/Friends when `friends`) carrying Import and New course, then
	 * `top` (more of the top row, after New course) and `children` below it in the 1200px column.
	 */
	let { friends = false, top, children }: { friends?: boolean; top?: Snippet; children: Snippet } = $props();
</script>

<PkFrame>
	<div class="page">
		<PkTop on={friends ? 'courses' : undefined} nav={friends}>
			<PkButton variant="quiet" icon={Import}>Import</PkButton>
			<PkButton icon={Plus}>New course</PkButton>
			{#if top}{@render top()}{/if}
		</PkTop>
		{@render children()}
	</div>
</PkFrame>

<style>
	.page {
		max-inline-size: 1200px;
		margin-inline: auto;
		padding: 18px 24px 48px;
		display: grid;
		align-content: start;
		gap: 28px;
	}
</style>
