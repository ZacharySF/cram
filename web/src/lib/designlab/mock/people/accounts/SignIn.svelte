<script lang="ts">
	import DotField from '#lib/dx/DotField.svelte';
	import PkFrame from '../../picked/PkFrame.svelte';
	import PkButton from '../../picked/PkButton.svelte';
	import { ME } from '../people.ts';
	import GoogleButton from './GoogleButton.svelte';

	/**
	 * q14, the first page. A: a centred panel on the field (wordmark, one line, Google, email link, privacy line).
	 * B: split, a big title and three lines over the moving dot band beside the sign-in panel. C: bare (wordmark
	 * and Google) and the one "Your name, your school" step after it, both frames side by side.
	 */
	let { k }: { k: string } = $props();
	const PRIVACY = 'We only use your Google name, email and photo.';
</script>

{#snippet signin()}
	<GoogleButton wide />
	<span class="email">Use email instead</span>
	<p class="privacy pk-faint">{PRIVACY}</p>
{/snippet}

<PkFrame>
	{#if k === 'A'}
		<div class="centre">
			<section class="panel pk-pane">
				<span class="pk-word word">cram<span class="bang">!</span></span>
				<p class="what pk-soft">Your classes, turned into courses that teach you a little every day.</p>
				{@render signin()}
			</section>
		</div>
	{:else if k === 'B'}
		<div class="split">
			<section class="pitch">
				<span class="pk-word word">cram<span class="bang">!</span></span>
				<div class="story">
					<div class="band"><DotField /></div>
					<h1 class="big">Study less.<br />Remember more.</h1>
					<ul class="lines">
						<li>Drop in your slides and notes; omp builds the course.</li>
						<li>The tutor starts where you are, not at page one.</li>
						<li>A few minutes a day keeps it all fresh for the exam.</li>
					</ul>
				</div>
			</section>
			<aside class="side">
				<section class="panel pk-pane">
					<h2 class="pk-h2">Sign in</h2>
					<p class="what pk-soft">New here? It’s the same button.</p>
					{@render signin()}
				</section>
			</aside>
		</div>
	{:else}
		<div class="frames">
			<section class="frame">
				<span class="pk-label step">1 · Sign in</span>
				<div class="bare">
					<span class="pk-word hero">cram<span class="bang">!</span></span>
					<GoogleButton />
				</div>
			</section>
			<section class="frame">
				<span class="pk-label step">2 · About you</span>
				<div class="bare">
					<div class="form">
						<span class="pk-word small">cram<span class="bang">!</span></span>
						<h2 class="pk-h2">Nice to meet you</h2>
						<div class="field">
							<span class="pk-label">Your name</span>
							<span class="pk-input filled">{ME.name}</span>
						</div>
						<div class="field">
							<span class="pk-label">Your school</span>
							<span class="pk-input filled focus">{ME.school}<i class="caret"></i></span>
						</div>
						<PkButton variant="primary" size="lg" wide>Continue</PkButton>
					</div>
				</div>
			</section>
		</div>
	{/if}
</PkFrame>

<style>
	.centre {
		display: grid;
		place-items: center;
		height: 100%;
	}
	.panel {
		display: grid;
		justify-items: center;
		gap: 16px;
		inline-size: 440px;
		padding: 48px 44px 36px;
		text-align: center;
	}
	.word {
		font-size: 44px;
		margin-block-end: 4px;
	}
	.what {
		margin: 0 0 14px;
		font-size: 16px;
		line-height: 1.45;
		max-inline-size: 30ch;
	}
	.email {
		color: var(--dx-ink-2);
		font: 500 14px / 1 var(--pk-ui);
		text-decoration: underline;
		text-decoration-color: var(--dx-line-3);
		text-underline-offset: 4px;
	}
	.privacy {
		margin: 14px 0 0;
		padding-block-start: 16px;
		border-block-start: 1px solid var(--dx-line);
		inline-size: 100%;
		font-size: 12.5px;
	}

	/* B */
	.split {
		display: grid;
		grid-template-columns: 1fr 560px;
		height: 100%;
	}
	.pitch {
		display: grid;
		grid-template-rows: auto 1fr;
		padding: 48px 72px;
	}
	.pitch .word {
		font-size: 30px;
	}
	.story {
		position: relative;
		align-self: center;
		display: grid;
		gap: 32px;
		padding-block: 40px;
	}
	.band {
		position: absolute;
		inset: 0 -72px;
		opacity: 0.85;
		pointer-events: none;
	}
	.big {
		position: relative;
		margin: 0;
		font: 600 76px / 1.02 var(--pk-ui);
		letter-spacing: -0.035em;
	}
	.lines {
		position: relative;
		display: grid;
		gap: 12px;
		margin: 0;
		padding: 0;
		list-style: none;
		font-size: 18px;
		color: var(--dx-ink-2);
		text-shadow: 0 0 10px var(--dx-ground), 0 0 3px var(--dx-ground);
	}
	.side {
		display: grid;
		place-items: center;
		border-inline-start: 1px solid var(--dx-line);
		background: color-mix(in oklch, var(--dx-ground) 70%, transparent);
	}
	.side .panel {
		justify-items: stretch;
		text-align: start;
		padding: 40px;
	}
	.side .what {
		margin-block-end: 10px;
	}
	.side .email {
		justify-self: center;
	}
	.side .privacy {
		text-align: center;
	}

	/* C */
	.frames {
		display: grid;
		grid-template-columns: 1fr 1fr;
		height: 100%;
	}
	.frame {
		position: relative;
		display: grid;
	}
	.frame + .frame {
		border-inline-start: 1px solid var(--dx-line-2);
	}
	.step {
		position: absolute;
		inset: 24px auto auto 28px;
	}
	.bare {
		display: grid;
		place-content: center;
		justify-items: center;
		gap: 40px;
	}
	.hero {
		font-size: 72px;
	}
	.form {
		display: grid;
		gap: 18px;
		inline-size: 380px;
	}
	.small {
		font-size: 26px;
	}
	.form .pk-h2 {
		margin-block-end: 4px;
		font-size: 26px;
	}
	.field {
		display: grid;
		gap: 6px;
	}
	.field .pk-input {
		min-block-size: 44px;
		font-size: 15px;
	}
	.form :global(.btn) {
		margin-block-start: 10px;
	}
	.caret {
		inline-size: 1px;
		block-size: 18px;
		margin-inline-start: -6px;
		background: var(--dx-accent-ink);
	}
</style>
