<script lang="ts" module>
	export type YouV = 'bubble' | 'fill' | 'dither' | 'rule' | 'label' | 'quote' | 'prompt' | 'tag' | 'band';
</script>

<script lang="ts">
	/** One message of yours, in style `v`. */
	let { v = 'bubble', text }: { v?: YouV; text: string } = $props();
</script>

<div class="y {v}">
	{#if v === 'label'}<p class="who">You</p>{/if}
	{#if v === 'prompt'}<span class="p" aria-hidden="true">›</span>{/if}
	<p class="t">{text}</p>
</div>

<style>
	.y {
		position: relative;
		isolation: isolate;
		justify-self: end;
		margin-inline-start: auto;
		max-inline-size: 80%;
		color: var(--dx-ink);
	}
	.bubble {
		padding: 8px 13px;
		border-radius: 12px 12px 3px 12px;
		background: color-mix(in oklab, var(--dx-chat) 18%, var(--dx-pane-2));
		border: 1px solid color-mix(in oklab, var(--dx-chat) 45%, transparent);
	}
	.fill {
		padding: 8px 13px;
		border-radius: var(--dx-r);
		background: var(--dx-chat);
		color: var(--dx-ground);
		font-weight: 500;
	}
	.dither {
		padding: 8px 13px 11px;
		border-radius: var(--dx-r);
		border: 1px solid color-mix(in oklab, var(--dx-chat) 55%, transparent);
		background: var(--dx-pane-2);
	}
	.dither::before,
	.dither::after {
		content: '';
		position: absolute;
		z-index: -1;
		inset: 0;
		background: var(--dx-chat);
		border-radius: inherit;
	}
	.dither::before {
		mask: var(--d2) 0 0 / 4px 4px;
		opacity: 0.8;
	}
	.dither::after {
		inset-block-start: auto;
		block-size: 5px;
		mask: var(--d8) 0 0 / 4px 4px;
	}
	.rule {
		padding: 2px 12px 2px 0;
		border-inline-end: 2px solid var(--dx-chat);
		text-align: end;
	}
	.label {
		justify-self: stretch;
		margin-inline-start: 0;
		max-inline-size: none;
		display: grid;
		gap: 3px;
	}
	.who {
		font: 500 11px/1.2 var(--dx-mono);
		color: var(--dx-chat-ink);
	}
	.quote {
		justify-self: stretch;
		margin-inline-start: 0;
		max-inline-size: none;
		padding: 7px 12px;
		border-inline-start: 3px solid var(--dx-chat);
		background: var(--dx-sunk);
		color: var(--dx-ink-2);
	}
	.prompt {
		justify-self: stretch;
		margin-inline-start: 0;
		max-inline-size: none;
		display: flex;
		gap: 9px;
		font-family: var(--dx-mono);
		font-size: 13.5px;
	}
	.p {
		color: var(--dx-chat-ink);
		font-weight: 600;
	}
	.tag {
		padding: 7px 12px;
		background: var(--dx-sunk);
		border: 1px solid var(--dx-line-2);
		border-block-start: 2px solid var(--dx-chat);
	}
	.band {
		justify-self: stretch;
		margin-inline-start: 0;
		max-inline-size: none;
		margin-inline: -16px;
		padding: 9px 16px;
		background: color-mix(in oklab, var(--dx-chat) 10%, transparent);
		border-block: 1px solid color-mix(in oklab, var(--dx-chat) 28%, transparent);
	}
</style>
