<script lang="ts">
	import Markdown from '#lib/components/Markdown.svelte';
	import TodayShell from '../TodayShell.svelte';
	import TuneCard from './live/TuneCard.svelte';

	/**
	 * q48 C: self-tuning. The end of a tutor session in the dock: Maya's last answer, the level she earned, a "Session
	 * done" rule, then the tutor's one question about its own teaching as a small raised card, answered "Yes, show me
	 * sooner", with the dial that moved (How a new idea starts, 82 → 68) and Undo.
	 */
	const LOG: { who: 'you' | 'tutor'; text: string }[] = [
		{ who: 'tutor', text: 'Last one, no hints: $z = x^2 y$ with $x = \\cos t$, $y = \\sin t$. What is $\\frac{dz}{dt}$ at $t = 0$?' },
		{ who: 'you', text: '$2xy(-\\sin t) + x^2\\cos t$, so at $t = 0$ it’s $1$' },
		{ who: 'tutor', text: 'Right, first try. That’s the second proof, so **Chain rule** moves up to Solid.' }
	];
</script>

<TodayShell>
	{#snippet log()}
		{#each LOG as m, i (i)}
			<article class="msg">
				{#if m.who === 'you'}
					<div class="you dx-pane"><Markdown text={m.text} inline /></div>
				{:else}
					<div class="agent"><Markdown text={m.text} /></div>
				{/if}
			</article>
		{/each}
		<p class="done dx-label"><span>Session done · 24 min · 5 of 6 on the first try</span></p>
		<article class="msg"><TuneCard /></article>
	{/snippet}
</TodayShell>

<style>
	/* dock/ChatView.svelte */
	.msg {
		display: grid;
		gap: 6px;
	}
	.you {
		padding: 8px 12px;
		background: var(--dx-sunk);
		color: var(--dx-ink-2);
		margin-inline-start: 12%;
	}
	.agent {
		color: var(--dx-ink);
	}
	.agent :global(p) {
		margin: 0;
	}
	.done {
		display: flex;
		align-items: center;
		gap: 10px;
		margin: 4px 0 0;
	}
	.done::before,
	.done::after {
		content: '';
		flex: 1;
		block-size: 1px;
		background: var(--dx-line-2);
	}
</style>
