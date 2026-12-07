<script lang="ts">
	/**
	 * The learner's "think out loud" field: a left rail and italic, quieter than the answer (learnharness's rule:
	 * learner thinking has a rail, agent text has none). Read-only shows what was written.
	 */
	let {
		value = $bindable(''),
		readonly = false,
		label = 'Your thinking',
		placeholder = 'Think out loud: what are you weighing? (optional)'
	}: { value?: string; readonly?: boolean; label?: string; placeholder?: string } = $props();
</script>

<div class="thinking">
	<span class="dx-label">{label}</span>
	{#if readonly}
		<p class="body">{value}</p>
	{:else}
		<textarea bind:value rows="2" {placeholder} aria-label={label}></textarea>
	{/if}
</div>

<style>
	.thinking {
		display: grid;
		gap: 4px;
		padding-inline-start: 14px;
		border-inline-start: 1px solid var(--dx-line-3);
	}
	.body,
	textarea {
		margin: 0;
		font-family: var(--dx-sans);
		font-size: 14.5px;
		font-style: italic;
		line-height: 1.5;
		color: color-mix(in oklch, var(--dx-ink) 62%, transparent);
		white-space: pre-wrap;
	}
	textarea {
		inline-size: 100%;
		background: transparent;
		border: 0;
		border-block-end: 1px solid var(--dx-line);
		padding: 2px 0 6px;
		resize: vertical;
		outline: none;
		min-block-size: 44px;
	}
	textarea:focus {
		border-block-end-color: var(--dx-accent);
	}
	textarea::placeholder {
		color: var(--dx-ink-3);
	}
</style>
