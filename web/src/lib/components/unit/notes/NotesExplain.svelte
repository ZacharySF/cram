<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import X from '@lucide/svelte/icons/x';
	import Button from '#lib/dx/Button.svelte';
	import Markdown from '#lib/components/Markdown.svelte';
	import { api } from '#lib/api/client.ts';
	import { message } from '#lib/api/events.svelte.ts';
	import type { ExplainResult } from '#lib/api/bindings.ts';
	import { linkCitations, type Form } from '../notes.ts';

	/**
	 * Explain it back: a question and the key points a good answer has. In Interactive notes he answers in his own words
	 * and Check has a grader say which key points he covered (`explainBack`); the points stay hidden until then, or until
	 * he asks to see them.
	 */
	let {
		prompt,
		points,
		form,
		courseId,
		unitId
	}: { prompt: string; points: string[]; form: Form; courseId: string; unitId: string } = $props();

	let answer = $state('');
	let busy = $state(false);
	let error = $state('');
	let result = $state<ExplainResult | null>(null);
	let peeked = $state(false);
	const got = $derived(result?.covered.filter(Boolean).length ?? 0);
	const md = (s: string) => linkCitations(s, courseId);

	async function check() {
		if (!answer.trim()) return;
		busy = true;
		error = '';
		try {
			result = await api.explainBack(unitId, { prompt, points, answer });
		} catch (e) {
			error = message(e);
		} finally {
			busy = false;
		}
	}
</script>

<div class="box">
	<span class="dx-label">Explain it back</span>
	<div class="prompt"><Markdown text={md(prompt)} /></div>
	{#if form === 'interactive'}
		<textarea
			class="dx-textarea"
			rows="3"
			bind:value={answer}
			placeholder="In your own words"
			aria-label="Your explanation"
			onkeydown={(e) => {
				if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) void check();
			}}
		></textarea>
		<div class="row">
			<Button {busy} disabled={!answer.trim()} onclick={check}>Check</Button>
			{#if !result && !peeked}<Button variant="quiet" onclick={() => (peeked = true)}>Show key points</Button>{/if}
			{#if result}
				<span class="score" class:all={got === points.length} role="status">{got} of {points.length} key points</span>
			{/if}
		</div>
		{#if error}<p class="dx-error">{error}</p>{/if}
	{/if}
	{#if form !== 'interactive' || result || peeked}
		{#if form !== 'interactive' || !result}<span class="dx-label">Key points</span>{/if}
		<ul class:marked={!!result}>
			{#each points as s, k (k)}
				{@const hit = result?.covered[k]}
				<li class:hit={hit === true} class:miss={hit === false}>
					{#if result}
						<span class="mark" aria-label={hit ? 'Covered' : 'Missed'}>
							{#if hit}<Check size={14} />{:else}<X size={14} />{/if}
						</span>
					{/if}
					<span><Markdown text={md(s)} inline /></span>
				</li>
			{/each}
		</ul>
		{#if result?.feedback}<p class="feedback">{result.feedback}</p>{/if}
	{/if}
</div>

<style>
	.box {
		display: grid;
		gap: 8px;
		padding: 14px 16px;
		border: 1px solid var(--dx-line-2);
	}
	.prompt :global(p) {
		margin: 0 0 8px;
	}
	.prompt :global(p:last-child) {
		margin-block-end: 0;
	}
	.row {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	ul {
		display: grid;
		gap: 4px;
		margin: 0;
		padding-inline-start: 22px;
	}
	ul.marked {
		padding-inline-start: 0;
		list-style: none;
	}
	li {
		display: flex;
		gap: 8px;
		align-items: baseline;
	}
	ul:not(.marked) li {
		display: list-item;
	}
	.mark {
		display: inline-flex;
		flex: none;
		transform: translateY(2px);
	}
	.hit .mark {
		color: oklch(0.8 0.13 var(--dx-right-h));
	}
	.miss .mark {
		color: oklch(0.72 0.16 var(--dx-wrong-h));
	}
	.miss {
		color: var(--dx-ink-2);
	}
	.score {
		font-size: 13px;
		font-weight: 600;
		color: var(--dx-ink-2);
	}
	.score.all {
		color: oklch(0.8 0.13 var(--dx-right-h));
	}
	.feedback {
		margin: 0;
		font-size: 14px;
		color: var(--dx-ink-2);
	}
</style>
