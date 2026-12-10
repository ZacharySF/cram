<script lang="ts">
	/**
	 * A short code ("KQTM-BXPD") as pixel letters in hairline cells with the accent dither at their feet, the dash a
	 * short rule. Selecting it selects the code itself, so a phone's own Copy works where the clipboard API doesn't.
	 * `small` for codes beside other text. Bind `el` to select it from outside.
	 */
	let { code, small = false, el = $bindable() }: { code: string; small?: boolean; el?: HTMLElement } = $props();
	const chars = $derived([...code]);
	const spoken = $derived(chars.filter((c) => c !== '-').join(' '));
</script>

<span class="code" class:small bind:this={el} role="img" aria-label={`Code ${spoken}`}>
	{#each chars as c, i (i)}
		{#if c === '-'}<span class="gap" aria-hidden="true"><span class="sr">-</span></span>{:else}<span class="cell" aria-hidden="true">{c}</span>{/if}
	{/each}
</span>

<style>
	.code {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		user-select: all;
	}
	.cell {
		display: grid;
		place-items: center;
		inline-size: 34px;
		block-size: 46px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background:
			var(--dx-dot-on) left bottom / var(--dx-dot-on-size) repeat-x,
			var(--dx-sunk);
		font: 400 26px / 1 var(--dx-pixel);
		color: var(--dx-ink);
	}
	.gap {
		position: relative;
		inline-size: 10px;
		block-size: 1px;
		margin-inline: 2px;
		background: var(--dx-ink-3);
	}
	/* kept for copying: the dash is part of the code, but drawn as a rule */
	.sr {
		position: absolute;
		inset: 0;
		overflow: hidden;
		opacity: 0;
		font-size: 1px;
	}
	.small .cell {
		inline-size: 24px;
		block-size: 32px;
		font-size: 18px;
	}
	.small {
		gap: 3px;
	}
	@media (max-width: 440px) {
		.code:not(.small) {
			gap: 3px;
		}
		.code:not(.small) .cell {
			inline-size: 29px;
			block-size: 40px;
			font-size: 21px;
		}
	}
</style>
