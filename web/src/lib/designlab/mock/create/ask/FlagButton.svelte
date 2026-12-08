<script lang="ts">
	import Flag from '@lucide/svelte/icons/flag';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';

	/**
	 * Flag this question, one click: a small pill with the lucide flag and "Flag". `flagged` fills the flag in the
	 * accent and says "Flagged"; `menu` adds the caret of a reason menu and draws it open (`open`).
	 */
	let { flagged = false, menu = false, open = false }: { flagged?: boolean; menu?: boolean; open?: boolean } = $props();
</script>

<span class="flag" class:flagged class:open aria-pressed={flagged} role="button">
	<Flag size={14} aria-hidden="true" fill={flagged ? 'currentColor' : 'none'} />
	<span>{flagged ? 'Flagged' : 'Flag'}</span>
	{#if menu}<ChevronDown size={13} aria-hidden="true" />{/if}
</span>

<style>
	.flag {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		flex: none;
		block-size: 28px;
		padding: 0 11px 0 10px;
		border: 1px solid var(--dx-line-2);
		border-radius: 999px;
		background: var(--dx-sunk);
		color: var(--dx-ink-2);
		font: 500 12.5px / 1 var(--pk-ui);
		white-space: nowrap;
	}
	.flag.open {
		border-color: var(--dx-line-3);
		background: color-mix(in oklch, var(--dx-ink) 7%, var(--dx-sunk));
		color: var(--dx-ink);
	}
	.flagged {
		border-color: color-mix(in oklch, var(--dx-accent) 60%, transparent);
		background: color-mix(in oklch, var(--dx-accent) 16%, var(--dx-sunk));
		color: var(--dx-accent-ink);
	}
</style>
