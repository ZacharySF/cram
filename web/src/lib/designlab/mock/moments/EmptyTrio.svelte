<script lang="ts">
	import Plus from '@lucide/svelte/icons/plus';
	import UserPlus from '@lucide/svelte/icons/user-plus';
	import ListChecks from '@lucide/svelte/icons/list-checks';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import PkFrame from '../picked/PkFrame.svelte';
	import PkButton from '../picked/PkButton.svelte';
	import DitherArt, { type Art } from './DitherArt.svelte';

	/**
	 * q35 A–C: the same three empty places side by side (Home with no courses, a course's Quizzes with none, Friends
	 * with nobody), each drawn one way. A: a small dithered drawing, one friendly line, one button. B: words and a
	 * button, centred, nothing else. C: a ready-made sample to poke at, with making your own as the quieter way.
	 */
	let { k }: { k: 'A' | 'B' | 'C' } = $props();

	type Place = {
		id: 'courses' | 'quizzes' | 'friends';
		caption: string;
		where: string;
		art: Art;
		line: string;
		title: string;
		words: string;
		action: string;
		icon: typeof Plus;
	};
	const PLACES: Place[] = [
		{
			id: 'courses',
			caption: 'No courses',
			where: 'Home',
			art: 'books',
			line: 'Nothing to study yet. Let’s make your first course.',
			title: 'No courses yet',
			words: 'Drop in a syllabus and omp builds the rest.',
			action: 'Make a course',
			icon: Plus
		},
		{
			id: 'quizzes',
			caption: 'No quizzes',
			where: 'MATH 251 · Quizzes',
			art: 'quiz',
			line: 'No quizzes yet. Try one on what you’ve learned.',
			title: 'No quizzes yet',
			words: 'Finish a unit and its checkpoint shows up here.',
			action: 'Make a practice quiz',
			icon: ListChecks
		},
		{
			id: 'friends',
			caption: 'No friends',
			where: 'Friends',
			art: 'friends',
			line: 'Studying is easier with company.',
			title: 'No friends yet',
			words: 'Add a classmate to swap courses and see who’s studying.',
			action: 'Add a friend',
			icon: UserPlus
		}
	];
	const DEMO_UNITS = [
		{ x: 18, y: 30, on: 2 },
		{ x: 18, y: 86, on: 2 },
		{ x: 104, y: 58, on: 1 },
		{ x: 190, y: 30, on: 0 },
		{ x: 190, y: 86, on: 0 }
	];
</script>

<PkFrame>
	<div class="trio">
		{#each PLACES as p (p.id)}
			<section class="col">
				<p class="caption pk-label">{p.caption}</p>
				<div class="panel pk-pane">
					<header class="where">
						{#if p.id === 'courses'}<span class="pk-word">cram<span class="bang">!</span></span>{:else}<span class="pk-h3">{p.where}</span>{/if}
					</header>
					<div class="empty" class:sample={k === 'C'}>
						{#if k === 'A'}
							<DitherArt kind={p.art} w={252} />
							<p class="line">{p.line}</p>
							<PkButton variant="primary" size="lg" icon={p.icon}>{p.action}</PkButton>
						{:else if k === 'B'}
							<h2 class="pk-h2">{p.title}</h2>
							<p class="pk-soft words">{p.words}</p>
							<PkButton variant="primary" size="lg">{p.action}</PkButton>
						{:else}
							<h2 class="pk-h2">{p.title}</h2>
							{#if p.id === 'courses'}
								<div class="demo pk-sunk">
									<div class="mini" aria-hidden="true">
										<svg viewBox="0 0 260 132">
											<path d="M78 46 C92 46 92 74 104 74 M78 102 C92 102 92 74 104 74 M164 74 C176 74 176 46 190 46 M164 74 C176 74 176 102 190 102" />
										</svg>
										{#each DEMO_UNITS as u, i (i)}<i class="unit t{u.on}" style:left={`${u.x}px`} style:top={`${u.y}px`}></i>{/each}
									</div>
									<div class="demo-meta">
										<span class="pk-chip">Demo</span>
										<strong>Intro to Statistics</strong>
										<span class="pk-soft">5 units, cards and a quiz, ready to poke at</span>
									</div>
								</div>
								<PkButton variant="primary" size="lg" icon={Sparkles}>Try a demo course</PkButton>
								<PkButton variant="quiet">Make my own</PkButton>
							{:else if p.id === 'quizzes'}
								<div class="demo pk-sunk q">
									<span class="pk-chip">Sample · 3 questions</span>
									<p class="ask">If z = f(x, y) with x = x(t) and y = y(t), what is dz/dt?</p>
									<ol>
										<li class="pick">∂f/∂x · dx/dt + ∂f/∂y · dy/dt</li>
										<li>∂f/∂x + ∂f/∂y</li>
									</ol>
								</div>
								<PkButton variant="primary" size="lg" icon={Sparkles}>Try a sample quiz</PkButton>
								<PkButton variant="quiet">Make a practice quiz</PkButton>
							{:else}
								<div class="demo pk-sunk f">
									<span class="face">DS</span>
									<div class="demo-meta">
										<strong>Demo Student</strong>
										<span class="pk-soft">Shares 2 courses · 6-day streak</span>
									</div>
									<span class="pk-chip">Demo</span>
								</div>
								<PkButton variant="primary" size="lg" icon={Sparkles}>Look at a demo friend</PkButton>
								<PkButton variant="quiet">Add a friend</PkButton>
							{/if}
						{/if}
					</div>
				</div>
			</section>
		{/each}
	</div>
</PkFrame>

<style>
	.trio {
		block-size: 100%;
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 24px;
		padding: 36px 44px 44px;
	}
	.col {
		display: grid;
		grid-template-rows: auto minmax(0, 1fr);
		gap: 10px;
		min-inline-size: 0;
	}
	.caption {
		margin: 0;
		font-size: 14px;
		color: var(--dx-ink-2);
	}
	.panel {
		display: grid;
		grid-template-rows: auto minmax(0, 1fr);
	}
	.where {
		display: flex;
		align-items: center;
		min-block-size: 56px;
		padding: 0 20px;
		border-block-end: 1px solid var(--dx-line);
	}
	.where .pk-word {
		font-size: 22px;
	}
	.empty {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 18px;
		padding: 32px 36px 72px;
		text-align: center;
	}
	.empty.sample {
		gap: 14px;
	}
	.line {
		margin: 0 0 4px;
		max-inline-size: 26ch;
		font-size: 16px;
		line-height: 1.45;
	}
	.words {
		margin: -8px 0 6px;
		max-inline-size: 28ch;
	}
	.sample .pk-h2 {
		margin-block-end: 4px;
	}

	/* C's samples */
	.demo {
		align-self: stretch;
		display: grid;
		gap: 12px;
		padding: 16px;
		margin-block-end: 8px;
		text-align: start;
	}
	.demo-meta {
		display: grid;
		justify-items: start;
		gap: 3px;
		font-size: 13.5px;
		line-height: 1.35;
	}
	.demo-meta strong {
		font-size: 15px;
		font-weight: 600;
	}
	.mini {
		position: relative;
		block-size: 132px;
		inline-size: 260px;
		justify-self: center;
	}
	.mini svg {
		position: absolute;
		inset: 0;
		inline-size: 100%;
		block-size: 100%;
		fill: none;
		stroke: var(--dx-line-3);
		stroke-width: 1.5;
	}
	.unit {
		position: absolute;
		inline-size: 60px;
		block-size: 32px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-pane);
	}
	.unit::after {
		content: '';
		position: absolute;
		inset: 12px auto auto 10px;
		inline-size: 28px;
		block-size: 5px;
		border-radius: 3px;
		background: var(--dx-line-2);
	}
	.unit.t2 {
		border-color: color-mix(in oklch, var(--dx-accent) 60%, transparent);
	}
	.unit.t2::after {
		background: var(--dx-accent);
	}
	.unit.t1::after {
		background: var(--dx-a2);
	}
	.q {
		justify-items: start;
	}
	.ask {
		margin: 0;
		font-size: 14.5px;
		line-height: 1.45;
	}
	ol {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 6px;
		justify-self: stretch;
	}
	ol li {
		padding: 8px 12px;
		border: 1px solid var(--dx-line-2);
		border-radius: 8px;
		font-size: 13.5px;
	}
	ol li.pick {
		border-color: var(--dx-accent);
		background: color-mix(in oklch, var(--dx-accent) 12%, transparent);
	}
	.f {
		grid-template-columns: auto minmax(0, 1fr) auto;
		align-items: center;
	}
	.face {
		display: inline-grid;
		place-items: center;
		inline-size: 44px;
		block-size: 44px;
		border-radius: 999px;
		background: color-mix(in srgb, var(--dx-a3) 34%, var(--dx-pane-solid));
		font: 600 16px / 1 var(--pk-ui);
	}
</style>
