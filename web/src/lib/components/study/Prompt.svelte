<script lang="ts">
	import Markdown from '#lib/components/Markdown.svelte';

	/**
	 * A card's question as a terminal prompt: mono type, a `>` in the accent before it and a blinking block cursor
	 * after its last line of words (steady when motion is reduced: the app's root stops every animation). Its size is
	 * the parent's.
	 */
	let { text }: { text: string } = $props();
</script>

<div class="prompt"><Markdown {text} /></div>

<style>
	.prompt {
		font-family: var(--dx-mono);
		letter-spacing: -0.02em;
	}
	.prompt :global(.md > :first-child)::before {
		content: '> ';
		color: var(--dx-accent-ink);
	}
	.prompt :global(.md > p:last-child)::after {
		content: '';
		display: inline-block;
		inline-size: 0.55em;
		block-size: 1em;
		margin-inline-start: 0.2em;
		vertical-align: -0.12em;
		background: var(--dx-accent);
		animation: blink 1.1s steps(1) infinite;
	}
	@keyframes blink {
		50% {
			opacity: 0;
		}
	}
</style>
