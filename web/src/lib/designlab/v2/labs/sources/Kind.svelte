<script lang="ts">
	import FileText from '@lucide/svelte/icons/file-text';
	import ImageIcon from '@lucide/svelte/icons/image';
	import Images from '@lucide/svelte/icons/images';
	import Thumb from './Thumb.svelte';
	import type { Src } from './data.ts';
	import type { Look } from './spec.ts';

	/**
	 * What stands in front of a source's name, in each look: a thin line icon, a file badge (PDF red, JPG green), a
	 * tiny picture of it, or nothing (quiet). A run of photos shows as a stack: two icons, two badges, three pictures
	 * fanned.
	 */
	let { src, look, n = 1 }: { src: Src; look: Look; n?: number } = $props();
	const pdf = $derived(src.ext === 'pdf');
</script>

{#if look === 'icons'}
	<span class="icon">
		{#if n > 1}<Images />{:else if pdf}<FileText />{:else}<ImageIcon />{/if}
	</span>
{:else if look === 'badges'}
	<span class="badge" class:pdf class:stack={n > 1}>{pdf ? 'PDF' : 'JPG'}</span>
{:else if look === 'thumbs'}
	<span class="thumbs" class:stack={n > 1}>
		{#if n > 1}
			<Thumb src={{ ...src, name: '1000027403.jpeg' }} w={34} />
			<Thumb src={{ ...src, name: '1000027402.jpeg' }} w={34} />
		{/if}
		<Thumb {src} w={34} />
	</span>
{/if}

<style>
	.icon {
		display: grid;
		place-items: center;
		inline-size: 20px;
		color: var(--dx-ink-3);
	}
	.icon :global(svg) {
		inline-size: 18px;
		block-size: 18px;
	}
	/* a file's badge: a folded corner, its extension in mono */
	.badge {
		--hue: 150;
		position: relative;
		display: grid;
		place-items: end center;
		inline-size: 30px;
		block-size: 36px;
		padding-block-end: 5px;
		border-radius: 3px 9px 3px 3px;
		background: oklch(0.36 0.09 var(--hue));
		color: oklch(0.94 0.04 var(--hue));
		font: 600 9px/1 var(--dx-mono);
		letter-spacing: 0.04em;
	}
	.badge::before {
		content: '';
		position: absolute;
		inset-block-start: 0;
		inset-inline-end: 0;
		inline-size: 9px;
		block-size: 9px;
		border-radius: 0 0 0 3px;
		background: oklch(0.55 0.1 var(--hue));
	}
	.badge.pdf {
		--hue: 25;
	}
	/* more than one: a second badge peeking out behind */
	.badge.stack {
		box-shadow: 4px -4px 0 -1px oklch(0.27 0.07 var(--hue));
	}
	.thumbs {
		position: relative;
		display: grid;
	}
	.thumbs > :global(*) {
		grid-area: 1 / 1;
	}
	.thumbs.stack > :global(:nth-child(1)) {
		translate: 7px -5px;
		rotate: 7deg;
	}
	.thumbs.stack > :global(:nth-child(2)) {
		translate: 3px -2px;
		rotate: 3deg;
	}
</style>
