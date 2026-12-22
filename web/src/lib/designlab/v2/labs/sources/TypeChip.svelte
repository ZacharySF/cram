<script lang="ts">
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import { KIND_LABEL, type Kind } from './data.ts';
	import type { Look } from './spec.ts';

	/** each type's own hue in the badges look: the book blue, the syllabus teal, past exams orange, the rest none */
	const HUE: Record<Kind, number | null> = { textbook: 255, syllabus: 185, pastExam: 55, other: null };

	/**
	 * A source's type, the chip that changes it: today's mono chip, tinted by type in the badges look, a plain word
	 * in the quiet look. `pick` shows the caret that says a click changes it.
	 */
	let { kind, look, pick = false }: { kind: Kind; look: Look; pick?: boolean } = $props();
	const hue = $derived(look === 'badges' ? HUE[kind] : null);
</script>

{#if look === 'quiet'}
	<span class="word">{KIND_LABEL[kind]}</span>
{:else}
	<button type="button" class="dx-chip type" class:tinted={hue !== null} style:--tone={hue === null ? undefined : `oklch(0.8 0.11 ${hue})`}>
		{#if hue !== null}<span class="dx-dot"></span>{/if}{KIND_LABEL[kind]}{#if pick}<ChevronDown />{/if}
	</button>
{/if}

<style>
	.type :global(svg) {
		inline-size: 11px;
		block-size: 11px;
		margin-inline-end: -2px;
		opacity: 0.7;
	}
	.tinted {
		background: color-mix(in oklch, var(--tone) 9%, var(--dx-sunk));
	}
	.word {
		font-size: 12.5px;
		color: var(--dx-ink-3);
	}
</style>
