<script lang="ts">
	import Button from '#lib/dx/Button.svelte';
	import Markdown from '#lib/components/Markdown.svelte';
	import { linkCitations, shownSteps, type Form, type Step } from './notes.ts';

	/** A worked example: the problem and its steps; in Interactive notes they come one at a time. */
	let { problem, steps, form, courseId }: { problem: string; steps: Step[]; form: Form; courseId: string } = $props();

	let revealed = $state<number | undefined>(undefined);
	const shown = $derived(shownSteps(form, revealed, steps.length));
	const md = (s: string) => linkCitations(s, courseId);
</script>

<div class="example">
	<span class="dx-label">Example</span>
	<div class="problem"><Markdown text={md(problem)} /></div>
	<ol class="steps">
		{#each steps.slice(0, shown) as s, i (i)}
			<li>
				<div class="work"><Markdown text={md(s.work)} /></div>
				{#if s.why}<div class="why"><Markdown text={md(s.why)} inline /></div>{/if}
			</li>
		{/each}
	</ol>
	{#if form === 'interactive'}
		<div class="row">
			{#if shown < steps.length}
				<Button onclick={() => (revealed = shown + 1)}>Next step</Button>
				<Button variant="quiet" onclick={() => (revealed = steps.length)}>Show all</Button>
				<span class="dx-faint count">{shown} of {steps.length}</span>
			{:else}
				<Button variant="quiet" onclick={() => (revealed = 1)}>Start over</Button>
			{/if}
		</div>
	{/if}
</div>

<style>
	.example {
		display: grid;
		gap: 8px;
		padding: 14px 16px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-sunk);
	}
	.problem {
		font-weight: 600;
	}
	.steps {
		display: grid;
		gap: 8px;
		margin: 0;
		padding-inline-start: 22px;
	}
	.steps li::marker {
		font: 11px var(--dx-mono);
		color: var(--dx-ink-3);
	}
	.work :global(p) {
		margin: 0;
	}
	.why {
		font-size: 13px;
		color: var(--dx-ink-3);
	}
	.row {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.count {
		font-size: 12px;
	}
</style>
