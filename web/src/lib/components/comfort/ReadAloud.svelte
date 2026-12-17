<script lang="ts">
	import Volume2 from '@lucide/svelte/icons/volume-2';
	import Pause from '@lucide/svelte/icons/pause';
	import Play from '@lucide/svelte/icons/play';
	import Square from '@lucide/svelte/icons/square';
	import { reader } from '#lib/speech/reader.svelte.ts';

	/**
	 * Read it to me's control on a message or lesson step: Read it to me, then Pause / Go on and Stop while it is read
	 * (speech/reader.svelte.ts lights each word as it is said). `target` is the element whose words are read.
	 */
	let { id, target }: { id: string; target: () => HTMLElement | undefined } = $props();

	const mine = $derived(reader.id === id);
	// leaving the message (a new chat, a closed dock) stops its reading
	$effect(() => () => {
		if (reader.id === id) reader.stop();
	});

	function read() {
		const el = target();
		if (el) reader.read(id, el);
	}
</script>

<span class="read" role="group" aria-label="Read it to me">
	{#if !mine}
		<button type="button" class="btn dx-dith" onclick={read}><Volume2 aria-hidden="true" />Read it to me</button>
	{:else}
		<button type="button" class="btn dx-dith on" onclick={() => (reader.paused ? reader.resume() : reader.pause())}>
			{#if reader.paused}<Play aria-hidden="true" />Go on{:else}<Pause aria-hidden="true" />Pause{/if}
		</button>
		<button type="button" class="btn dx-dith" aria-label="Stop reading" title="Stop" onclick={() => reader.stop()}><Square aria-hidden="true" /></button>
	{/if}
</span>

<style>
	.read {
		display: inline-flex;
		justify-self: start;
		gap: 4px;
	}
	.btn {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		block-size: 26px;
		padding-inline: 8px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: transparent;
		color: var(--dx-ink-2);
		font: 12px var(--dx-mono);
		cursor: pointer;
	}
	.btn.on {
		border-color: var(--dx-accent);
		color: var(--dx-ink);
	}
	.btn :global(svg) {
		inline-size: 13px;
		block-size: 13px;
	}
</style>
