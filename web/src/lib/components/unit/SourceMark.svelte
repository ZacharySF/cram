<script lang="ts">
	import { api } from '#lib/api/client.ts';
	import type { Source } from '#lib/api/bindings.ts';

	/**
	 * A source's first look, small, for a row: a photo shows itself; a web page is a browser bar over lines; slides are
	 * a slide; anything else is a page of lines. Fills its positioned parent on a sunk well.
	 */
	let { source }: { source: Source | undefined } = $props();

	const photo = $derived(!!source && source.kind !== 'link' && /\.(jpe?g|png|webp|gif|avif)$/i.test(source.name));
	const look = $derived(!source ? 'page' : photo ? 'photo' : source.kind === 'link' ? 'site' : source.kind === 'slides' ? 'slide' : 'page');
	let broken = $state(false);
</script>

<div class="mark {look}" aria-hidden="true">
	{#if look === 'photo' && source && !broken}
		<img src={api.sourceUrl(source.id)} alt="" loading="lazy" decoding="async" onerror={() => (broken = true)} />
	{:else if look === 'site'}
		<span class="bar"><i></i><i></i><i></i></span>
		<span class="lines"><i style:width="80%"></i><i style:width="64%"></i><i style:width="72%"></i></span>
	{:else if look === 'slide'}
		<span class="slide"><i style:width="56%"></i><i style:width="38%"></i></span>
	{:else}
		<span class="lines page"><i style:width="70%"></i><i style:width="88%"></i><i style:width="82%"></i><i style:width="60%"></i></span>
	{/if}
</div>

<style>
	.mark {
		position: absolute;
		inset: 0;
		display: grid;
		background: var(--dx-sunk);
		overflow: hidden;
	}
	img {
		inline-size: 100%;
		block-size: 100%;
		object-fit: cover;
		filter: saturate(0.7);
	}
	i {
		display: block;
		block-size: 2px;
		background: var(--dx-line-3);
	}
	.lines {
		display: grid;
		align-content: start;
		gap: 3px;
		padding: 6px 7px;
	}
	.page {
		margin: 4px 9px 0;
		padding: 5px 5px;
		background: oklch(0.9 calc(var(--dx-c) * 2) var(--dx-h) / 0.06);
		border: 1px solid var(--dx-line);
		border-block-end: 0;
	}
	.site {
		grid-template-rows: auto 1fr;
	}
	.bar {
		display: flex;
		gap: 2px;
		padding: 3px 4px;
		border-block-end: 1px solid var(--dx-line);
	}
	.bar i {
		inline-size: 3px;
		block-size: 3px;
		border-radius: 50%;
		background: var(--dx-line-3);
	}
	.slide {
		align-self: center;
		justify-self: center;
		inline-size: 76%;
		aspect-ratio: 16 / 9;
		display: grid;
		align-content: start;
		gap: 3px;
		padding: 4px 5px;
		border: 1px solid var(--dx-line-2);
		background: oklch(0.9 calc(var(--dx-c) * 2) var(--dx-h) / 0.05);
	}
	.slide i:first-child {
		block-size: 3px;
		background: var(--dx-ink-3);
	}
</style>
