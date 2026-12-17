<script lang="ts" module>
	export type AgentV = 'plain' | 'name' | 'rule' | 'glyph' | 'card' | 'wash' | 'pixel' | 'tight' | 'roomy';
	/** the space between turns that goes with each style */
	export const AGENT_GAP: Record<AgentV, number> = { plain: 18, name: 18, rule: 16, glyph: 16, card: 12, wash: 12, pixel: 20, tight: 10, roomy: 30 };
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';

	/** One reply from the guide or tutor, in style `v`. `head` shows only where the style gives replies a title. */
	let {
		v = 'plain',
		role = 'Guide',
		at = '11:04',
		head,
		children
	}: { v?: AgentV; role?: string; at?: string; head?: string; children: Snippet } = $props();

	const tone = $derived(role === 'Tutor' ? 'var(--dx-accent)' : 'var(--dx-a3)');
</script>

<article class="a {v}" style:--tone={tone}>
	{#if v === 'glyph'}<span class="g" aria-hidden="true">{role[0]}</span>{/if}
	<div class="body">
		{#if v === 'name'}<p class="who"><b>{role}</b> · {at}</p>{/if}
		{#if v === 'pixel' && head}<h3>{head}</h3>{/if}
		{@render children()}
	</div>
</article>

<style>
	.a {
		position: relative;
		color: var(--dx-ink);
	}
	.body {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 8px;
		min-inline-size: 0;
	}
	.who {
		font-family: var(--dx-mono);
		font-size: 11px;
		line-height: 1.2;
		color: var(--dx-ink-3);
	}
	.who b {
		font-weight: 500;
		color: var(--tone);
	}
	.rule {
		padding-inline-start: 12px;
		border-inline-start: 2px solid var(--tone);
	}
	.glyph {
		display: grid;
		grid-template-columns: 20px minmax(0, 1fr);
		gap: 11px;
	}
	.g {
		display: grid;
		place-items: center;
		inline-size: 20px;
		block-size: 20px;
		margin-block-start: 2px;
		background: var(--tone);
		color: var(--dx-ground);
		font: 13px/1 var(--dx-pixel);
	}
	.card {
		padding: 10px 13px;
		background: var(--dx-pane-2);
		border: 1px solid var(--dx-line);
	}
	.wash {
		padding: 9px 13px 9px 17px;
		background: color-mix(in oklch, var(--tone) 7%, transparent);
	}
	.wash::before {
		content: '';
		position: absolute;
		inset-block: 0;
		inset-inline-start: 0;
		inline-size: 6px;
		background: var(--tone);
		mask: var(--d8) 0 0 / 4px 4px;
	}
	h3 {
		margin: 0;
		font: 400 15px/1.2 var(--dx-pixel);
		color: var(--tone);
	}
	.tight {
		font-size: 14px;
		line-height: 1.45;
	}
	.tight .body {
		gap: 5px;
	}
	.roomy {
		font-size: 16.5px;
		line-height: 1.7;
	}
	.roomy .body {
		gap: 12px;
	}
</style>
