<script lang="ts">
	import Sun from '@lucide/svelte/icons/sun';
	import MapIcon from '@lucide/svelte/icons/map';
	import MessagesSquare from '@lucide/svelte/icons/messages-square';
	import Face from '../people/accounts/Face.svelte';
	import { ME } from '../people/people.ts';

	/** q40 B's bottom tab bar: Today · Map · Tutor · Me, icon over a word, the current one lit, over the safe area. */
	let { on = 'today' }: { on?: 'today' | 'map' | 'tutor' | 'me' } = $props();

	const TABS = [
		{ id: 'today', label: 'Today', icon: Sun },
		{ id: 'map', label: 'Map', icon: MapIcon },
		{ id: 'tutor', label: 'Tutor', icon: MessagesSquare },
		{ id: 'me', label: 'Me', icon: null }
	] as const;
</script>

<nav class="tabs" aria-label="Course">
	{#each TABS as t (t.id)}
		<span class="tab" class:on={t.id === on}>
			<span class="ic">
				{#if t.icon}{@const Icon = t.icon}<Icon />{:else}<Face p={ME} size={24} />{/if}
			</span>
			{t.label}
		</span>
	{/each}
</nav>

<style>
	.tabs {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		padding: 6px 8px 30px;
		border-block-start: 1px solid var(--dx-line);
		background: var(--dx-pane-solid);
	}
	.tab {
		display: grid;
		justify-items: center;
		gap: 4px;
		padding-block: 4px;
		color: var(--dx-ink-3);
		font: 500 11.5px / 1.2 var(--pk-ui);
	}
	.ic {
		display: inline-grid;
		place-items: center;
		inline-size: 56px;
		block-size: 30px;
		border-radius: 999px;
	}
	.ic :global(svg) {
		inline-size: 20px;
		block-size: 20px;
	}
	.on {
		color: var(--dx-ink);
		font-weight: 600;
	}
	.on .ic {
		background: color-mix(in oklch, var(--dx-accent) 18%, transparent);
	}
</style>
