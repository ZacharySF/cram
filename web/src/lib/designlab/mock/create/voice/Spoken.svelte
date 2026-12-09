<script lang="ts">
	import type { Piece } from './voice.ts';

	/**
	 * Spoken words as text. With `marks`, every stretch omp turned into a chip sits on a dotted accent underline.
	 * `live` shows the words still arriving: the last two fade in after a caret-like accent bar.
	 */
	let { pieces, marks = true, live = false }: { pieces: Piece[]; marks?: boolean; live?: boolean } = $props();
	const shown = $derived(live ? pieces.filter((p) => p.t !== '…') : pieces);
	const last = $derived(shown.length - 1);
	function split(t: string): [string, string] {
		const words = t.split(' ');
		return [words.slice(0, -2).join(' ') + ' ', words.slice(-2).join(' ')];
	}
</script>

<span class="spoken">
	{#each shown as p, i (i)}
		{#if live && i === last}
			{@const [head, tail] = split(p.t)}
			<span class:mark={marks && p.id}>{head}<span class="tail">{tail}</span></span><i class="caret"></i>
		{:else}
			<span class:mark={marks && p.id}>{p.t}</span>
		{/if}
	{/each}
</span>

<style>
	.mark {
		text-decoration: underline dotted color-mix(in oklch, var(--dx-accent) 80%, transparent);
		text-decoration-thickness: 2px;
		text-underline-offset: 0.28em;
	}
	.tail {
		color: var(--dx-ink-3);
	}
	.caret {
		display: inline-block;
		inline-size: 2px;
		block-size: 1.05em;
		margin-inline-start: 3px;
		vertical-align: -0.15em;
		background: var(--dx-accent);
	}
</style>
