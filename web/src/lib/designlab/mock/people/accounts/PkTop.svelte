<script lang="ts">
	import type { Snippet } from 'svelte';
	import Command from '@lucide/svelte/icons/command';
	import { ME } from '../people.ts';
	import Face from './Face.svelte';

	/**
	 * The app's top row once there are accounts, in the picked look: the cram! wordmark, `nav` pills to Courses and
	 * Friends (`on` marks the current page), the palette icon, `children` (e.g. Import, New course) and your face.
	 */
	let { on, nav = true, children }: { on?: 'courses' | 'friends' | 'profile'; nav?: boolean; children?: Snippet } = $props();
</script>

<header class="top">
	<span class="pk-word mark">cram<span class="bang">!</span></span>
	{#if nav}
		<nav class="links">
			<span class="link" class:on={on === 'courses'}>Courses</span>
			<span class="link" class:on={on === 'friends'}>Friends</span>
		</nav>
	{/if}
	<span class="grow"></span>
	<span class="dx-icon"><Command /></span>
	{#if children}{@render children()}{/if}
	<span class="me" class:on={on === 'profile'}><Face p={ME} size={32} ring={on === 'profile'} /></span>
</header>

<style>
	.top {
		display: flex;
		align-items: center;
		gap: 10px;
		min-block-size: 44px;
	}
	.mark {
		font-size: 28px;
		margin-inline-end: 18px;
	}
	.links {
		display: flex;
		gap: 4px;
	}
	.link {
		display: inline-flex;
		align-items: center;
		block-size: 32px;
		padding: 0 14px;
		border-radius: 999px;
		color: var(--dx-ink-2);
		font: 500 14px / 1 var(--pk-ui);
	}
	.link.on {
		background: var(--dx-line);
		color: var(--dx-ink);
	}
	.grow {
		flex: 1;
	}
	.me {
		display: inline-flex;
		margin-inline-start: 6px;
	}
</style>
