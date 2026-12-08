<script lang="ts">
	import type { Snippet } from 'svelte';
	import PkButton from '../../picked/PkButton.svelte';
	import '../../picked/pk.css';
	import { ASK } from './ask.ts';

	/**
	 * PrimingPanel in the picked direction: today's square pane with Inter type (q2 D) and q3 D's pill controls.
	 * `end` sits at the head's right (A and C put the flag there); `caption` names a frame when C shows two;
	 * `children` is the question.
	 */
	let { caption, end, children }: { caption?: string; end?: Snippet; children: Snippet } = $props();
</script>

<aside class="panel pk" aria-label={ASK.title}>
	{#if caption}<p class="caption">{caption}</p>{/if}
	<header class="head">
		<div class="row">
			<h2 class="pk-h2">{ASK.title}</h2>
			<span class="more">{ASK.more}</span>
			<span class="grow"></span>
			{#if end}{@render end()}{/if}
		</div>
		<p class="pk-label scope">{ASK.scope}</p>
	</header>

	<div class="body">{@render children()}</div>

	<footer class="foot">
		<p class="line">{ASK.plan}</p>
		<div class="row">
			<PkButton>Good enough, plan with this</PkButton>
			<PkButton variant="quiet">Stop</PkButton>
		</div>
	</footer>
</aside>

<style>
	.panel {
		display: flex;
		flex-direction: column;
		block-size: 100%;
		background: var(--dx-pane-2);
		border-inline-start: 1px solid var(--dx-line-2);
	}
	.caption {
		margin: 0;
		padding: 9px 22px;
		border-block-end: 1px solid var(--dx-line);
		background: var(--dx-sunk);
		color: var(--dx-ink-2);
		font: 600 12.5px / 1.3 var(--pk-ui);
	}
	.head {
		display: grid;
		gap: 4px;
		padding: 18px 18px 14px 22px;
		border-block-end: 1px solid var(--dx-line);
	}
	.row {
		display: flex;
		align-items: center;
		gap: 10px 12px;
	}
	.grow {
		flex: 1;
	}
	.more {
		color: var(--dx-ink-3);
		font: 500 13px / 1 var(--pk-ui);
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	.scope {
		margin: 0;
	}
	.body {
		overflow: hidden;
		padding: 22px;
		display: grid;
		flex: 1;
		min-block-size: 0;
		gap: 16px;
		align-content: start;
	}
	.foot {
		display: grid;
		gap: 10px;
		padding: 14px 22px 16px;
		border-block-start: 1px solid var(--dx-line);
		background: var(--dx-pane-solid);
	}
	.line {
		margin: 0;
		font: 400 14px / 1.3 var(--pk-ui);
		font-variant-numeric: tabular-nums;
	}
	.foot .row {
		gap: 8px;
	}
</style>
