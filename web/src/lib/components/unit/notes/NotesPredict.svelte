<script lang="ts">
	import Button from '#lib/dx/Button.svelte';
	import Markdown from '#lib/components/Markdown.svelte';
	import { linkCitations, type Form } from '../notes.ts';
	import { sameOutput } from './blocks.ts';

	/**
	 * Predict the output: a short program and what it prints. In Interactive notes the output waits: he types what he
	 * thinks prints, and Reveal shows it, the why, and whether he was right (`sameOutput`, no AI).
	 */
	let { lang, code, output, why, form, courseId }: { lang: string; code: string; output: string; why: string; form: Form; courseId: string } =
		$props();

	let guess = $state('');
	let revealed = $state(false);
	const open = $derived(form !== 'interactive' || revealed);
	const right = $derived(form === 'interactive' && revealed && guess.trim() ? sameOutput(guess, output) : null);
	const rows = $derived(Math.min(6, Math.max(2, output.split('\n').length)));
	const fenced = $derived(`\`\`\`${lang}\n${code}\n\`\`\``);
	const md = (s: string) => linkCitations(s, courseId);

	function again() {
		guess = '';
		revealed = false;
	}
</script>

<div class="box">
	<span class="dx-label">Predict the output</span>
	<Markdown text={fenced} />
	{#if !open}
		<textarea
			class="dx-textarea dx-code"
			{rows}
			bind:value={guess}
			placeholder="What prints?"
			aria-label="What prints?"
			spellcheck="false"
			onkeydown={(e) => {
				if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) revealed = true;
			}}
		></textarea>
		<div class="row"><Button onclick={() => (revealed = true)}>Reveal</Button></div>
	{:else}
		{#if right !== null}
			<p class="verdict" class:right role="status">{right ? 'Right.' : 'Not quite. You said:'}</p>
			{#if !right}<pre class="out mine">{guess}</pre>{/if}
		{/if}
		<span class="dx-label">Output</span>
		<pre class="out">{output}</pre>
		{#if why}<div class="why"><Markdown text={md(why)} /></div>{/if}
		{#if form === 'interactive'}<div class="row"><Button variant="quiet" onclick={again}>Try again</Button></div>{/if}
	{/if}
</div>

<style>
	.box {
		display: grid;
		gap: 8px;
		padding: 14px 16px;
		border: 1px solid var(--dx-line-2);
	}
	.out {
		margin: 0;
		padding: 8px 12px;
		background: var(--dx-sunk);
		font: 13px var(--dx-mono);
		white-space: pre-wrap;
	}
	.mine {
		color: var(--dx-ink-3);
		text-decoration: line-through;
		text-decoration-color: oklch(0.72 0.16 var(--dx-wrong-h) / 0.7);
	}
	.verdict {
		margin: 0;
		font-weight: 600;
		color: oklch(0.72 0.16 var(--dx-wrong-h));
	}
	.verdict.right {
		color: oklch(0.8 0.13 var(--dx-right-h));
	}
	.why {
		font-size: 14px;
		color: var(--dx-ink-2);
	}
	.why :global(p) {
		margin: 0 0 8px;
	}
	.why :global(p:last-child) {
		margin-block-end: 0;
	}
	.row {
		display: flex;
		gap: 8px;
	}
</style>
