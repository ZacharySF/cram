<script lang="ts">
	import Markdown from '#lib/components/Markdown.svelte';

	/**
	 * Typed answers (a comfort setting): a choice question answered in a text box instead of by picking. The choices
	 * stay hidden (recall, not recognition) until "Show the choices", which lists them to read, never to click. The
	 * caller matches what was typed (typed.ts `matchTyped`) when it checks; Enter checks.
	 */
	let {
		choices,
		value = $bindable(''),
		disabled = false,
		autofocus = true,
		onenter
	}: { choices: readonly string[]; value?: string; disabled?: boolean; autofocus?: boolean; onenter?: () => void } = $props();

	let open = $state(false);
	let box = $state<HTMLInputElement>();
	$effect(() => {
		if (autofocus) box?.focus();
	});

	function key(e: KeyboardEvent) {
		if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
		e.preventDefault();
		e.stopPropagation();
		onenter?.();
	}
</script>

<div class="typed">
	<input class="dx-input" bind:this={box} bind:value {disabled} placeholder="Type the answer" aria-label="Your answer" autocomplete="off" spellcheck="false" onkeydown={key} />
	<button type="button" class="dx-link more" aria-expanded={open} onclick={() => (open = !open)}>{open ? 'Hide the choices' : 'Show the choices'}</button>
	{#if open}
		<ul class="choices" aria-label="The choices">
			{#each choices as c, i (i)}<li><Markdown text={c} inline /></li>{/each}
		</ul>
	{/if}
</div>

<style>
	.typed {
		display: grid;
		gap: 8px;
	}
	.dx-input {
		font-family: var(--dx-mono);
		font-size: 15px;
	}
	.more {
		justify-self: start;
		font-size: 12.5px;
	}
	.choices {
		display: grid;
		gap: 4px;
		margin: 0;
		padding: 8px 12px 8px 26px;
		border-inline-start: 1px solid var(--dx-line-2);
		color: var(--dx-ink-2);
		font-size: 14px;
	}
</style>
