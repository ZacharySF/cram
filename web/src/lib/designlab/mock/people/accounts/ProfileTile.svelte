<script lang="ts">
	import Plus from '@lucide/svelte/icons/plus';
	import PkButton from '../../picked/PkButton.svelte';
	import type { ProfileCourse } from '../people.ts';
	import Seen from './Seen.svelte';

	/**
	 * A course as a profile lists it: code, title, units and who sees it. On someone else's profile (`add`) it ends
	 * in "Add to my courses", and a `similarTo` course leads with its badge. Private courses read as yours alone.
	 */
	let { c, add = false }: { c: ProfileCourse; add?: boolean } = $props();
</script>

<article class="tile pk-pane" class:private={c.visibility === 'private'}>
	{#if c.similarTo && c.overlap}
		<span class="badge">Similar to your {c.similarTo} · {Math.round(c.overlap * 100)}% the same units</span>
	{/if}
	<header>
		<h3 class="code">{c.code}</h3>
		<Seen v={c.visibility} />
	</header>
	<p class="title pk-soft">{c.title}</p>
	<p class="units pk-faint">{c.units} units</p>
	{#if add}
		<div class="act"><PkButton icon={Plus} variant={c.similarTo ? 'primary' : 'secondary'}>Add to my courses</PkButton></div>
	{:else if c.visibility === 'private'}
		<p class="note pk-faint">Only you see this one</p>
	{/if}
</article>

<style>
	.tile {
		display: grid;
		align-content: start;
		gap: 6px;
		padding: 20px;
		min-block-size: 150px;
	}
	.private {
		background: var(--dx-sunk);
		border-style: dashed;
		border-color: var(--dx-line-2);
	}
	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
	}
	.code {
		margin: 0;
		font: 600 22px / 1.1 var(--pk-ui);
		letter-spacing: -0.01em;
	}
	p {
		margin: 0;
	}
	.title {
		font-size: 14.5px;
	}
	.units,
	.note {
		font-size: 13px;
	}
	.note {
		margin-block-start: 8px;
	}
	.badge {
		justify-self: start;
		margin-block-end: 6px;
		padding: 4px 10px;
		border: 1px dotted var(--dx-accent);
		border-radius: 999px;
		background: color-mix(in oklch, var(--dx-accent) 14%, transparent);
		color: var(--dx-ink);
		font: 500 12.5px / 1.3 var(--pk-ui);
	}
	.act {
		margin-block-start: 12px;
	}
</style>
