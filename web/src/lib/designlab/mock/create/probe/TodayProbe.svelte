<script lang="ts">
	import Wrench from '@lucide/svelte/icons/wrench';
	import Button from '#lib/dx/Button.svelte';
	import Markdown from '#lib/components/Markdown.svelte';
	import ConfidenceRail from '#lib/components/study/ConfidenceRail.svelte';
	import TodayShell from '../../TodayShell.svelte';
	import { QUESTIONS } from './probe.ts';

	/**
	 * q21 today: Learn with tutor on Chain rule opens a tutor chat in the dock over the map; the tutor's probe is
	 * an `ask_learner` choice, drawn as dock/WidgetCard.svelte's open card (Pick one, keys 1–4, the confidence rail,
	 * Answer) under its opening line, and ChatView's "Waiting for your answer above".
	 */
	// an agent's inline math: \frac, not the display-size \dfrac the picked screens use
	const inline = (s: string) => s.replaceAll('\\dfrac', '\\frac');
	const q = { prompt: inline(QUESTIONS[3].prompt), choices: QUESTIONS[3].choices.map(inline) };
</script>

<TodayShell>
	{#snippet log()}
		<article class="msg">
			<p class="tool"><Wrench size={12} aria-hidden="true" /><span>unit_detail · Chain rule</span><time class="dx-label">14:02</time></p>
		</article>
		<article class="msg">
			<div class="agent"><Markdown text="Before I explain, let’s see what you already know. One quick question:" /></div>
			<form class="card open dx-pane" aria-label="Question from the agent">
				<p class="dx-label">Pick one</p>
				<div class="prompt"><Markdown text={q.prompt} /></div>
				<div class="choices" role="radiogroup" aria-label="Choices">
					{#each q.choices as c, i (i)}
						<span class="choice"><kbd>{i + 1}</kbd><Markdown text={c} inline /></span>
					{/each}
				</div>
				<ConfidenceRail keys={false} />
				<div class="actions">
					<span class="dx-hint">Ctrl Enter answers</span>
					<Button variant="secondary" disabled>Answer</Button>
				</div>
			</form>
		</article>
		<p class="working dx-label">Waiting for your answer above</p>
	{/snippet}
</TodayShell>

<style>
	/* dock/ChatView.svelte */
	.msg {
		display: grid;
		gap: 6px;
	}
	.agent {
		color: var(--dx-ink);
	}
	.tool {
		display: flex;
		align-items: center;
		gap: 8px;
		margin: 0;
		font-family: var(--dx-mono);
		font-size: 11.5px;
		color: var(--dx-ink-3);
	}
	.tool span {
		flex: 1;
		min-inline-size: 0;
	}
	.working {
		margin: 0;
	}

	/* dock/WidgetCard.svelte, open */
	.card {
		display: grid;
		gap: 12px;
		padding: 14px;
		margin-block: 6px;
	}
	.open {
		border-color: color-mix(in oklch, var(--dx-accent) 45%, var(--dx-line-2));
	}
	.card > p {
		margin: 0;
	}
	.prompt {
		font-size: 14.5px;
	}
	.choices {
		display: grid;
		gap: 4px;
	}
	.choice {
		display: flex;
		align-items: center;
		gap: 10px;
		min-block-size: var(--dx-tap);
		padding: 6px 10px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-sunk);
		font-size: 14px;
	}
	.actions {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
	}
</style>
