<script lang="ts">
	import Emblem from './Emblem.svelte';
	import Strip from './Strip.svelte';
	import { recipe } from './data.ts';

	/** One study recipe as a card: name, tagline, its steps as a strip, one line of what is special. */
	let { id }: { id: string } = $props();
	const r = $derived(recipe(id));
</script>

<div class="rc">
	<div class="head"><Emblem size={46} glyph={r.name[0]} /><div><b>{r.name}</b><i>{r.tag} · ~{r.minutes} min</i></div></div>
	<Strip steps={r.steps} />
	<p>{r.note}</p>
</div>

<style>
	.rc {
		display: grid;
		align-content: center;
		gap: 18px;
		block-size: 100%;
		padding: 28px 32px;
		background: var(--dx-ground);
		color: var(--dx-ink);
		font-family: var(--dx-sans);
	}
	.head {
		display: flex;
		align-items: center;
		gap: 14px;
	}
	b {
		display: block;
		font: 400 30px/1.1 var(--dx-pixel);
	}
	i {
		font: normal 13px var(--dx-mono);
		color: var(--dx-ink-3);
	}
	p {
		margin: 0;
		color: var(--dx-ink-2);
		font-size: 15px;
	}
</style>
