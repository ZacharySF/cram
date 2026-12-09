<script lang="ts">
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import AudioLines from '@lucide/svelte/icons/audio-lines';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import X from '@lucide/svelte/icons/x';
	import PkButton from '../../picked/PkButton.svelte';
	import PkFrame from '../../picked/PkFrame.svelte';
	import HeardChip from './HeardChip.svelte';
	import Listening from './Listening.svelte';
	import MicButton from './MicButton.svelte';
	import Spoken from './Spoken.svelte';
	import Wave from './Wave.svelte';
	import { HEARD, SPOKEN } from './voice.ts';

	/**
	 * q23 B, two windows side by side. 1: the flow's first fields, still empty, with the “Brain dump” pill beside
	 * them. 2: the full-screen listening view it opens: a wide dithered wave, “Listening… 0:23”, the words, what it
	 * will fill in, and Done.
	 */
	const MINUTES = [15, 30, 45, 60, 90];
</script>

<PkFrame>
	<div class="b">
		<figure class="fig">
			<div class="win small">
				<PkFrame>
					<div class="flow">
						<header class="bar">
							<span class="brand"><span class="pk-word">cram<span class="bang">!</span></span><span class="pk-faint crumb">New course</span></span>
							<span class="close"><X /></span>
						</header>
						<div class="body">
							<div class="head">
								<div>
									<h1 class="big">What is it?</h1>
									<p class="pk-soft">Type it in, or just say it all at once.</p>
								</div>
							</div>
							<div class="fields">
								<div class="row">
									<div class="field">
										<span class="pk-label">Course</span>
										<span class="pk-input">MATH 251</span>
									</div>
									<div class="dump">
										<span class="pill"><AudioLines />Brain dump</span>
										<span class="pk-faint tip">Talk, omp fills these in</span>
									</div>
								</div>
								<div class="field">
									<span class="pk-label">Subject</span>
									<span class="pk-input">Calculus III</span>
								</div>
								<div class="field">
									<span class="pk-label">Exam date</span>
									<span class="pk-input"><CalendarDays />Pick a day</span>
								</div>
								<div class="field">
									<span class="pk-label">Minutes a day</span>
									<span class="mins">{#each MINUTES as n (n)}<span class="pk-chip">{n}</span>{/each}</span>
								</div>
							</div>
						</div>
						<footer class="foot">
							<span class="grow"></span>
							<PkButton variant="primary" size="lg">Next <ArrowRight /></PkButton>
						</footer>
					</div>
				</PkFrame>
			</div>
			<figcaption>1 · Brain dump, beside the fields</figcaption>
		</figure>

		<span class="then"><ArrowRight /></span>

		<figure class="fig">
			<div class="win big-win">
				<PkFrame field={false}>
					<div class="listen">
						<header class="lbar">
							<span class="pk-h3">Brain dump</span>
							<span class="pk-faint crumb">New course</span>
							<span class="grow"></span>
							<span class="close"><X /></span>
						</header>
						<div class="hero">
							<div class="wave"><Wave energy={0.95} seed={3} /></div>
						</div>
						<div class="mid">
							<Listening size={16} />
							<p class="words"><Spoken pieces={SPOKEN} live /></p>
							<div class="fills">
								<span class="pk-faint">Done fills in</span>
								<span class="chips">{#each HEARD as h (h.id)}<HeardChip label={h.label} value={h.value} size="sm" fresh={h.id === 'time'} />{/each}</span>
							</div>
						</div>
						<footer class="lfoot">
							<PkButton variant="quiet" size="lg">Cancel</PkButton>
							<span class="grow"></span>
							<span class="pause"><MicButton size={64} state="live" /><span class="pk-faint">Tap to pause</span></span>
							<span class="grow"></span>
							<PkButton variant="primary" size="lg">Done</PkButton>
						</footer>
					</div>
				</PkFrame>
			</div>
			<figcaption>2 · Talk, then Done fills the form</figcaption>
		</figure>
	</div>
</PkFrame>

<style>
	.b {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 20px;
		block-size: 100%;
	}
	.fig {
		margin: 0;
		display: grid;
		justify-items: center;
		gap: 14px;
	}
	figcaption {
		color: var(--dx-ink-2);
		font: 500 14px / 1.3 var(--pk-ui);
	}
	.win {
		position: relative;
		block-size: 760px;
		overflow: hidden;
		border: 1px solid var(--dx-line-2);
		box-shadow: 0 30px 60px -24px oklch(0 0 0 / 0.7);
	}
	.win > :global(*) {
		inline-size: 100%;
		block-size: 100%;
	}
	.small {
		inline-size: 540px;
	}
	.big-win {
		inline-size: 790px;
	}
	.then {
		display: grid;
		place-items: center;
		inline-size: 36px;
		block-size: 36px;
		margin-block-end: 30px;
		border: 1px solid var(--dx-line-2);
		border-radius: 999px;
		background: var(--dx-sunk);
		color: var(--dx-ink-2);
	}
	.then :global(svg) {
		inline-size: 18px;
		block-size: 18px;
	}
	.grow {
		flex: 1;
	}
	.close {
		display: grid;
		place-items: center;
		inline-size: 32px;
		block-size: 32px;
		color: var(--dx-ink-3);
	}
	.close :global(svg) {
		inline-size: 18px;
		block-size: 18px;
	}
	.crumb {
		font-size: 13.5px;
	}

	/* 1 · the flow */
	.flow {
		block-size: 100%;
		display: grid;
		grid-template-rows: auto minmax(0, 1fr) auto;
	}
	.bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		block-size: 58px;
		padding: 0 18px 0 24px;
	}
	.brand {
		display: flex;
		align-items: baseline;
		gap: 12px;
	}
	.brand .pk-word {
		font-size: 21px;
	}
	.body {
		display: grid;
		align-content: start;
		gap: 28px;
		padding: 40px 40px 0;
	}
	.big {
		margin: 0 0 8px;
		font: 600 36px / 1.1 var(--pk-ui);
		letter-spacing: -0.025em;
	}
	.head p {
		margin: 0;
		font-size: 16px;
	}
	.fields {
		display: grid;
		gap: 18px;
	}
	.row {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		gap: 14px;
		align-items: end;
	}
	.field {
		display: grid;
		gap: 7px;
	}
	.field .pk-input {
		min-block-size: 42px;
		font-size: 15px;
	}
	.dump {
		position: relative;
		display: grid;
		justify-items: center;
	}
	.tip {
		position: absolute;
		inset-block-start: calc(100% + 6px);
		font-size: 12px;
		white-space: nowrap;
	}
	.pill {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		block-size: 42px;
		padding: 0 18px 0 14px;
		border: 1px solid var(--dx-accent);
		border-radius: 999px;
		background: color-mix(in oklch, var(--dx-accent) 16%, var(--dx-sunk));
		box-shadow: 0 0 0 4px color-mix(in oklch, var(--dx-accent) 14%, transparent);
		color: var(--dx-ink);
		font: 600 14.5px / 1 var(--pk-ui);
	}
	.pill :global(svg) {
		inline-size: 18px;
		block-size: 18px;
		color: var(--dx-accent-ink);
	}
	.mins {
		display: flex;
		gap: 8px;
	}
	.mins .pk-chip {
		padding: 5px 14px;
		font-size: 13.5px;
	}
	.foot {
		display: flex;
		align-items: center;
		block-size: 80px;
		padding: 0 40px;
		border-block-start: 1px solid var(--dx-line);
		background: color-mix(in oklch, var(--dx-ground) 72%, transparent);
	}

	/* 2 · listening, full screen */
	.listen {
		block-size: 100%;
		display: grid;
		grid-template-rows: auto auto minmax(0, 1fr) auto;
	}
	.lbar {
		display: flex;
		align-items: baseline;
		gap: 10px;
		block-size: 58px;
		padding: 18px 18px 0 28px;
	}
	.lbar .close {
		align-self: center;
		margin-block-start: -18px;
	}
	.hero {
		position: relative;
		block-size: 190px;
		margin-block-start: 6px;
	}
	.wave {
		position: absolute;
		inset: 0;
	}
	.mid {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 18px;
		padding: 18px 64px 0;
		text-align: center;
	}
	.words {
		margin: 0;
		max-inline-size: 640px;
		font: 400 21px / 1.55 var(--pk-ui);
		text-wrap: pretty;
	}
	.fills {
		display: grid;
		justify-items: center;
		gap: 10px;
		margin-block-start: 6px;
		font-size: 13px;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 6px;
	}
	.lfoot {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 0 28px 26px;
	}
	.pause {
		display: grid;
		justify-items: center;
		gap: 22px;
		margin-block-start: 16px;
		font-size: 12.5px;
	}
</style>
