<script lang="ts">
	import type { Component } from 'svelte';
	import MapIcon from '@lucide/svelte/icons/map';
	import Timer from '@lucide/svelte/icons/timer';
	import Layers from '@lucide/svelte/icons/layers';
	import ListChecks from '@lucide/svelte/icons/list-checks';
	import FileStack from '@lucide/svelte/icons/file-stack';
	import Settings from '@lucide/svelte/icons/settings';
	import Root from './Root.svelte';
	import Range from './Range.svelte';
	import { COURSE } from './data.ts';

	/** Question 6: the course sidebar (Study above, Course below) with the merged page under one name, selected. */
	let { name, icon }: { name: string; icon: Component<{ size?: number }> } = $props();
	const study = [
		{ label: 'Map', icon: MapIcon },
		{ label: 'Cram', icon: Timer },
		{ label: 'Review', icon: Layers },
		{ label: 'Quizzes', icon: ListChecks }
	];
	const course = $derived([
		{ label: name, icon, on: true },
		{ label: 'Sources', icon: FileStack, on: false },
		{ label: 'Settings', icon: Settings, on: false }
	]);
</script>

<Root pad={0}>
	<div class="shell">
		<nav>
			<span class="mono cc">{COURSE.code}</span>
			<span class="lbl">Study</span>
			{#each study as n (n.label)}<span class="place"><n.icon size={16} />{n.label}</span>{/each}
			<span class="lbl">Course</span>
			{#each course as n (n.label)}<span class="place" class:on={n.on}><n.icon size={16} />{n.label}</span>{/each}
		</nav>
		<main>
			<p class="px t">{name}</p>
			<Range compact />
		</main>
	</div>
</Root>

<style>
	.shell {
		display: grid;
		grid-template-columns: 200px 1fr;
		block-size: 100%;
	}
	nav {
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: 20px 12px;
		border-inline-end: 1px solid var(--dx-line-2);
		background: var(--dx-pane);
	}
	.cc {
		margin-block-end: 14px;
		padding-inline: 8px;
		font-size: 13px;
	}
	.lbl {
		margin-block: 12px 4px;
		padding-inline: 8px;
	}
	.place {
		position: relative;
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 7px 8px;
		border-radius: var(--dx-r);
		color: var(--dx-ink-2);
		isolation: isolate;
	}
	.place.on {
		color: var(--dx-ink);
		font-weight: 600;
	}
	.place.on::before {
		content: '';
		position: absolute;
		inset: 0;
		z-index: -1;
		background: var(--dx-accent);
		mask: var(--b2) 0 0 / 4px 4px repeat;
		border-radius: var(--dx-r);
	}
	main {
		display: flex;
		flex-direction: column;
		gap: 28px;
		padding: 28px;
	}
	.t {
		font-size: 30px;
	}
</style>
