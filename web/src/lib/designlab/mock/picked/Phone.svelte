<script lang="ts">
	import type { Snippet } from 'svelte';

	/**
	 * A 390×844 phone screen in a 44px-corner bezel with a status bar and home indicator, scaled by `scale`
	 * (e.g. 0.9 to fit three across a 1440×900 stage). Children draw the screen below the status bar.
	 */
	let { scale = 0.9, label, children }: { scale?: number; label?: string; children: Snippet } = $props();
</script>

<figure class="phone" style:--s={scale}>
	<div class="bezel">
		<div class="screen">
			<div class="status"><span>9:41</span><i class="island"></i><span class="right">5G ▮▮▮</span></div>
			<div class="content">{@render children()}</div>
			<i class="home"></i>
		</div>
	</div>
	{#if label}<figcaption>{label}</figcaption>{/if}
</figure>

<style>
	.phone {
		margin: 0;
		display: grid;
		justify-items: center;
		gap: 12px;
		inline-size: calc(406px * var(--s));
		block-size: calc(860px * var(--s) + 30px);
	}
	.bezel {
		inline-size: 406px;
		block-size: 860px;
		padding: 8px;
		border-radius: 52px;
		background: #111;
		box-shadow: inset 0 0 0 1px #333, 0 30px 60px -20px rgb(0 0 0 / 0.7);
		transform: scale(var(--s));
		transform-origin: top center;
		margin-block-end: calc(860px * (var(--s) - 1));
		margin-inline: calc(406px * (var(--s) - 1) / 2);
	}
	.screen {
		position: relative;
		display: flex;
		flex-direction: column;
		block-size: 100%;
		overflow: hidden;
		border-radius: 44px;
		background: var(--dx-ground, #06080c);
	}
	.status {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: center;
		justify-content: space-between;
		block-size: 50px;
		padding: 0 30px;
		color: var(--dx-ink, #fff);
		font: 600 15px / 1 system-ui, sans-serif;
	}
	.island {
		position: absolute;
		inset-inline-start: 50%;
		inset-block-start: 12px;
		inline-size: 120px;
		block-size: 34px;
		border-radius: 20px;
		background: #000;
		transform: translateX(-50%);
	}
	.right {
		font-size: 12px;
	}
	.content {
		position: relative;
		flex: 1;
		min-block-size: 0;
	}
	.home {
		position: absolute;
		inset-block-end: 8px;
		inset-inline-start: 50%;
		inline-size: 134px;
		block-size: 5px;
		border-radius: 3px;
		background: var(--dx-ink, #fff);
		opacity: 0.6;
		transform: translateX(-50%);
	}
	figcaption {
		color: var(--dx-ink-2, #aaa);
		font: 500 14px / 1.3 var(--pk-ui, system-ui);
	}
</style>
