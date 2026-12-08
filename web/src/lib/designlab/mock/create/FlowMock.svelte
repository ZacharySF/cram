<script lang="ts">
	import FlowQ9 from './flow/FlowQ9.svelte';
	import FlowQ10 from './flow/FlowQ10.svelte';
	import FlowQ11 from './flow/FlowQ11.svelte';
	import TodayCreate from './flow/TodayCreate.svelte';

	/**
	 * Make a course, q9–q11. Today is CRAM's one-screen New course: on first run (q9, and q10 with files dropped and
	 * a link typed into the steer, the only place a link can go today) and as the sheet over Home (q11, by weekday).
	 * The letters draw in the picked direction (flow/).
	 */
	let { q, k }: { q: string; k: string } = $props();
	const FILES = [
		{ name: 'Lecture 7 slides.pdf', size: '2.4 MB', kind: 'slides' },
		{ name: 'Notes p.12.jpg', size: '3.1 MB', kind: 'notes' },
		{ name: 'Syllabus.docx', size: '48 KB', kind: 'syllabus' }
	];
	const letter = $derived(k as 'A' | 'B' | 'C');
</script>

{#if k === 'today'}
	{#if q === 'q9'}
		<TodayCreate where="first" />
	{:else if q === 'q10'}
		<TodayCreate where="first" files={FILES} instructions="Also use this: khanacademy.org/math/multivariable-calculus … multivariable-chain-rule" />
	{:else}
		<TodayCreate where="sheet" byWeekday />
	{/if}
{:else if q === 'q9'}
	<FlowQ9 k={letter} />
{:else if q === 'q10'}
	<FlowQ10 k={letter} />
{:else}
	<FlowQ11 k={letter} />
{/if}
