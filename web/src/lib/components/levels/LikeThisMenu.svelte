<script lang="ts">
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import Flag from '@lucide/svelte/icons/flag';
	import type { LikeWay } from '#lib/api/bindings.ts';

	/**
	 * The ⋯ on a question: a new one made one of four ways (docs/levels.md § New one like this), and with `onflag`
	 * "Flag: wrong or unclear" (or "Unflag" once `flagged`). `pick` starts a new one; those are off while one is being
	 * made (`busy`) or when there's no agent (`off`, its reason as the title), and gone for a flagged question. Without
	 * `pick` the menu only flags. Once an item is chosen or the menu is closed with Escape, the keyboard is the
	 * question's again (Enter checks or goes on), not the ⋯'s.
	 */
	let {
		pick,
		busy = false,
		off,
		flagged = false,
		onflag
	}: { pick?: (way: LikeWay) => void; busy?: boolean; off?: string; flagged?: boolean; onflag?: (flagged: boolean) => void } = $props();

	const WAYS: { way: LikeWay; label: string }[] = [
		{ way: 'same', label: 'New one like this' },
		{ way: 'harder', label: 'Harder one' },
		{ way: 'combo', label: 'Combine with another unit' },
		{ way: 'exam', label: 'Exam style' }
	];

	let open = $state(false);
	let root: HTMLElement | undefined = $state();
	const likes = $derived(!!pick && !flagged);
	const likeOff = $derived(busy || !!off);

	/** Closes the menu and gives the keyboard back to the question: nothing inside the ⋯ keeps the focus. */
	function close() {
		open = false;
		if (root?.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
	}

	function choose(way: LikeWay) {
		close();
		pick?.(way);
	}

	function flag() {
		close();
		onflag?.(!flagged);
	}

	function outside(e: PointerEvent) {
		if (open && root && !root.contains(e.target as Node)) open = false;
	}
</script>

<svelte:window onpointerdown={outside} onkeydown={(e) => open && e.key === 'Escape' && close()} />

<!-- keys pressed on the menu are the menu's, not the question's (Enter there would check the answer) -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<span
	class="more"
	bind:this={root}
	onkeydown={(e) => {
		e.stopPropagation();
		if (e.key === 'Escape') close();
	}}
>
	<button
		type="button"
		class="dots"
		class:flagged
		aria-label="More"
		aria-haspopup="menu"
		aria-expanded={open}
		disabled={likeOff && !onflag}
		title={off ?? (busy ? 'Making one…' : onflag ? 'More' : 'New one like this')}
		onclick={() => (open = !open)}
	>
		{#if flagged}<Flag size={14} aria-hidden="true" />{:else}<Ellipsis size={16} aria-hidden="true" />{/if}
	</button>
	{#if open}
		<span class="menu" role="menu">
			{#if likes}
				{#each WAYS as w (w.way)}
					<button type="button" role="menuitem" disabled={likeOff} title={off} onclick={() => choose(w.way)}>{w.label}</button>
				{/each}
			{/if}
			{#if onflag}
				<button type="button" role="menuitem" onclick={flag}>{flagged ? 'Unflag' : 'Flag: wrong or unclear'}</button>
			{/if}
		</span>
	{/if}
</span>

<style>
	.more {
		position: relative;
		display: inline-flex;
	}
	.dots {
		display: inline-grid;
		place-items: center;
		inline-size: 30px;
		block-size: 26px;
		padding: 0;
		border: 1px solid var(--dx-line-3);
		border-radius: var(--dx-r-sm, 4px);
		background: none;
		color: var(--dx-ink);
		cursor: pointer;
	}
	.dots:disabled {
		color: var(--dx-ink-3);
		cursor: default;
	}
	.dots.flagged {
		border-color: var(--dx-wrong);
		color: var(--dx-wrong-ink);
	}
	.menu {
		position: absolute;
		inset-block-start: calc(100% + 4px);
		inset-inline-end: 0;
		z-index: 5;
		display: grid;
		min-inline-size: 200px;
		padding: 4px;
		border: 1px solid var(--dx-line-3);
		border-radius: var(--dx-r-sm, 4px);
		background: var(--dx-pane-solid, var(--dx-pane));
	}
	.menu button {
		padding: 7px 10px;
		border: 0;
		border-radius: var(--dx-r-sm, 4px);
		background: none;
		color: var(--dx-ink);
		font: 13px var(--dx-sans);
		text-align: start;
		cursor: pointer;
	}
	.menu button:disabled {
		color: var(--dx-ink-3);
		cursor: default;
	}
	.menu button:not(:disabled):hover,
	.menu button:focus-visible {
		background: radial-gradient(color-mix(in oklch, var(--dx-accent) 45%, transparent) 0.7px, transparent 1.1px) 0 0 / 3px 3px;
	}
</style>
