<script lang="ts">
	import { api } from '#lib/api/client.ts';
	import type { ChatImage } from '#lib/api/bindings.ts';
	import PictureViewer from './PictureViewer.svelte';

	/** The pictures the learner put in a message, as square thumbnails on their side of the chat; one opens full size. */
	let { chatId, images }: { chatId: string; images: ChatImage[] } = $props();

	const urls = $derived(images.map((i) => api.chatImageUrl(chatId, i)));
	let open = $state<number | null>(null);
</script>

<div class="pics" role="group" aria-label={images.length === 1 ? 'Your picture' : `Your ${images.length} pictures`}>
	{#each urls as url, i (images[i].name)}
		<button type="button" class="pic" aria-label={images.length === 1 ? 'Open the picture' : `Open picture ${i + 1} of ${images.length}`} onclick={() => (open = i)}>
			<img src={url} alt="" loading="lazy" draggable="false" />
		</button>
	{/each}
</div>

{#if open !== null}<PictureViewer {urls} start={open} onclose={() => (open = null)} />{/if}

<style>
	.pics {
		justify-self: end;
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		gap: 6px;
		max-inline-size: 78%;
	}
	.pic {
		inline-size: 96px;
		block-size: 96px;
		padding: 0;
		overflow: hidden;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: var(--dx-sunk);
		cursor: zoom-in;
	}
	.pic:hover,
	.pic:focus-visible {
		border-color: var(--dx-chat);
	}
	.pic img {
		display: block;
		inline-size: 100%;
		block-size: 100%;
		object-fit: cover;
	}
	@media (max-width: 760px) {
		.pics {
			max-inline-size: 88%;
		}
		.pic {
			inline-size: 80px;
			block-size: 80px;
		}
	}
</style>
