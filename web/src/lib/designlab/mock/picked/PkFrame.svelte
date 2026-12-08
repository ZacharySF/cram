<script lang="ts">
	import type { Snippet } from 'svelte';
	import { cssVars } from '#lib/dx/theme.svelte.ts';
	import FieldFill from '../FieldFill.svelte';
	import './pk.css';

	/**
	 * A screen in the round-1 direction (pk.css): today's palette and dithered field under `.dx.pk`.
	 * `field={false}` drops the field (e.g. a phone sheet drawn inside another frame).
	 */
	let { field = true, children }: { field?: boolean; children: Snippet } = $props();
</script>

<div class="dx pk" style={cssVars()}>
	{#if field}<FieldFill />{/if}
	<div class="pk-body">{@render children()}</div>
</div>
