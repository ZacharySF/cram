<script lang="ts">
	import ImagePlus from '@lucide/svelte/icons/image-plus';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';

	/** The chat box as it ships, a fixed stand-in: the Chat box section decides its own look. */
	let { who = 'guide', wide = false }: { who?: string; wide?: boolean } = $props();
</script>

<div class="box" class:wide>
	<ImagePlus size={15} aria-hidden="true" />
	<span>Ask the {who}…</span>
	<span class="send"><ArrowUp size={14} aria-hidden="true" /></span>
</div>

<style>
	.box {
		display: flex;
		align-items: center;
		gap: 10px;
		min-block-size: 38px;
		padding: 0 6px 0 12px;
		border: 1px solid color-mix(in oklab, var(--dx-chat) 55%, var(--dx-line-2));
		border-radius: var(--dx-r);
		background: var(--dx-sunk);
		color: var(--dx-ink-3);
		font-size: 14px;
	}
	.box span:not(.send) {
		flex: 1;
	}
	.send {
		display: grid;
		place-items: center;
		inline-size: 28px;
		block-size: 28px;
		border-radius: var(--dx-r-sm);
		background: var(--dx-pane-2);
	}
	.wide {
		min-block-size: 42px;
	}
</style>
