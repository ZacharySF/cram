<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import SendHorizontal from '@lucide/svelte/icons/send-horizontal';
	import PkFrame from '../../picked/PkFrame.svelte';
	import PkButton from '../../picked/PkButton.svelte';
	import { PREVIEW } from './data.ts';

	/**
	 * q18 C: the tutor sets the shared course up by asking, full screen (q5's pick): what class, what you know, what
	 * feels shaky, one question at a time with tap-to-answer chips and a field for your own words. Beside it, what it
	 * has set from your answers so far: units, pace and first review.
	 */
	const SHAKY = [
		{ word: 'Node analysis', on: true },
		{ word: 'Mesh analysis', on: true },
		{ word: 'Thévenin & Norton', on: false },
		{ word: 'Op amps', on: false },
		{ word: 'Capacitors & inductors', on: false },
		{ word: 'All of it, honestly', on: false }
	];
	const SET = [
		{ label: 'Class', value: 'ECEN 214 with Dr. Patel', done: true },
		{ label: 'Exam', value: `${PREVIEW.exam}, from Priya’s course`, done: true },
		{ label: 'Your units', value: 'Basics marked known; start at Node analysis', done: true },
		{ label: 'Pace', value: 'Set after this answer', done: false },
		{ label: 'First review', value: 'Set after this answer', done: false }
	];
</script>

<PkFrame>
	<div class="page">
		<header class="bar pk-pane">
			<span class="pk-word">cram<span class="bang">!</span></span>
			<span class="course">{PREVIEW.code}<span class="pk-faint">Setting it up with the tutor</span></span>
			<span class="grow"></span>
			<PkButton>That’s enough for now</PkButton>
		</header>

		<div class="room">
			<main class="chat pk-pane">
				<div class="log">
					<div class="tutor">
						<p>Priya shared {PREVIEW.code} with you. Before I set it up, a few quick questions so it fits you, not her. Which class is this for?</p>
					</div>
					<div class="you"><p>ECEN 214 with Dr. Patel, final is Jan 2</p></div>
					<div class="tutor">
						<p>Same class as Priya, good. Which of these do you already know?</p>
					</div>
					<div class="you"><p>Ohm’s law · Kirchhoff’s laws · Series &amp; parallel</p></div>
					<div class="tutor now">
						<p>That’s the whole first module, so you start past it. What feels shaky? Pick any.</p>
						<div class="chips">
							{#each SHAKY as c (c.word)}
								<span class="chip" class:on={c.on}>{#if c.on}<Check />{/if}{c.word}</span>
							{/each}
						</div>
						<div class="go"><PkButton variant="primary">That’s it</PkButton></div>
					</div>
				</div>
				<div class="compose">
					<div class="field">
						<span class="ph">Or say it in your own words…</span>
						<span class="send"><SendHorizontal /></span>
					</div>
				</div>
			</main>

			<aside class="set pk-pane">
				<h2 class="pk-h3">Set from your answers</h2>
				<ul>
					{#each SET as s (s.label)}
						<li class:done={s.done}>
							<span class="mark">{#if s.done}<Check />{/if}</span>
							<span class="row">
								<span class="pk-label">{s.label}</span>
								<span class="value">{s.value}</span>
							</span>
						</li>
					{/each}
				</ul>
				<p class="pk-faint note">Your progress starts fresh. Nothing of Priya’s comes with it but the course.</p>
			</aside>
		</div>
	</div>
</PkFrame>

<style>
	.page {
		block-size: 100%;
		display: grid;
		grid-template-rows: 56px minmax(0, 1fr);
		gap: 6px;
		padding: 6px;
	}
	.bar {
		display: flex;
		align-items: center;
		gap: 20px;
		padding: 0 12px 0 16px;
	}
	.course {
		display: inline-flex;
		align-items: baseline;
		gap: 12px;
		padding-inline-start: 18px;
		border-inline-start: 1px solid var(--dx-line);
		font: 600 17px / 1 var(--pk-ui);
	}
	.course .pk-faint {
		font-size: 14px;
		font-weight: 400;
	}
	.grow {
		flex: 1;
	}
	.room {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 360px;
		gap: 6px;
		min-block-size: 0;
	}
	.chat {
		display: grid;
		grid-template-rows: minmax(0, 1fr) auto;
		min-block-size: 0;
	}
	.log {
		inline-size: 760px;
		margin-inline: auto;
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		gap: 22px;
		padding: 32px 0 24px;
		overflow: hidden;
		font-size: 16px;
		line-height: 1.55;
	}
	.log p {
		margin: 0;
	}
	.you {
		align-self: flex-end;
		max-inline-size: 70%;
		padding: 10px 16px;
		border-radius: 18px;
		background: var(--dx-sunk);
		border: 1px solid var(--dx-line);
		color: var(--dx-ink-2);
	}
	.tutor {
		max-inline-size: 88%;
	}
	.now {
		display: grid;
		gap: 14px;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.chip {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		block-size: 38px;
		padding: 0 16px;
		border: 1px solid var(--dx-line-2);
		border-radius: 999px;
		background: var(--dx-sunk);
		font: 500 14.5px / 1 var(--pk-ui);
	}
	.chip.on {
		border-color: var(--dx-accent);
		background: color-mix(in oklch, var(--dx-accent) 16%, var(--dx-sunk));
	}
	.chip :global(svg) {
		inline-size: 15px;
		block-size: 15px;
		color: var(--dx-accent);
	}
	.go {
		display: flex;
	}
	.compose {
		padding: 14px 0 22px;
		border-block-start: 1px solid var(--dx-line);
	}
	.field {
		inline-size: 760px;
		margin-inline: auto;
		display: flex;
		align-items: center;
		gap: 8px;
		min-block-size: 48px;
		padding: 0 6px 0 18px;
		border: 1px solid var(--dx-line-2);
		border-radius: 14px;
		background: var(--dx-sunk);
	}
	.ph {
		flex: 1;
		color: var(--dx-ink-3);
		font-size: 15px;
	}
	.send {
		display: inline-grid;
		place-items: center;
		inline-size: 36px;
		block-size: 36px;
		border-radius: 999px;
		color: var(--dx-ink-3);
	}
	.send :global(svg) {
		inline-size: 18px;
		block-size: 18px;
	}
	.set {
		display: grid;
		align-content: start;
		gap: 18px;
		padding: 24px 22px;
	}
	ul {
		display: grid;
		gap: 16px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		display: flex;
		gap: 12px;
	}
	.mark {
		display: inline-grid;
		place-items: center;
		inline-size: 22px;
		block-size: 22px;
		flex: none;
		border: 1.5px dashed var(--dx-line-3);
		border-radius: 999px;
	}
	.done .mark {
		border: 0;
		background: var(--dx-accent);
		color: var(--dx-ground);
	}
	.mark :global(svg) {
		inline-size: 13px;
		block-size: 13px;
		stroke-width: 3;
	}
	.row {
		display: grid;
		gap: 2px;
	}
	.value {
		font-size: 14.5px;
	}
	li:not(.done) .value {
		color: var(--dx-ink-3);
	}
	.note {
		margin: 0;
		padding-block-start: 16px;
		border-block-start: 1px solid var(--dx-line);
		font-size: 13px;
	}
</style>
