<script lang="ts">
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Keyboard from '@lucide/svelte/icons/keyboard';
	import PkButton from '../../picked/PkButton.svelte';
	import FlowPage from '../flow/FlowPage.svelte';
	import HeardChip from './HeardChip.svelte';
	import Listening from './Listening.svelte';
	import MicButton from './MicButton.svelte';
	import Spoken from './Spoken.svelte';
	import Wave from './Wave.svelte';
	import { HEARD, SPOKEN, TOPICS } from './voice.ts';

	/**
	 * q23 A: the first step of the new course flow is the mic. Left, the big round mic mid-talk inside the dithered
	 * wave, “Listening… 0:23” and the words arriving; right, the chips omp lifts out as they come (topics opened,
	 * the exam being fixed, the last one still arriving), one Looks right.
	 */
	const chip = (id: string) => HEARD.find((h) => h.id === id)!;
</script>

<FlowPage title="Tell omp about this course" hint="Tap the mic and just talk: the class, the exam, what worries you. omp picks out the rest." width={1140} step={1} top={40}>
	<div class="a">
		<section class="talk pk-pane">
			<div class="stage">
				<div class="wave"><Wave energy={0.85} /></div>
				<MicButton size={112} state="live" />
			</div>
			<div class="status">
				<Listening size={16} />
				<span class="pk-faint">Tap to stop</span>
			</div>
			<p class="words"><Spoken pieces={SPOKEN} live /></p>
		</section>

		<aside class="heard pk-pane">
			<header>
				<h2 class="pk-h2">What omp heard</h2>
				<p class="pk-faint">Untick what’s wrong, tap a chip to fix it.</p>
			</header>
			<div class="chips">
				<HeardChip {...chip('course')} />
				<HeardChip label="Exam" value="Dec 20, 9 am" editing />
				<div class="group">
					<HeardChip {...chip('topics')} />
					<div class="topics">
						{#each TOPICS as t (t)}<HeardChip label="" value={t} size="sm" />{/each}
					</div>
				</div>
				<HeardChip {...chip('worry')} />
				<HeardChip {...chip('time')} fresh />
			</div>
		</aside>
	</div>
	{#snippet foot()}
		<PkButton variant="quiet" size="lg" icon={Keyboard}>Type instead</PkButton>
		<span class="grow"></span>
		<span class="pk-faint">You can change all of it later</span>
		<PkButton variant="primary" size="lg">Looks right <ArrowRight /></PkButton>
	{/snippet}
</FlowPage>

<style>
	.grow {
		flex: 1;
	}
	.a {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 420px;
		gap: 16px;
		align-items: stretch;
	}
	.talk {
		display: grid;
		align-content: start;
		gap: 18px;
		padding: 12px 36px 32px;
	}
	.stage {
		position: relative;
		display: grid;
		place-items: center;
		block-size: 250px;
	}
	.wave {
		position: absolute;
		inset: 40px -20px;
		mask: radial-gradient(circle at center, transparent 92px, #000 150px);
	}
	.status {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 16px;
		font-size: 14px;
	}
	.words {
		margin: 6px 0 0;
		font: 400 22px / 1.55 var(--pk-ui);
		letter-spacing: -0.005em;
		text-wrap: pretty;
	}
	.heard {
		display: flex;
		flex-direction: column;
		gap: 20px;
		padding: 24px 26px;
	}
	.heard header {
		display: grid;
		gap: 6px;
	}
	.heard p {
		margin: 0;
		font-size: 14px;
	}
	.chips {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 12px;
	}
	.group {
		display: grid;
		justify-items: start;
		gap: 8px;
	}
	.topics {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		padding-inline-start: 18px;
		border-inline-start: 1px solid var(--dx-line-2);
		margin-inline-start: 17px;
	}
</style>
