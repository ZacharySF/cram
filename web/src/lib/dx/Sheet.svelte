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
		const first = box?.querySelector<HTMLElement>('[autofocus], input, textarea, select, button:not(.close)');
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
	{#if footer}<footer>{@render footer()}</footer>{/if}
</div>

<style>
	.scrim {
		position: fixed;
		inset: 0;
		z-index: 60;
	}
	.sheet {
		position: fixed;
		z-index: 61;
		inset-block: 6vh;
		inset-inline: 0;
		margin-inline: auto;
		block-size: fit-content;
		max-block-size: 88vh;
		inline-size: min(var(--w), calc(100% - 24px));
		display: grid;
		grid-template-rows: auto minmax(0, 1fr) auto;
		outline: none;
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
		overflow: auto;
		padding: 18px 22px 22px;
		min-block-size: 0;
	}
	footer {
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
