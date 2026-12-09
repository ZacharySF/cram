<script lang="ts">
	import Plus from '@lucide/svelte/icons/plus';
	import Command from '@lucide/svelte/icons/command';
	import Import from '@lucide/svelte/icons/import';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import PkFrame from '../picked/PkFrame.svelte';
	import PkButton from '../picked/PkButton.svelte';
	import { COURSES } from '../data.ts';
	import TodayCoursePane from './TodayCoursePane.svelte';

	/**
	 * q6 E: the chat-first home (C) in today's look. Today's header with the Fredoka "cram!" (q2 D), the question as a
	 * centred title, one big pill field with the centre dither and the accent primary, three dotted prompt chips, then
	 * today's square course panes (pixel titles, chips, recall meter) on the dithered field.
	 */
	const MARKS: Record<string, string[]> = { m251: ['shared'], e214: ['from Priya'] };
	const PROMPTS = ['Review everything due', 'Quiz me on chain rule', 'Plan my week before Exam 2'];
</script>

<PkFrame>
	<main class="home">
		<header class="top">
			<span class="pk-word mark">cram<span class="bang">!</span></span>
			<span class="grow"></span>
			<span class="dx-icon"><Command /></span>
			<PkButton variant="quiet" icon={Import}>Import</PkButton>
			<PkButton icon={Plus}>New course</PkButton>
		</header>

		<section class="ask">
			<h1 class="pk-title question">What are we studying today?</h1>
			<div class="field">
				<DitherFill ramp="center" from={-0.2} to={0.4} cell={3} colors={ink.sweep} opacity={0.4} />
				<span class="in">
					<Sparkles />
					<span class="hold">Ask the tutor, or pick a course…</span>
					<PkButton variant="primary" size="sm" icon={ArrowUp}>Ask</PkButton>
				</span>
			</div>
			<div class="prompts">
				{#each PROMPTS as p (p)}<span class="pk-chip"><span class="pk-dot"></span>{p}</span>{/each}
			</div>
		</section>

		<section class="courses" aria-label="Your courses">
			<span class="pk-label">Your courses</span>
			<div class="grid">
				{#each COURSES as c (c.id)}
					<TodayCoursePane course={c} marks={MARKS[c.id]} />
				{/each}
			</div>
		</section>
	</main>
</PkFrame>

<style>
	.home {
		max-inline-size: 1200px;
		block-size: 100%;
		margin-inline: auto;
		padding: 18px 24px 40px;
		display: grid;
		/* header, then the ask and the courses as one group, a little above centre */
		grid-template-rows: auto minmax(0, 0.8fr) auto auto minmax(0, 1fr);
	}
	.top {
		display: flex;
		align-items: center;
		gap: 10px;
		min-block-size: 44px;
	}
	.mark {
		font-size: 30px;
	}
	.grow {
		flex: 1;
	}
	.ask {
		grid-row: 3;
		display: flex;
		flex-direction: column;
		align-items: center;
	}
	.question {
		font-size: 40px;
		font-weight: 500;
		text-align: center;
	}
	.field {
		position: relative;
		isolation: isolate;
		overflow: hidden;
		inline-size: 720px;
		block-size: 60px;
		margin-block-start: 32px;
		border: 1px solid var(--dx-line-2);
		border-radius: 999px;
		background: var(--dx-sunk);
	}
	.in {
		position: relative;
		z-index: 1;
		display: flex;
		align-items: center;
		gap: 12px;
		block-size: 100%;
		padding: 0 14px 0 24px;
		color: var(--dx-ink-3);
		font-size: 16px;
	}
	.in > :global(svg) {
		inline-size: 18px;
		block-size: 18px;
		flex: none;
	}
	.hold {
		flex: 1;
	}
	.prompts {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 8px;
		margin-block-start: 18px;
	}
	.prompts .pk-chip {
		padding: 5px 14px;
		font-size: 13px;
	}
	.courses {
		grid-row: 4;
		display: grid;
		gap: 10px;
		margin-block-start: 80px;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: var(--dx-gap);
	}
</style>
