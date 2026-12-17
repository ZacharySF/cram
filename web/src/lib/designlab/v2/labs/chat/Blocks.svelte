<script lang="ts" module>
	export type BlocksV = 'today' | 'labelled' | 'rules' | 'plate' | 'numbered' | 'bleed' | 'terminal' | 'tools';
</script>

<script lang="ts">
	import Copy from '@lucide/svelte/icons/copy';
	import MessageSquare from '@lucide/svelte/icons/message-square';
	import { CHAIN_RULE, CODE } from './data.ts';

	/** A display equation and a code block inside a reply, in style `v`. */
	let { v = 'today', lead = true }: { v?: BlocksV; lead?: boolean } = $props();
</script>

<div class="blocks {v}">
	{#if lead}<p>The rule, for a function inside another:</p>{/if}
	<figure class="math">
		{#if v === 'labelled'}<figcaption>Chain rule</figcaption>{:else if v === 'terminal'}<figcaption class="px">Rule</figcaption>{/if}
		<!-- eslint-disable-next-line svelte/no-at-html-tags -->
		<div class="tex">{@html CHAIN_RULE}</div>
		{#if v === 'numbered'}<span class="no">(1)</span>{/if}
	</figure>
	{#if v === 'tools'}<div class="acts"><span><Copy size={11} /> Copy</span><span><MessageSquare size={11} /> Ask about this</span></div>{/if}
	{#if lead}<p>And in C++, a reference lets a function change x:</p>{/if}
	<figure class="code">
		{#if v === 'labelled'}<figcaption><span>C++</span><span class="copy"><Copy size={11} /> Copy</span></figcaption>{:else if v === 'terminal'}<figcaption><span>twice.cpp</span></figcaption>{/if}
		<pre>{#each CODE as line, i (i)}<span class="ln">{#if v === 'plate'}<i>{i + 1}</i>{/if}{#each line as [k, s], j (j)}<span class={k}>{s}</span>{/each}
</span>{/each}</pre>
	</figure>
	{#if v === 'tools'}<div class="acts"><span><Copy size={11} /> Copy</span><span><MessageSquare size={11} /> Ask about this</span></div>{/if}
</div>

<style>
	.blocks {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 10px;
	}
	figure {
		position: relative;
		margin: 0;
		min-inline-size: 0;
	}
	figcaption {
		display: flex;
		justify-content: space-between;
		font: 11px/1.4 var(--dx-mono);
		color: var(--dx-ink-3);
	}
	.tex :global(.katex-display) {
		margin: 0;
	}
	.tex :global(.katex) {
		font-size: 1.12em;
	}
	pre {
		margin: 0;
		padding: 9px 12px;
		font: 12.5px/1.55 var(--dx-mono);
		color: var(--dx-ink);
		overflow: hidden;
	}
	.ln i {
		display: inline-block;
		inline-size: 22px;
		font-style: normal;
		color: var(--dx-ink-3);
		opacity: 0.6;
	}
	.t {
		color: var(--dx-a3);
	}
	.f {
		color: var(--dx-accent-ink);
	}
	.n {
		color: var(--dx-a2);
	}
	.c {
		color: var(--dx-ink-3);
	}

	/* today: maths centred, code in a sunk box */
	.today .code,
	.tools .code {
		background: var(--dx-sunk);
		border: 1px solid var(--dx-line);
	}
	.labelled figure {
		background: var(--dx-pane-2);
		border: 1px solid var(--dx-line-2);
	}
	.labelled .math {
		padding: 6px 10px 10px;
	}
	.labelled .code figcaption {
		padding: 5px 10px;
		border-block-end: 1px solid var(--dx-line);
	}
	.copy {
		display: inline-flex;
		align-items: center;
		gap: 4px;
	}
	.rules figure {
		border-inline-start: 2px solid var(--dx-accent);
		padding-inline-start: 10px;
	}
	.rules .code {
		border-color: var(--dx-chat);
	}
	.rules pre {
		padding-inline: 0;
	}
	.plate .math {
		isolation: isolate;
		padding: 10px;
	}
	.plate .math::before {
		content: '';
		position: absolute;
		z-index: -1;
		inset: 0;
		background: var(--dx-accent);
		mask: var(--d2) 0 0 / 4px 4px;
		opacity: 0.55;
	}
	.plate .code {
		background: var(--dx-sunk);
		border: 1px solid var(--dx-line);
	}
	.plate pre {
		padding-inline-start: 6px;
	}
	.numbered .math {
		display: flex;
		align-items: center;
	}
	.numbered .tex {
		flex: 1;
	}
	.numbered .tex :global(.katex-display > .katex) {
		text-align: start;
	}
	.no {
		font: 12px var(--dx-mono);
		color: var(--dx-ink-3);
	}
	.numbered .code {
		border-inline-start: 1px solid var(--dx-line-3);
	}
	.bleed figure {
		margin-inline: -16px;
		padding: 8px 16px;
		background: var(--dx-sunk);
		border-block: 1px solid var(--dx-line);
	}
	.bleed pre {
		padding-inline: 0;
	}
	.terminal .math {
		padding: 8px 10px 10px;
		border: 1px solid color-mix(in oklch, var(--dx-accent) 45%, var(--dx-line-2));
	}
	.px {
		font: 12px/1.2 var(--dx-pixel);
		color: var(--dx-accent-ink);
	}
	.terminal .code {
		background: oklch(0.04 0 0);
		border: 1px solid var(--dx-line-2);
	}
	.terminal .code figcaption {
		padding: 4px 12px;
		background: var(--dx-pane-2);
		border-block-end: 1px solid var(--dx-line);
	}
	.acts {
		display: flex;
		gap: 12px;
		margin-block-start: -6px;
		font: 11px/1.4 var(--dx-mono);
		color: var(--dx-ink-3);
	}
	.acts span {
		display: inline-flex;
		align-items: center;
		gap: 4px;
	}
</style>
