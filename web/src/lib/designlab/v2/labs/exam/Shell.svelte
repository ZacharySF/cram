<script lang="ts">
	import type { Component, Snippet } from 'svelte';
	import FileStack from '@lucide/svelte/icons/file-stack';
	import GraduationCap from '@lucide/svelte/icons/graduation-cap';
	import Layers from '@lucide/svelte/icons/layers';
	import ListChecks from '@lucide/svelte/icons/list-checks';
	import MapIcon from '@lucide/svelte/icons/map';
	import MessagesSquare from '@lucide/svelte/icons/messages-square';
	import Settings from '@lucide/svelte/icons/settings';
	import Timer from '@lucide/svelte/icons/timer';

	/**
	 * The app around a page at desktop size: the course sidebar (with `here` lit, `side` under its list) and the page
	 * pane, which scrolls when its content runs past the screen. The page's own padding is `pad`; the sidebar `navW` wide.
	 */
	let {
		children,
		side,
		here = 'Exam prep',
		pad = '20px 22px 40px',
		navW = 220
	}: { children: Snippet; side?: Snippet; here?: string; pad?: string; navW?: number } = $props();

	const NAV: [string, Component, 'Study' | 'Course'][] = [
		['Map', MapIcon, 'Study'],
		['Tutor', MessagesSquare, 'Study'],
		['Cram', Timer, 'Study'],
		['Review', Layers, 'Study'],
		['Quizzes', ListChecks, 'Study'],
		['Exam prep', GraduationCap, 'Course'],
		['Sources', FileStack, 'Course'],
		['Settings', Settings, 'Course']
	];
</script>

<div class="app" style:grid-template-columns={`${navW}px minmax(0, 1fr)`}>
	<nav class="nav" aria-label="Course">
		<span class="brand dx-pixel">CRAM</span>
		<span class="course"><span class="dx-label">MATH 151</span>Calculus 1</span>
		{#each ['Study', 'Course'] as group (group)}
			<span class="dx-label group">{group}</span>
			{#each NAV.filter((n) => n[2] === group) as [label, Icon] (label)}
				<span class="item dx-dith" class:on={label === here}><Icon />{label}</span>
			{/each}
		{/each}
		{#if side}<div class="side">{@render side()}</div>{/if}
	</nav>
	<main class="page" style:padding={pad}>{@render children()}</main>
</div>

<style>
	.app {
		display: grid;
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
		margin: 14px 0 6px;
		padding: 8px;
		border: 1px solid var(--dx-line-2);
		font-size: 13px;
	}
	.group {
		margin: 12px 8px 4px;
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
	.side {
		margin-block-start: auto;
	}
	.page {
		position: relative;
		overflow: auto;
		min-block-size: 0;
		border: 1px solid var(--dx-line);
		background: var(--dx-pane-solid);
	}
</style>
