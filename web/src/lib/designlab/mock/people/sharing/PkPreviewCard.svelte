<script lang="ts">
	import type { Snippet } from 'svelte';
	import { FRIENDS } from '../people.ts';
	import { MODULES, PREVIEW } from './data.ts';

	/**
	 * The shared course's preview card in the round-1 picks: who sent it (face and name), the course, her note, what
	 * it holds and its modules; `below` spans the card under them, `actions` is the foot.
	 */
	let { below, actions }: { below?: Snippet; actions?: Snippet } = $props();
	const p = PREVIEW;
	const from = FRIENDS.find((f) => f.id === p.from)!;
</script>

<article class="card pk-pane">
	<div class="from">
		<span class="pk-avatar" style:--tone={from.tone}>{from.initials}</span>
		<span><strong>{from.name}</strong> <span class="pk-soft">shared a course with you</span></span>
	</div>
	<div class="what">
		<h2 class="pk-title">{p.code}</h2>
		<p class="pk-soft">{p.title}</p>
	</div>
	<blockquote class="note">“{p.note}”</blockquote>
	<p class="facts pk-soft">{p.units} units · {p.cards} cards · {p.quizzes} quizzes · {p.sources} sources</p>
	<div class="modules">
		{#each MODULES as m (m)}<span class="pk-chip">{m}</span>{/each}
	</div>
	{#if below}{@render below()}{/if}
	{#if actions}<footer>{@render actions()}</footer>{/if}
</article>

<style>
	.card {
		display: grid;
		gap: 18px;
		padding: 26px 28px;
		background: var(--dx-pane-solid, var(--dx-pane));
	}
	.from {
		display: flex;
		align-items: center;
		gap: 12px;
		font-size: 14.5px;
	}
	.from strong {
		font-weight: 600;
	}
	.what {
		display: grid;
		gap: 4px;
	}
	.what p {
		margin: 0;
		font-size: 16px;
	}
	.note {
		margin: 0;
		padding: 14px 16px;
		border-radius: 12px;
		background: var(--dx-sunk);
		color: var(--dx-ink);
		font-size: 15px;
		line-height: 1.5;
	}
	.facts {
		margin: 0;
		font-size: 14px;
	}
	.modules {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	footer {
		display: flex;
		justify-content: flex-end;
		gap: 8px;
		padding-block-start: 6px;
	}
</style>
