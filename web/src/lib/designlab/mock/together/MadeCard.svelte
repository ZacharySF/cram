<script lang="ts">
	import Users from '@lucide/svelte/icons/users';
	import Face from '../people/accounts/Face.svelte';
	import { FRIENDS } from '../people/people.ts';
	import type { Made } from './data.ts';

	/** A public course someone made, as a card: class, title, its maker (a "Friend" chip when they are), units and how many took it. */
	let { c }: { c: Made } = $props();
	const friend = $derived(FRIENDS.some((f) => f.id === c.maker.id));
</script>

<article class="card pk-pane">
	<span class="pk-label">{c.code}</span>
	<h3 class="title">{c.title}</h3>
	<div class="maker">
		<Face p={c.maker} size={26} />
		<span class="name">{c.maker.name}</span>
		{#if friend}<span class="pk-chip">Friend</span>{/if}
	</div>
	<footer class="pk-soft">
		<span>{c.units} units</span>
		<span class="took"><Users aria-hidden="true" />Taken by {c.takers}</span>
	</footer>
</article>

<style>
	.card {
		display: grid;
		gap: 10px;
		padding: 18px 18px 16px;
		align-content: start;
	}
	.title {
		margin: 0 0 4px;
		font: 600 18px / 1.3 var(--pk-ui);
		letter-spacing: -0.01em;
		text-wrap: balance;
		min-block-size: 2.6em;
	}
	.maker {
		display: flex;
		align-items: center;
		gap: 8px;
		font-size: 14px;
	}
	.name {
		font-weight: 500;
	}
	footer {
		display: flex;
		justify-content: space-between;
		padding-block-start: 12px;
		margin-block-start: 4px;
		border-block-start: 1px solid var(--dx-line);
		font-size: 13.5px;
	}
	.took {
		display: inline-flex;
		align-items: center;
		gap: 6px;
	}
	.took :global(svg) {
		inline-size: 15px;
		block-size: 15px;
	}
</style>
