<script lang="ts">
	import Send from '@lucide/svelte/icons/send-horizontal';
	import Markdown from '#lib/components/Markdown.svelte';
	import PkFrame from '../../picked/PkFrame.svelte';
	import PkButton from '../../picked/PkButton.svelte';
	import { UNITS } from '../../data.ts';
	import ProbeBar from './ProbeBar.svelte';
	import ProbeSteps from './ProbeSteps.svelte';
	import { C_MARKS, MARK_WORD, QUESTIONS } from './probe.ts';

	/**
	 * q21 C, tutor probe chat: one question at a time, answered with a tap on a big chip or in your own words in
	 * the field; "That’s enough for now" sits on the composer so it never scrolls away. Beside it, the units the
	 * answers have placed so far.
	 */
	const [q1, q2] = QUESTIONS;
	const LOG: { who: 'tutor' | 'you'; text: string; tapped?: boolean }[] = [
		{ who: 'tutor', text: 'Hi! Before I teach anything, a few quick questions so we start where you are. Tap an answer, or say it your way.' },
		{ who: 'tutor', text: q1.prompt },
		{ who: 'you', text: q1.choices[0], tapped: true },
		{ who: 'tutor', text: 'Yes. Vectors and the cross product are yours then.' },
		{ who: 'tutor', text: q2.prompt },
		{ who: 'you', text: 'the coefficients, so $(2, -1, 3)$' },
		{ who: 'tutor', text: 'Exactly. Lines and planes too. Next one:' }
	];
	const now = QUESTIONS[3];
	const modules = [...new Set(UNITS.map((u) => u.module))];
</script>

<PkFrame>
	<div class="screen">
		<ProbeBar title="Finding where you are">
			{#snippet end()}<ProbeSteps at={3} total={6} found={['mastered', 'mastered']} dots label="questions" />{/snippet}
		</ProbeBar>

		<div class="body">
			<section class="chat pk-pane">
				<div class="log">
					{#each LOG as m, i (i)}
						{#if m.who === 'tutor'}
							<div class="tutor"><Markdown text={m.text} /></div>
						{:else}
							<div class="you" class:tapped={m.tapped}><Markdown text={m.text} inline /></div>
						{/if}
					{/each}
					<div class="tutor now"><Markdown text={now.prompt} /></div>
					<div class="chips">
						{#each now.choices as c, i (i)}
							<span class="chip" class:hover={i === 0}><Markdown text={c} inline /></span>
						{/each}
						<span class="chip quiet">Not sure yet</span>
					</div>
				</div>

				<footer class="compose">
					<div class="field pk-input">
						<span class="holder">Or answer in your own words</span>
						<span class="send"><Send aria-hidden="true" /></span>
					</div>
					<PkButton size="lg">That’s enough for now</PkButton>
				</footer>
			</section>

			<aside class="side pk-pane">
				<h2 class="pk-h2">Your map so far</h2>
				<p class="pk-faint lede">Each answer places a unit. You can stop any time; the rest stay new.</p>
				{#each modules as mod (mod)}
					<div class="mod">
						<span class="pk-label">{mod}</span>
						{#each UNITS.filter((u) => u.module === mod) as u (u.id)}
							{@const m = C_MARKS[u.id]}
							<span class="row {m ?? 'idle'}"><i class="sw"></i><span class="t">{u.title}</span><span class="w">{m ? MARK_WORD[m] : MARK_WORD.idle}</span></span>
						{/each}
					</div>
				{/each}
			</aside>
		</div>
	</div>
</PkFrame>

<style>
	.screen {
		display: grid;
		grid-template-rows: auto 1fr;
		gap: 6px;
		block-size: 100%;
		padding: 6px;
	}
	.body {
		display: grid;
		grid-template-columns: 1fr 420px;
		gap: 6px;
		min-block-size: 0;
	}
	.chat {
		display: grid;
		grid-template-rows: minmax(0, 1fr) auto;
		min-block-size: 0;
	}
	.log {
		overflow: hidden;
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		gap: 14px;
		inline-size: 760px;
		justify-self: center;
		padding: 24px 0 22px;
		font-size: 16px;
		line-height: 1.55;
	}
	.log :global(p) {
		margin: 0;
	}
	.tutor {
		max-inline-size: 640px;
		color: var(--dx-ink);
	}
	.tutor.now {
		margin-block-start: 6px;
		font-size: 21px;
		font-weight: 500;
		line-height: 1.5;
	}
	.you {
		align-self: flex-end;
		max-inline-size: 520px;
		padding: 9px 16px;
		border-radius: 18px;
		background: var(--dx-sunk);
		border: 1px solid var(--dx-line);
		color: var(--dx-ink-2);
	}
	.you.tapped {
		padding-inline: 24px;
		border-radius: 999px;
		border-color: color-mix(in oklch, var(--dx-accent) 60%, transparent);
		color: var(--dx-ink);
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
	}
	.chip {
		display: inline-flex;
		align-items: center;
		min-block-size: 58px;
		padding: 6px 22px;
		border: 1px dotted var(--dx-line-3);
		border-radius: 999px;
		background: var(--dx-sunk);
		font-size: 16px;
	}
	.chip.hover {
		border-style: solid;
		border-color: var(--dx-accent);
		background: color-mix(in oklch, var(--dx-accent) 12%, var(--dx-sunk));
	}
	.chip.quiet {
		color: var(--dx-ink-2);
		background: transparent;
	}
	.compose {
		display: flex;
		align-items: center;
		gap: 12px;
		inline-size: 760px;
		justify-self: center;
		padding: 16px 0 20px;
	}
	.field {
		flex: 1;
		min-block-size: 48px;
		padding-inline-end: 6px;
		font-size: 15px;
	}
	.holder {
		flex: 1;
	}
	.send {
		display: inline-grid;
		place-items: center;
		inline-size: 36px;
		block-size: 36px;
		border-radius: 999px;
		color: var(--dx-ink-3);
	}
	.side {
		display: grid;
		align-content: start;
		gap: 18px;
		padding: 26px 26px;
	}
	.lede {
		margin: -8px 0 0;
		font-size: 13.5px;
	}
	.mod {
		display: grid;
		gap: 4px;
	}
	.mod .pk-label {
		margin-block-end: 2px;
	}
	.row {
		display: flex;
		align-items: center;
		gap: 10px;
		min-block-size: 30px;
		font-size: 14px;
	}
	.t {
		flex: 1;
		min-inline-size: 0;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.w {
		font-size: 12.5px;
		color: var(--dx-ink-3);
	}
	.sw {
		inline-size: 10px;
		block-size: 10px;
		border-radius: 999px;
		flex: none;
		border: 1px dotted var(--dx-ink-3);
	}
	.idle .t {
		color: var(--dx-ink-2);
	}
	.mastered .sw {
		border: 0;
		background: var(--dx-accent);
	}
	.mastered .w {
		color: var(--dx-accent-ink);
	}
	.asking .sw {
		border: 2px solid var(--dx-ink);
	}
	.asking .w {
		color: var(--dx-ink);
	}
</style>
