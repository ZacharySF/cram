<script lang="ts">
	import Plus from '@lucide/svelte/icons/plus';
	import Command from '@lucide/svelte/icons/command';
	import Import from '@lucide/svelte/icons/import';
	import Button from '#lib/dx/Button.svelte';
	import { cssVars } from '#lib/dx/theme.svelte.ts';
	import FieldFill from '../FieldFill.svelte';
	import { COURSES } from '../data.ts';
	import TodayCoursePane from './TodayCoursePane.svelte';

	/**
	 * CRAM's Home today, static (routes/+page.svelte with courses): the pixel CRAM mark, the palette icon, Import
	 * (quiet once there are courses) and New course, then the 1200px grid of course panes on the dithered field.
	 * The marks chips follow the fixture: MATH 251 is published, ECEN 214 came from Priya's link.
	 */
	const MARKS: Record<string, string[]> = { m251: ['shared'], e214: ['from Priya'] };
</script>

<div class="dx today" style={cssVars()}>
	<FieldFill />
	<main class="home">
		<header class="top">
			<h1 class="mark dx-pixel">CRAM</h1>
			<span class="grow"></span>
			<span class="dx-icon"><Command /></span>
			<Button variant="quiet">
				{#snippet icon()}<Import />{/snippet}
				Import
			</Button>
			<Button variant="secondary">
				{#snippet icon()}<Plus />{/snippet}
				New course
			</Button>
		</header>

		<section class="grid" aria-label="Your courses">
			{#each COURSES as c (c.id)}
				<TodayCoursePane course={c} marks={MARKS[c.id]} />
			{/each}
		</section>
	</main>
</div>

<style>
	.today {
		position: relative;
		overflow: hidden;
		background: var(--dx-ground);
	}
	.home {
		position: relative;
		z-index: 1;
		max-inline-size: 1200px;
		margin-inline: auto;
		padding: 18px 24px 64px;
		display: grid;
		align-content: start;
		gap: 22px;
	}
	.top {
		display: flex;
		align-items: center;
		gap: 10px;
		min-block-size: 44px;
	}
	.mark {
		font-size: 30px;
		line-height: 1;
		letter-spacing: 0.02em;
	}
	.grow {
		flex: 1;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
		gap: var(--dx-gap);
	}
</style>
