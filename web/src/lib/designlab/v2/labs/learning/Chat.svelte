<script lang="ts">
	/** A tiny tutor exchange for a diagram: lines starting with `>` are his, the rest the tutor's. */
	let { lines }: { lines: string[] } = $props();
</script>

<div class="chat">
	{#each lines as l, i (i)}
		{@const me = l.startsWith('>')}
		<p class:me>{me ? l.slice(1).trim() : l}</p>
	{/each}
</div>

<style>
	.chat {
		display: grid;
		gap: 6px;
		font: 13px/1.4 var(--dx-sans);
	}
	p {
		justify-self: start;
		max-inline-size: 88%;
		margin: 0;
		padding: 6px 10px;
		border-inline-start: 2px solid var(--dx-chat);
		background: var(--dx-pane-2);
		color: var(--dx-ink);
	}
	.me {
		justify-self: end;
		border-inline-start: 0;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r-sm);
		background: transparent;
		color: var(--dx-ink-2);
	}
</style>
