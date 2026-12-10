<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import DotField from '#lib/dx/DotField.svelte';
	import Loader from '#lib/dx/Loader.svelte';
	import Logo from '#lib/dx/Logo.svelte';
	import ImportPreviewCard from '#lib/components/share/ImportPreviewCard.svelte';
	import { api } from '#lib/api/client.ts';
	import { message } from '#lib/api/events.svelte.ts';
	import type { ImportPreview } from '#lib/api/bindings.ts';
	import { ui } from '#lib/ui.svelte.ts';

	/** Where a share page's "Open in CRAM" lands: `/import?share=<page url>`. Shows the preview, then adds it. */
	const share = $derived(page.url.searchParams.get('share')?.trim() ?? '');

	let preview = $state<ImportPreview | null>(null);
	let error = $state<string | null>(null);
	let attempt = $state(0);

	$effect(() => {
		const url = share;
		void attempt;
		preview = null;
		error = null;
		if (!url) return;
		let alive = true;
		api.importPreview(url).then(
			(p) => {
				if (alive) preview = p;
			},
			(e) => {
				if (alive) error = message(e);
			}
		);
		return () => {
			alive = false;
		};
	});
</script>

<svelte:head><title>{preview ? `${preview.title} · Add to CRAM` : 'Add a shared course · CRAM'}</title></svelte:head>

<main class="import">
	<header class="top">
		<a class="mark" href="/" aria-label="CRAM, all courses"><Logo size={28} /></a>
	</header>

	<section class="stage" aria-live="polite">
		{#if !share}
			<div class="calm">
				<h1 class="dx-title">No share link here</h1>
				<p class="dx-soft">This page opens a course someone shared. Paste their link or pick a <code>.cram</code> file instead.</p>
				<p><button type="button" class="dx-link" onclick={() => ui.openImport()}>Import a course…</button> · <a href="/">All courses</a></p>
			</div>
		{:else if error}
			<div class="calm">
				<h1 class="dx-title">Couldn’t open this share</h1>
				<p class="dx-soft">{error}</p>
				<p><button type="button" class="dx-link" onclick={() => attempt++}>Try again</button> · <a href="/">All courses</a></p>
			</div>
		{:else if !preview}
			<div class="calm">
				<div class="band" aria-hidden="true"><DotField energy={0.7} /></div>
				<Loader kind="breathe" size={20} label="Opening the share" />
				<p class="dx-label">Opening the share</p>
			</div>
		{:else}
			<ImportPreviewCard {preview} oncancel={() => void goto('/')} />
		{/if}
	</section>
</main>

<style>
	.import {
		max-inline-size: 1200px;
		margin-inline: auto;
		padding: 18px 24px 64px;
		display: grid;
		gap: 22px;
	}
	.top {
		display: flex;
		align-items: center;
		min-block-size: 44px;
	}
	.mark {
		display: inline-flex;
		line-height: 1;
		letter-spacing: 0.02em;
		color: var(--dx-ink);
		text-decoration: none;
	}
	.stage {
		inline-size: min(640px, 100%);
		margin-inline: auto;
		padding-block-start: 6vh;
	}
	.calm {
		display: grid;
		justify-items: center;
		gap: 12px;
		text-align: center;
	}
	.calm p {
		max-inline-size: 48ch;
	}
	.band {
		inline-size: min(520px, 80vw);
		block-size: 70px;
	}
	code {
		font-family: var(--dx-mono);
		font-size: 12.5px;
	}
	@media (max-width: 600px) {
		.import {
			padding: 10px 12px 48px;
		}
		.stage {
			padding-block-start: 2vh;
		}
	}
</style>
