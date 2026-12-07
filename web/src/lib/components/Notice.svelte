<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { dissolve } from '#lib/dx/dither.ts';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import { ui } from '#lib/ui.svelte.ts';

	/** The one transient notice: bottom centre, gone after eight seconds or on its close button. */
	$effect(() => {
		const n = ui.notice;
		if (!n) return;
		const t = setTimeout(() => {
			if (ui.notice?.key === n.key) ui.notice = null;
		}, 8000);
		return () => clearTimeout(t);
	});
</script>

{#if ui.notice}
	{#key ui.notice.key}
		<div class="notice dx-pane dx-raised" role="status" transition:dissolve={{ duration: 180 }}>
			<span class="dot" aria-hidden="true"><DitherFill ramp="flat" from={0.6} to={0.6} cell={2} fill={1} colors={[ink.accent]} /></span>
			<span class="text">{ui.notice.text}</span>
			{#if ui.notice.action}
				{@const a = ui.notice.action}
				<button type="button" class="dx-link" onclick={() => ((ui.notice = null), a.run())}>{a.label}</button>
			{/if}
			<button type="button" class="dx-icon" aria-label="Dismiss" onclick={() => (ui.notice = null)}><X /></button>
		</div>
	{/key}
{/if}

<style>
	.notice {
		position: fixed;
		z-index: 95;
		inset-block-end: 18px;
		inset-inline: 0;
		margin-inline: auto;
		inline-size: max-content;
		max-inline-size: calc(100% - 24px);
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 6px 6px 6px 14px;
		font-size: 13.5px;
	}
	.dot {
		position: relative;
		flex: none;
		inline-size: 10px;
		block-size: 10px;
	}
	.text {
		min-inline-size: 0;
	}
	@media (max-width: 760px) {
		.notice {
			inset-block-end: 72px;
		}
	}
</style>
