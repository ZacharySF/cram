<script lang="ts">
	import FastForward from '@lucide/svelte/icons/fast-forward';
	import Button from '#lib/dx/Button.svelte';
	import Markdown from '#lib/components/Markdown.svelte';
	import TodayShell from '../TodayShell.svelte';
	import { CHAT } from '../data.ts';
	import ModeChip from './live/ModeChip.svelte';

	/**
	 * q48 B: in the dock. The open tutor chat's head carries a tutor-mode chip, "Sparring · strict", with its menu open:
	 * the six types for this chat only (Sparring checked, Apprentice under the pointer) and how strict. Below, the
	 * tutor sparring as promised, one question at a time, and under its question a "Just tell me" escape.
	 */
	const LOG: { who: 'you' | 'tutor'; text: string }[] = [
		{ who: 'you', text: CHAT[0].text },
		{ who: 'tutor', text: 'You tell me first. If $t$ ticks forward a little, which variables carry that change into $f$?' },
		{ who: 'you', text: 'x and y, since both depend on t' },
		{ who: 'tutor', text: 'Both, yes. That’s the two terms. Now: if only $x$ moved, at what rate would $f$ change per unit of $t$?' }
	];
	const last = LOG.length - 1;
</script>

<TodayShell>
	{#snippet headEnd()}<ModeChip open hover="apprentice" />{/snippet}
	{#snippet log()}
		{#each LOG as m, i (i)}
			<article class="msg">
				{#if m.who === 'you'}
					<div class="you dx-pane"><p>{m.text}</p></div>
				{:else}
					<div class="agent"><Markdown text={m.text} /></div>
					{#if i === last}
						<div class="escape">
							<Button size="md">{#snippet icon()}<FastForward />{/snippet}Just tell me</Button>
							<span class="dx-hint">I’ll explain it, then ask one check.</span>
						</div>
					{/if}
				{/if}
			</article>
		{/each}
		<p class="waiting dx-label">Waiting for your answer · one question at a time</p>
	{/snippet}
</TodayShell>

<style>
	/* dock/ChatView.svelte */
	.msg {
		display: grid;
		gap: 8px;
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
	.escape {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.waiting {
		margin: 2px 0 0;
	}
</style>
