<script lang="ts">
	import Plus from '@lucide/svelte/icons/plus';
	import Import from '@lucide/svelte/icons/import';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import PkFrame from '../picked/PkFrame.svelte';
	import PkButton from '../picked/PkButton.svelte';
	import PkTop from '../people/accounts/PkTop.svelte';
	import PkHomePane from '../people/accounts/PkHomePane.svelte';
	import { COURSES } from '../data.ts';
	import { LIBRARY, SCHOOL } from './data.ts';
	import MadeCard from './MadeCard.svelte';

	/**
	 * q39 C: home as it is (your course panes), then "Popular in your classes": a row of public courses from your school
	 * in the classes you study, most taken first.
	 */
	const MARKS: Record<string, string[]> = { m251: ['shared'], e214: ['from Priya'] };
	const mine = new Set(COURSES.map((c) => c.code));
	const popular = LIBRARY.filter((c) => mine.has(c.code))
		.sort((a, b) => b.takers - a.takers)
		.slice(0, 4);
</script>

<PkFrame>
	<div class="page">
		<PkTop nav={false}>
			<PkButton variant="quiet" icon={Import}>Import</PkButton>
			<PkButton icon={Plus}>New course</PkButton>
		</PkTop>

		<section class="courses">
			{#each COURSES as c (c.id)}<PkHomePane course={c} marks={MARKS[c.id]} />{/each}
		</section>

		<section class="popular">
			<div class="line">
				<div class="words">
					<h2 class="pk-h2">Popular in your classes</h2>
					<span class="pk-faint">Made by people at {SCHOOL} for {[...mine].join(', ')}</span>
				</div>
				<PkButton variant="quiet">See all<ArrowRight /></PkButton>
			</div>
			<div class="row">
				{#each popular as c (c.id)}<MadeCard {c} />{/each}
			</div>
		</section>
	</div>
</PkFrame>

<style>
	.page {
		max-inline-size: 1200px;
		margin-inline: auto;
		padding: 18px 24px 48px;
		display: grid;
		align-content: start;
		gap: 28px;
	}
	.courses {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
		gap: var(--dx-gap);
		padding-block-start: 20px;
	}
	.popular {
		display: grid;
		gap: 14px;
		padding-block-start: 16px;
	}
	.line {
		display: flex;
		align-items: end;
		justify-content: space-between;
	}
	.words {
		display: grid;
		gap: 4px;
		font-size: 14px;
	}
	.row {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: var(--dx-gap);
	}
</style>
