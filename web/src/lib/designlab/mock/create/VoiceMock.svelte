<script lang="ts">
	import TodayCreate from './flow/TodayCreate.svelte';
	import VoiceA from './voice/VoiceA.svelte';
	import VoiceB from './voice/VoiceB.svelte';
	import VoiceC from './voice/VoiceC.svelte';

	/**
	 * q23, talking a course into being. Today there is no voice: Home with the New course sheet, typing only (FlowLab's
	 * static redraw of NewCourse.svelte). The letters draw in the picked direction (voice/).
	 */
	let { k = '' }: { k?: string } = $props();
</script>

{#if k === 'today'}
	<TodayCreate where="sheet" />
{:else if k === 'A'}
	<VoiceA />
{:else if k === 'B'}
	<VoiceB />
{:else if k === 'C'}
	<VoiceC />
{/if}
