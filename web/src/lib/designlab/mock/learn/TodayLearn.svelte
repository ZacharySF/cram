<script lang="ts">
	import Wrench from '@lucide/svelte/icons/wrench';
	import Markdown from '#lib/components/Markdown.svelte';
	import TodayShell from '../TodayShell.svelte';
	import { CHAT } from '../data.ts';

	/**
	 * q46–q48 today: the course shell with the tutor dock open on "Chain rule, two paths". The tutor answers and asks
	 * its check the same way it would for anyone: no learning profile, no mode, nothing that says how it teaches you,
	 * only the course's question types and effort behind it.
	 */
	const CHECK_Q = 'Here it is. Let $z = x^2 y$ with $x = \\cos t$ and $y = \\sin t$. What is $\\frac{dz}{dt}$ at $t = 0$?';
</script>

<TodayShell>
	{#snippet log()}
		{#each CHAT as m, i (i)}
			<article class="msg">
				{#if m.who === 'you'}<div class="you dx-pane"><p>{m.text}</p></div>{:else}<div class="agent"><p>{m.text}</p></div>{/if}
			</article>
		{/each}
		<article class="msg">
			<p class="tool"><Wrench size={12} aria-hidden="true" /><span>unit_detail · Chain rule</span><time class="dx-label">14:06</time></p>
		</article>
		<article class="msg">
			<div class="agent"><Markdown text={CHECK_Q} /></div>
		</article>
	{/snippet}
</TodayShell>

<style>
	/* dock/ChatView.svelte */
	.msg {
		display: grid;
		gap: 6px;
	}
	.msg p {
		margin: 0;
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
	.tool {
		display: flex;
		align-items: center;
		gap: 8px;
		font-family: var(--dx-mono);
		font-size: 11.5px;
		color: var(--dx-ink-3);
	}
	.tool span {
		flex: 1;
		min-inline-size: 0;
	}
</style>
