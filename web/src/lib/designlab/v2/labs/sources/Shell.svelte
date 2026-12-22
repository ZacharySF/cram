<script lang="ts">
	import type { Component, Snippet } from 'svelte';
	import FileStack from '@lucide/svelte/icons/file-stack';
	import GraduationCap from '@lucide/svelte/icons/graduation-cap';
	import Layers from '@lucide/svelte/icons/layers';
	import ListChecks from '@lucide/svelte/icons/list-checks';
	import MapIcon from '@lucide/svelte/icons/map';
	import MessagesSquare from '@lucide/svelte/icons/messages-square';
	import Play from '@lucide/svelte/icons/play';
	import Settings from '@lucide/svelte/icons/settings';
	import { COURSE } from './data.ts';

	/**
	 * The app around the Sources page at desktop size, as in his screenshots: the course sidebar (Continue Review on
	 * top, Sources lit) and the page pane, which scrolls when its content runs past the screen. `over` is drawn over
	 * the pane without scrolling with it (a sheet, a bar stuck to the foot).
	 */
	let { children, over, term = false }: { children: Snippet; over?: Snippet; term?: boolean } = $props();

	const NAV: [string, Component, 'Study' | 'Course'][] = [
		['Map', MapIcon, 'Study'],
		['Tutor', MessagesSquare, 'Study'],
		['Review', Layers, 'Study'],
		['Quizzes', ListChecks, 'Study'],
		['Exam prep', GraduationCap, 'Course'],
		['Sources', FileStack, 'Course'],
		['Settings', Settings, 'Course']
	];
</script>

<div class="app">
	<nav class="nav" aria-label="Course">
		<span class="brand dx-pixel">CRAM</span>
		<span class="course"><span class="dx-label">{COURSE.code}</span>{COURSE.name}</span>
		<span class="go"><Play />Continue Review</span>
		{#each ['Study', 'Course'] as group (group)}
			<span class="dx-label group">{group}</span>
			{#each NAV.filter((n) => n[2] === group) as [label, Icon] (label)}
				<span class="item dx-dith" class:on={label === 'Sources'}><Icon />{label}</span>
			{/each}
		{/each}
	</nav>
	<div class="pane" class:term>
		<main class="page">{@render children()}</main>
		{#if over}{@render over()}{/if}
	</div>
</div>

<style>
	.app {
		display: grid;
		grid-template-columns: 220px minmax(0, 1fr);
		gap: 8px;
		box-sizing: border-box;
		block-size: 100%;
		padding: 8px;
		background: var(--dx-ground);
		color: var(--dx-ink);
		font-family: var(--dx-sans);
		font-size: 14px;
		line-height: 1.4;
	}
	.app :global(*) {
		box-sizing: border-box;
	}
	.nav {
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: 14px 10px;
		border: 1px solid var(--dx-line);
		background: var(--dx-pane);
		min-block-size: 0;
	}
	.brand {
		font-size: 20px;
		padding-inline: 8px;
	}
	.course {
		display: grid;
		margin: 14px 0 8px;
		padding: 8px;
		border: 1px solid var(--dx-line-2);
		font-size: 13px;
	}
	.go {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 8px;
		border: 1px solid var(--dx-line-2);
		font-size: 13px;
	}
	.go :global(svg) {
		inline-size: 13px;
		block-size: 13px;
		fill: currentColor;
	}
	.group {
		margin: 14px 8px 4px;
	}
	.item {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 7px 8px;
		color: var(--dx-ink-2);
	}
	.item.on {
		color: var(--dx-ink);
	}
	.item :global(svg) {
		inline-size: 16px;
		block-size: 16px;
	}
	.pane {
		position: relative;
		overflow: hidden;
		min-block-size: 0;
		border: 1px solid var(--dx-line);
		background: var(--dx-pane-solid);
	}
	.page {
		block-size: 100%;
		overflow: auto;
		padding: 26px 32px 40px;
	}
	/* the terminal look: everything mono, on a darker ground */
	.pane.term {
		background: var(--dx-ground);
		font-family: var(--dx-mono);
		font-size: 13px;
	}
</style>
