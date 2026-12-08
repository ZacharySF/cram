<script lang="ts">
	import DitherFill from '#lib/dx/DitherFill.svelte';

	/** The CRAM mark per q43 option, sized by `size` (the cap height-ish, in px). `k = 'today'` is the pixel CRAM. */
	let { k, size = 24 }: { k: string; size?: number } = $props();
</script>

<span class="logo" style="--s: {size}px">
	{#if k === 'A'}
		<span class="fredoka">cram<span class="bang">!</span></span>
	{:else if k === 'B'}
		<span class="sq"><DitherFill ramp="center" cell={Math.max(2, Math.round(size / 10))} fill={0.8} /></span>
		<span class="pixel">CRAM</span>
	{:else if k === 'C'}
		<span class="mono"><DitherFill ramp="up" cell={Math.max(2, Math.round(size / 10))} fill={0.85} /><b>c</b></span>
	{:else if k === 'D'}
		<span class="inter">cram</span>
		<span class="excl"><i></i><span class="dot"><DitherFill ramp="center" round cell={Math.max(2, Math.round(size / 12))} fill={0.85} /></span></span>
	{:else}
		<span class="pixel">CRAM</span>
	{/if}
</span>

<style>
	.logo {
		display: inline-flex;
		align-items: center;
		gap: calc(var(--s) * 0.35);
		color: var(--dx-ink);
		line-height: 1;
		white-space: nowrap;
	}
	.fredoka {
		font: 600 calc(var(--s) * 1.1) / 1 'Fredoka Variable', system-ui, sans-serif;
	}
	.bang {
		color: var(--dx-accent);
	}
	.pixel {
		font: 400 calc(var(--s) * 1.2) / 1 var(--dx-pixel);
		letter-spacing: 0.02em;
	}
	.sq {
		position: relative;
		inline-size: calc(var(--s) * 0.9);
		block-size: calc(var(--s) * 0.9);
		overflow: hidden;
		outline: 1px solid var(--dx-line-2);
	}
	.mono {
		position: relative;
		display: inline-grid;
		place-items: center;
		inline-size: calc(var(--s) * 1.5);
		block-size: calc(var(--s) * 1.5);
		border-radius: 28%;
		overflow: hidden;
		background: color-mix(in oklch, var(--dx-accent) 30%, var(--dx-ground));
	}
	.mono b {
		position: relative;
		z-index: 1;
		color: #fff;
		font: 700 calc(var(--s) * 1.2) / 1 'Inter Variable', system-ui, sans-serif;
		transform: translateY(-6%);
		text-shadow: 0 0 calc(var(--s) * 0.2) rgb(0 0 0 / 0.35);
	}
	.inter {
		font: 700 calc(var(--s) * 1.15) / 1 'Inter Variable', system-ui, sans-serif;
		letter-spacing: -0.03em;
	}
	.excl {
		display: inline-flex;
		flex-direction: column;
		align-items: center;
		gap: calc(var(--s) * 0.1);
		margin-inline-start: calc(var(--s) * -0.28);
		transform: skewX(-8deg);
	}
	.excl i {
		inline-size: calc(var(--s) * 0.2);
		block-size: calc(var(--s) * 0.62);
		border-radius: calc(var(--s) * 0.1);
		background: var(--dx-ink);
	}
	.dot {
		position: relative;
		inline-size: calc(var(--s) * 0.34);
		block-size: calc(var(--s) * 0.34);
		border-radius: 50%;
		overflow: hidden;
		background: color-mix(in oklch, var(--dx-accent) 25%, transparent);
	}
</style>
