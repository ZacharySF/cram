<script lang="ts">
	import Minus from '@lucide/svelte/icons/minus';
	import Plus from '@lucide/svelte/icons/plus';

	/** A number in q3 D's pills: − value + on a hairline pill track. */
	let { value, unit = '', size = 'md' }: { value: number | string; unit?: string; size?: 'md' | 'lg' } = $props();
</script>

<span class="step {size}">
	<span class="b"><Minus /></span>
	<span class="v">{value}{#if unit}<span class="u">{unit}</span>{/if}</span>
	<span class="b"><Plus /></span>
</span>

<style>
	.step {
		display: inline-flex;
		align-items: center;
		gap: 2px;
		padding: 3px;
		border: 1px solid var(--dx-line-2);
		border-radius: 999px;
		background: var(--dx-sunk);
	}
	.b {
		display: inline-grid;
		place-items: center;
		inline-size: 28px;
		block-size: 28px;
		border-radius: 999px;
		color: var(--dx-ink-2);
	}
	.b :global(svg) {
		inline-size: 14px;
		block-size: 14px;
	}
	.v {
		min-inline-size: 48px;
		text-align: center;
		font: 500 14px / 1 var(--pk-ui);
		font-variant-numeric: tabular-nums;
	}
	.u {
		margin-inline-start: 4px;
		color: var(--dx-ink-3);
		font-weight: 400;
	}
	.lg .b {
		inline-size: 40px;
		block-size: 40px;
	}
	.lg .b :global(svg) {
		inline-size: 18px;
		block-size: 18px;
	}
	.lg .v {
		min-inline-size: 90px;
		font: 300 30px / 1 var(--pk-ui);
	}
	.lg .u {
		font-size: 15px;
	}
</style>
