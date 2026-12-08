<script lang="ts">
	import type { Snippet } from 'svelte';
	import Plus from '@lucide/svelte/icons/plus';
	import PkFrame from '../picked/PkFrame.svelte';
	import PkButton from '../picked/PkButton.svelte';
	import PkTop from '../people/accounts/PkTop.svelte';
	import PkHomePane from '../people/accounts/PkHomePane.svelte';
	import { COURSES, type MockCourse } from '../data.ts';

	/**
	 * Home with courses in the picked look: the app's top row (`top` draws extra items before New course) and the
	 * course panes. `today` swaps each pane's marks for one small accent "today" chip.
	 */
	let {
		courses = COURSES,
		today = false,
		top
	}: { courses?: MockCourse[]; today?: boolean; top?: Snippet } = $props();
	const MARKS: Record<string, string[]> = { m251: ['shared'], e214: ['from Priya'] };
</script>

<PkFrame>
	<main class="home">
		<PkTop on="courses">
			{#if top}{@render top()}{/if}
			<PkButton icon={Plus}>New course</PkButton>
		</PkTop>
		<section class="grid" class:today>
			{#each courses as c (c.id)}
				<PkHomePane course={c} marks={today ? ['today'] : MARKS[c.id]} />
			{/each}
		</section>
	</main>
</PkFrame>

<style>
	.home {
		max-inline-size: 1200px;
		margin-inline: auto;
		padding: 18px 24px 64px;
		display: grid;
		align-content: start;
		gap: 22px;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 6px;
	}
	.today :global(.pk-chip) {
		--tone: var(--dx-accent);
		border-style: solid;
		background: color-mix(in oklch, var(--dx-accent) 12%, transparent);
		font-weight: 600;
	}
</style>
