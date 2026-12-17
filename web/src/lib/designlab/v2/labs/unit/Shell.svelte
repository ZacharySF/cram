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
	import { setView } from './view.ts';

	/**
	 * The app around the unit page at desktop size: the course sidebar (Map lit, as on a unit page) and the page pane,
	 * which scrolls (`scroll` false: the page scrolls inside itself). A link to `#id` in the page goes to that element
	 * inside this mock only, in whichever box scrolls it, and flashes it, so jumps work here as on the page without
	 * touching the lab's own address or another preview; `start` opens the pane scrolled to `#start`.
	 */
	let {
		children,
		pad = '22px 40px 40px',
		scroll = true,
		start
	}: { children: Snippet; pad?: string; scroll?: boolean; start?: string } = $props();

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

	let pane = $state<HTMLElement>();
	// a picture (inside the lab's inert card) until it turns out to be live
	const view = $state({ full: false });
	setView(view);
	$effect(() => {
		if (pane) view.full = !pane.closest('[inert]');
	});

	/** the nearest box between `el` and the pane that scrolls */
	function scroller(el: HTMLElement): HTMLElement | null {
		for (let p = el.parentElement; p && pane?.contains(p); p = p.parentElement) {
			const o = getComputedStyle(p).overflowY;
			if ((o === 'auto' || o === 'scroll') && p.scrollHeight > p.clientHeight) return p;
		}
		return null;
	}
	/** puts `el` at the top of its scroller; the canvas may be scaled, so the distance is read back at 1:1 */
	function go(el: HTMLElement, smooth = true) {
		const box = scroller(el);
		if (!box) return;
		const scale = box.getBoundingClientRect().height / box.offsetHeight || 1;
		const by = (el.getBoundingClientRect().top - box.getBoundingClientRect().top) / scale;
		box.scrollTo({ top: box.scrollTop + by - 12, behavior: smooth ? 'smooth' : 'instant' });
	}
	function jump(e: MouseEvent) {
		const a = (e.target as Element | null)?.closest('a[href^="#"]');
		if (!a || !pane) return;
		e.preventDefault();
		const id = a.getAttribute('href')!.slice(1);
		const el = id ? pane.querySelector<HTMLElement>(`[id="${CSS.escape(id)}"]`) : null;
		if (!el) return;
		go(el);
		el.animate([{ outline: '2px solid var(--dx-accent)', outlineOffset: '6px' }, { outline: '2px solid transparent', outlineOffset: '6px' }], { duration: 1600, easing: 'ease-out' });
	}
	$effect(() => {
		if (!start || !pane) return;
		const id = requestAnimationFrame(() => {
			const el = pane?.querySelector<HTMLElement>(`[id="${CSS.escape(start)}"]`);
			if (el) go(el, false);
		});
		return () => cancelAnimationFrame(id);
	});
</script>

<div class="app">
	<nav class="nav" aria-label="Course">
		<span class="brand dx-pixel">CRAM</span>
		<span class="course"><span class="dx-label">MATH 151</span>Calculus 1</span>
		{#each ['Study', 'Course'] as group (group)}
			<span class="dx-label group">{group}</span>
			{#each NAV.filter((n) => n[2] === group) as [label, Icon] (label)}
				<span class="item dx-dith" class:on={label === 'Map'}><Icon />{label}</span>
			{/each}
		{/each}
	</nav>
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions (only catches clicks on the links inside, which take Enter themselves) -->
	<main class="page screen" class:fixed={!scroll} style:padding={pad} bind:this={pane} onclick={jump}>{@render children()}</main>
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
	.page {
		position: relative;
		overflow: auto;
		overflow-x: hidden;
		min-block-size: 0;
		border: 1px solid var(--dx-line);
		background: var(--dx-pane-solid);
		container-type: inline-size;
	}
	.page.fixed {
		overflow: hidden;
	}
</style>
