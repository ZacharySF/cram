<script lang="ts">
	import FileText from '@lucide/svelte/icons/file-text';
	import Globe from '@lucide/svelte/icons/globe';
	import Check from '@lucide/svelte/icons/check';
	import X from '@lucide/svelte/icons/x';
	import Loader from '#lib/dx/Loader.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import Thumb from './Thumb.svelte';
	import type { Material } from './material.ts';

	/**
	 * One added piece of material: a document icon, a dithered photo thumbnail or a link globe, its name and one
	 * plain line, then (with `status`) Ready / Reading / a failure in words, and the remove button.
	 */
	let { m, status = true, remove = true }: { m: Material; status?: boolean; remove?: boolean } = $props();
</script>

<li class="row" class:failed={status && m.status === 'failed'}>
	{#if m.kind === 'photo'}
		<Thumb w={40} h={40} ramp="down" />
	{:else}
		<span class="ic">{#if m.kind === 'link'}<Globe />{:else}<FileText />{/if}</span>
	{/if}
	<span class="text">
		<span class="name">{m.name}</span>
		<span class="meta">{status && m.status === 'failed' && m.note ? m.note : m.meta}</span>
	</span>
	{#if status}
		{#if m.status === 'ready'}
			<span class="state ready"><Check />Ready</span>
		{:else if m.status === 'reading'}
			<span class="state reading"><Loader kind="breathe" size={12} color={ink.accent} label="Reading" />Reading…</span>
		{:else}
			<span class="state bad">Couldn’t read</span>
		{/if}
	{/if}
	{#if remove}<span class="x" aria-label={`Remove ${m.name}`}><X /></span>{/if}
</li>

<style>
	.row {
		display: flex;
		align-items: center;
		gap: 14px;
		min-block-size: 60px;
		padding: 10px 10px 10px 12px;
		border-block-start: 1px solid var(--dx-line);
	}
	.row:first-child {
		border-block-start: 0;
	}
	.ic {
		display: grid;
		place-items: center;
		inline-size: 40px;
		block-size: 40px;
		flex: none;
		border: 1px solid var(--dx-line-2);
		border-radius: 6px;
		background: var(--dx-sunk);
		color: var(--dx-ink-2);
	}
	.ic :global(svg) {
		inline-size: 18px;
		block-size: 18px;
	}
	.text {
		flex: 1;
		min-inline-size: 0;
		display: grid;
		gap: 2px;
	}
	.name {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 15px;
		font-weight: 500;
	}
	.meta {
		color: var(--dx-ink-3);
		font-size: 13px;
	}
	.failed .meta {
		color: var(--dx-a2);
	}
	.state {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 3px 10px;
		border-radius: 999px;
		font: 500 12.5px / 1.4 var(--pk-ui);
		white-space: nowrap;
	}
	.state :global(svg) {
		inline-size: 13px;
		block-size: 13px;
	}
	.ready {
		color: var(--dx-ink-2);
		background: var(--dx-line);
	}
	.reading {
		color: var(--dx-ink);
		background: color-mix(in oklch, var(--dx-accent) 14%, transparent);
	}
	.bad {
		color: var(--dx-a2);
		background: color-mix(in oklch, var(--dx-a2) 14%, transparent);
	}
	.x {
		display: grid;
		place-items: center;
		inline-size: 32px;
		block-size: 32px;
		flex: none;
		border-radius: 999px;
		color: var(--dx-ink-3);
	}
	.x :global(svg) {
		inline-size: 16px;
		block-size: 16px;
	}
</style>
