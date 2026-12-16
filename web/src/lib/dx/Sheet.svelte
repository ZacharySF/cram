<script lang="ts">
	import type { Snippet } from 'svelte';
	import X from '@lucide/svelte/icons/x';
	import { dissolve, levelTile } from './dither.ts';
	import { ink } from './theme.svelte.ts';

	/**
	 * A sheet over a dithered scrim: a centred pane on wide screens, full height on phones. Esc and the scrim close
	 * it; focus moves in on open and is held inside (Tab wraps); it returns where it was on close.
	 */
	let {
		title,
		about,
		onclose,
		width = 640,
		children,
		footer
	}: { title: string; about?: string; onclose: () => void; width?: number; children: Snippet; footer?: Snippet } = $props();

	let box = $state<HTMLElement>();
	const scrim = $derived(levelTile(20, 2, ink.scrim));
	const id = `sheet-${Math.random().toString(36).slice(2, 8)}`;

	$effect(() => {
		const back = document.activeElement as HTMLElement | null;
		// an [autofocus] control wins wherever it sits; else the first field or button
		const first = box?.querySelector<HTMLElement>('[autofocus]') ?? box?.querySelector<HTMLElement>('input, textarea, select, button:not(.close)');
		(first ?? box)?.focus();
		return () => back?.focus?.();
	});

	function key(e: KeyboardEvent) {
		if (e.key === 'Escape') {
			e.stopPropagation();
			onclose();
			return;
		}
		if (e.key !== 'Tab' || !box) return;
		const f = [...box.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter(
			(el) => !el.hasAttribute('disabled') && el.offsetParent !== null
		);
		if (!f.length) return;
		const first = f[0];
		const last = f[f.length - 1];
		if (e.shiftKey && document.activeElement === first) {
			e.preventDefault();
			last.focus();
		} else if (!e.shiftKey && document.activeElement === last) {
			e.preventDefault();
			first.focus();
		}
	}
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="scrim dx-scrim" style:--scrim-tile={`url(${scrim.url})`} style:--scrim-size={`${scrim.css}px`} onclick={onclose} transition:dissolve={{ duration: 160 }}></div>
<div
	bind:this={box}
	class="sheet dx-pane dx-raised"
	role="dialog"
	aria-modal="true"
	aria-labelledby={`${id}-t`}
	tabindex="-1"
	style:--w={`${width}px`}
	onkeydown={key}
	transition:dissolve={{ duration: 200 }}
>
	<header>
		<div>
			<h2 id={`${id}-t`} class="dx-title">{title}</h2>
			{#if about}<p class="dx-hint">{about}</p>{/if}
		</div>
		<button type="button" class="dx-icon close" aria-label="Close" title="Close (Esc)" onclick={onclose}><X /></button>
	</header>
	<div class="body">{@render children()}</div>
	<!-- a plain div, not <footer>: content blockers' cosmetic filters can hide footers, and these are the sheet's actions -->
	{#if footer}<div class="actions" role="group" aria-label="Actions">{@render footer()}</div>{/if}
</div>

<style>
	.scrim {
		position: fixed;
		inset: 0;
		z-index: 60;
	}
	/* A flex column capped at the window: the body scrolls and the header and footer always stay in view. (A grid
	   with `block-size: fit-content` let Firefox push the footer, with its buttons, off the bottom of the screen.) */
	.sheet {
		position: fixed;
		z-index: 61;
		inset-block-start: 6vh;
		inset-inline: 0;
		margin-inline: auto;
		max-block-size: 88vh;
		max-block-size: calc(100dvh - 12vh);
		inline-size: min(var(--w), calc(100% - 24px));
		display: flex;
		flex-direction: column;
		outline: none;
	}
	header,
	.actions {
		flex: none;
	}
	header {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 12px;
		padding: 18px 18px 14px 22px;
		border-block-end: 1px solid var(--dx-line);
	}
	header p {
		margin-block-start: 6px;
		max-inline-size: 60ch;
	}
	.body {
		flex: 1 1 auto;
		overflow: auto;
		padding: 18px 22px 22px;
		min-block-size: 0;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		align-items: center;
		gap: 10px;
		padding: 12px 18px;
		border-block-start: 1px solid var(--dx-line);
	}
	@media (max-width: 600px) {
		.sheet {
			inset: 0;
			inline-size: 100%;
			max-block-size: none;
			block-size: 100%;
			border: 0;
		}
		.body {
			padding: 16px;
		}
	}
</style>
