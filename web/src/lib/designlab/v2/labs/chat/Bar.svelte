<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import Plus from '@lucide/svelte/icons/plus';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import Columns2 from '@lucide/svelte/icons/columns-2';
	import Maximize2 from '@lucide/svelte/icons/maximize-2';

	/** The dock's bar as it ships: tabs, +, All chats with its count, half and full screen. */
	let { tabs = ['Questions'], full = false }: { tabs?: string[]; full?: boolean } = $props();
</script>

<div class="bar">
	{#each tabs as t, i (t)}
		<span class="tab" class:on={i === 0}>{t}<X size={11} aria-hidden="true" /></span>
	{/each}
	<span class="ic"><Plus size={14} aria-hidden="true" /></span>
	<span class="grow"></span>
	<span class="pick dx-mono">All chats <span class="n">{tabs.length + 3}</span><ChevronDown size={12} aria-hidden="true" /></span>
	<span class="ic"><Columns2 size={14} aria-hidden="true" /></span>
	<span class="ic" class:on={full}><Maximize2 size={14} aria-hidden="true" /></span>
</div>

<style>
	.bar {
		display: flex;
		align-items: center;
		gap: 4px;
		padding: 5px 6px;
		border-block-end: 1px solid var(--dx-line);
		background: var(--dx-pane-solid);
		color: var(--dx-ink-3);
		font-size: 13px;
	}
	.tab {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		min-block-size: 28px;
		padding: 0 6px 0 10px;
		border: 1px solid transparent;
		border-radius: var(--dx-r);
		white-space: nowrap;
	}
	.tab.on {
		position: relative;
		color: var(--dx-ink);
		border-color: var(--dx-line-2);
	}
	.tab.on::after {
		content: '';
		position: absolute;
		inset: auto 0 0;
		block-size: 4px;
		background: var(--dx-accent);
		mask: var(--d6) left bottom / 4px 4px;
		opacity: 0.7;
	}
	.ic {
		display: grid;
		place-items: center;
		inline-size: 28px;
		block-size: 28px;
		border: 1px solid transparent;
		border-radius: var(--dx-r);
	}
	.ic.on {
		color: var(--dx-ink);
		border-color: var(--dx-line-2);
	}
	.grow {
		flex: 1;
	}
	.pick {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 0 8px;
		font-size: 11.5px;
	}
	.n {
		color: var(--dx-ink-2);
	}
</style>
