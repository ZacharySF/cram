<script lang="ts">
	import type { Snippet } from 'svelte';
	import X from '@lucide/svelte/icons/x';
	import PkFrame from '../../picked/PkFrame.svelte';

	/**
	 * A New course screen in the picked direction: the "cram!" wordmark and a quiet close on a calm top line,
	 * optional progress dots (`step` of `steps`) in its middle, then a centred column (`width`) with a big heading,
	 * a short hint and the content, and a foot line for Back and the one primary.
	 */
	let {
		title,
		hint,
		width = 720,
		step,
		steps = 5,
		top = 72,
		children,
		foot
	}: {
		title?: string;
		hint?: string;
		width?: number;
		step?: number;
		steps?: number;
		top?: number;
		children: Snippet;
		foot?: Snippet;
	} = $props();
</script>

<PkFrame>
	<div class="page">
		<header class="bar">
			<span class="brand"><span class="pk-word">cram<span class="bang">!</span></span><span class="crumb pk-faint">New course</span></span>
			{#if step}
				<span class="dots" aria-label={`Step ${step} of ${steps}`}>
					{#each { length: steps } as _, i (i)}<i class:done={i + 1 < step} class:on={i + 1 === step}></i>{/each}
				</span>
			{:else}
				<span></span>
			{/if}
			<span class="close"><X /></span>
		</header>
		<main class="main" style:--w={`${width}px`} style:--top={`${top}px`}>
			{#if title}
				<div class="head">
					<h1 class="big">{title}</h1>
					{#if hint}<p class="hint pk-soft">{hint}</p>{/if}
				</div>
			{/if}
			{@render children()}
		</main>
		{#if foot}<footer class="foot" style:--w={`${width}px`}><div class="foot-in">{@render foot()}</div></footer>{/if}
	</div>
</PkFrame>

<style>
	.page {
		block-size: 100%;
		display: grid;
		grid-template-rows: auto minmax(0, 1fr) auto;
	}
	.bar {
		display: grid;
		grid-template-columns: 1fr auto 1fr;
		align-items: center;
		block-size: 64px;
		padding: 0 28px;
	}
	.brand {
		display: flex;
		align-items: baseline;
		gap: 14px;
	}
	.crumb {
		font-size: 14px;
	}
	.dots {
		display: flex;
		gap: 10px;
	}
	.dots i {
		inline-size: 8px;
		block-size: 8px;
		border-radius: 999px;
		background: var(--dx-line-2);
	}
	.dots i.done {
		background: var(--dx-ink-3);
	}
	.dots i.on {
		inline-size: 28px;
		background: var(--dx-accent);
	}
	.close {
		justify-self: end;
		display: grid;
		place-items: center;
		inline-size: 36px;
		block-size: 36px;
		border-radius: 999px;
		color: var(--dx-ink-3);
	}
	.close :global(svg) {
		inline-size: 18px;
		block-size: 18px;
	}
	.main {
		inline-size: min(var(--w), calc(100% - 56px));
		margin-inline: auto;
		padding-block-start: var(--top);
		display: flex;
		flex-direction: column;
		gap: 28px;
		min-block-size: 0;
	}
	.head {
		display: grid;
		gap: 10px;
	}
	.big {
		margin: 0;
		font: 600 44px / 1.1 var(--pk-ui);
		letter-spacing: -0.025em;
	}
	.hint {
		margin: 0;
		font-size: 17px;
		line-height: 1.45;
	}
	.foot {
		border-block-start: 1px solid var(--dx-line);
		background: color-mix(in oklch, var(--dx-ground) 72%, transparent);
	}
	.foot-in {
		inline-size: min(var(--w), calc(100% - 56px));
		margin-inline: auto;
		display: flex;
		align-items: center;
		gap: 12px;
		block-size: 84px;
	}
</style>
