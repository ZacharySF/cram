<script lang="ts" module>
	/** Text pages already drawn, by source id, so a row that comes back (Show all, a re-sort) doesn't fetch again. */
	const pages = new Map<string, { text: string; head: boolean }[]>();
</script>

<script lang="ts">
	import FileText from '@lucide/svelte/icons/file-text';
	import Globe from '@lucide/svelte/icons/globe';
	import ImageIcon from '@lucide/svelte/icons/image';
	import Video from '@lucide/svelte/icons/video';
	import { api } from '#lib/api/client.ts';
	import type { Source } from '#lib/api/bindings.ts';
	import { fileType } from './arrange.ts';
	import { pageLines, thumbOf, tileLabel } from './shelves.ts';

	/**
	 * A tiny picture of a source in front of its name: a PDF's first page (the server renders it, `/thumb`), the photo
	 * itself, a small text file's first lines drawn as a page, or a tile for its kind. The tile shows while a picture
	 * loads and stays when there is none or it fails; links and videos are always a tile, so the page never asks
	 * another site for anything. `w` × `h` CSS px, a page's proportions by default.
	 */
	let { s, w = 34, h = 44 }: { s: Source; w?: number; h?: number } = $props();

	const shows = $derived(thumbOf(s));
	const type = $derived(fileType(s));
	const src = $derived(shows === 'pdf' ? api.sourceThumbUrl(s.id) : shows === 'image' ? api.sourceUrl(s.id) : null);
	let loaded = $state(false);
	let failed = $state(false);
	let img = $state<HTMLImageElement>();
	// a picture the browser had (its cache) can finish before this component listens
	$effect(() => {
		if (img?.complete) {
			if (img.naturalWidth) loaded = true;
			else failed = true;
		}
	});
	let lines = $state<{ text: string; head: boolean }[] | null>(null);

	$effect(() => {
		if (shows !== 'text') return;
		const id = s.id;
		const kept = pages.get(id);
		if (kept) {
			lines = kept;
			return;
		}
		let gone = false;
		fetch(api.sourceUrl(id))
			.then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
			.then((text) => {
				const l = pageLines(text, 14);
				pages.set(id, l);
				if (!gone) lines = l;
			})
			.catch(() => {
				// the tile stays
			});
		return () => {
			gone = true;
		};
	});
</script>

<span class="thumb" class:shown={loaded || !!lines?.length} style:inline-size="{w}px" style:block-size="{h}px" aria-hidden="true">
	<span class="tile">
		{#if type === 'link'}<Globe />{:else if type === 'video'}<Video />{:else if type === 'image'}<ImageIcon />{:else}<FileText />{/if}
		<span class="ext">{tileLabel(s)}</span>
	</span>
	{#if src && !failed}
		<img bind:this={img} {src} alt="" loading="lazy" decoding="async" class:on={loaded} onload={() => (loaded = true)} onerror={() => (failed = true)} />
	{:else if lines?.length}
		<span class="page">
			{#each lines as l, i (i)}<span class:head={l.head}>{l.text}</span>{/each}
		</span>
	{/if}
</span>

<style>
	.thumb {
		position: relative;
		display: inline-grid;
		flex: none;
		overflow: hidden;
		border: 1px solid var(--dx-line-2);
		border-radius: 2px;
		background: var(--dx-sunk);
	}
	/* the tile underneath, a picture over it once there is one */
	.thumb > * {
		position: relative;
		grid-area: 1 / 1;
		min-inline-size: 0;
		min-block-size: 0;
	}
	/* the kind's tile: its icon over the extension, the box's tone dithered up from the foot */
	.tile {
		isolation: isolate;
		display: grid;
		place-items: center;
		align-content: center;
		gap: 3px;
		color: var(--dx-ink-3);
	}
	.tile::after {
		content: '';
		position: absolute;
		z-index: -1;
		inset: auto 0 0;
		block-size: 45%;
		background: var(--tone, var(--dx-accent));
		mask: var(--dx-dot-on-mask) left bottom / var(--dx-dot-on-size) repeat-x;
		opacity: 0.55;
	}
	.tile :global(svg) {
		inline-size: 13px;
		block-size: 13px;
	}
	.ext {
		font: 500 7.5px/1 var(--dx-mono);
		letter-spacing: 0.04em;
		color: var(--dx-ink-2);
	}
	/* a picture: hidden until it has loaded, so a slow or missing one leaves the tile */
	img {
		inline-size: 100%;
		block-size: 100%;
		object-fit: cover;
		object-position: top;
		background: oklch(0.96 0.005 90);
		opacity: 0;
		transition: opacity 160ms var(--dx-ease);
	}
	img.on {
		opacity: 1;
	}
	/* a text's first lines, set tiny on paper: a page, not words to read */
	.page {
		display: flex;
		flex-direction: column;
		gap: 1px;
		padding: 4px 3px;
		overflow: hidden;
		background: oklch(0.95 0.006 90);
		color: oklch(0.35 0.01 260);
		font: 3.2px/1.25 var(--dx-sans);
		overflow-wrap: anywhere;
	}
	.page span {
		display: -webkit-box;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.page .head {
		font-weight: 700;
		font-size: 4.4px;
		color: oklch(0.2 0.01 260);
	}
</style>
