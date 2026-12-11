<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { dissolve, levelTile } from '#lib/dx/dither.ts';
	import { ink } from '#lib/dx/theme.svelte.ts';

	/**
	 * A message's pictures at full size over a dithered scrim, one at a time. Esc, the close button or the scrim close
	 * it (Esc stops here, so the dock or the Cat stage behind stays open); ← and → step between the message's pictures.
	 * Focus moves to the close button and returns where it was.
	 */
	let { urls, start = 0, onclose }: { urls: string[]; start?: number; onclose: () => void } = $props();

	// svelte-ignore state_referenced_locally
	let at = $state(start);
	let closer = $state<HTMLButtonElement>();
	const scrim = $derived(levelTile(20, 2, ink.scrim));
	const many = $derived(urls.length > 1);

	$effect(() => {
		const back = document.activeElement as HTMLElement | null;
		closer?.focus();
		return () => back?.focus?.();
	});

	function key(e: KeyboardEvent) {
		if (e.key === 'Escape') {
			e.preventDefault();
			e.stopPropagation();
			onclose();
		} else if (many && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
			e.preventDefault();
			e.stopPropagation();
			at = (at + (e.key === 'ArrowRight' ? 1 : urls.length - 1)) % urls.length;
		} else if (e.key === 'Tab') {
			// the viewer's buttons are all there is to reach
			const f = [...(e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('button')];
			const i = f.indexOf(document.activeElement as HTMLElement);
			e.preventDefault();
			f[(i + (e.shiftKey ? f.length - 1 : 1)) % f.length]?.focus();
		}
	}
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<div
	class="viewer dx-scrim"
	style:--scrim-tile={`url(${scrim.url})`}
	style:--scrim-size={`${scrim.css}px`}
	role="dialog"
	aria-modal="true"
	aria-label={many ? `Picture ${at + 1} of ${urls.length}` : 'Picture'}
	tabindex="-1"
	onkeydown={key}
	onclick={(e) => e.target === e.currentTarget && onclose()}
	transition:dissolve={{ duration: 160 }}
>
	<div class="bar">
		{#if many}<span class="dx-label count">{at + 1} / {urls.length}</span>{/if}
		<button type="button" class="dx-icon" bind:this={closer} aria-label="Close" title="Close (Esc)" onclick={onclose}><X /></button>
	</div>
	<img src={urls[at]} alt={many ? `Picture ${at + 1} of ${urls.length}` : 'The picture, full size'} />
	{#if many}
		<button type="button" class="dx-icon step prev" aria-label="Previous picture" title="Previous (←)" onclick={() => (at = (at + urls.length - 1) % urls.length)}><ChevronLeft /></button>
		<button type="button" class="dx-icon step next" aria-label="Next picture" title="Next (→)" onclick={() => (at = (at + 1) % urls.length)}><ChevronRight /></button>
	{/if}
</div>

<style>
	.viewer {
		position: fixed;
		inset: 0;
		/* over the Cat stage (80) and the sheets (61) */
		z-index: 90;
		display: grid;
		place-items: center;
		padding: 52px 16px 16px;
		outline: none;
	}
	.bar {
		position: absolute;
		inset: 8px 8px auto auto;
		display: flex;
		align-items: center;
		gap: 10px;
	}
	.count {
		color: var(--dx-ink-2);
	}
	.bar .dx-icon,
	.step {
		background: var(--dx-pane-solid);
		border-color: var(--dx-line-2);
		color: var(--dx-ink);
	}
	img {
		max-inline-size: 100%;
		max-block-size: calc(100dvh - 68px);
		object-fit: contain;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: var(--dx-sunk);
	}
	.step {
		position: absolute;
		inset-block-start: 50%;
		translate: 0 -50%;
	}
	.prev {
		inset-inline-start: 8px;
	}
	.next {
		inset-inline-end: 8px;
	}
</style>
