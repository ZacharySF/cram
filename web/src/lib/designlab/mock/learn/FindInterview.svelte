<script lang="ts">
	import Send from '@lucide/svelte/icons/send-horizontal';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Check from '@lucide/svelte/icons/check';
	import Markdown from '#lib/components/Markdown.svelte';
	import PkFrame from '../picked/PkFrame.svelte';
	import PkButton from '../picked/PkButton.svelte';
	import ProbeSteps from '../create/probe/ProbeSteps.svelte';
	import DialBar from './parts/DialBar.svelte';
	import LabBar from './find-cd/LabBar.svelte';
	import Gears from './parts/Gears.svelte';
	import { CHECK, DIALS, RESULT, TELLINGS, type DialId } from './learn.ts';

	/**
	 * q46 C, tutor interview: the tutor teaches one tiny idea (the chain rule) and changes one thing about its style
	 * at a time, each change marked in the chat. It has just switched from showing one solved to asking first, and
	 * asks "Better or worse?" with big reply chips (Better hovered) and a field for your own words. Beside it, what
	 * the tutor has learned so far: two dials settled, the one under test settling (dragged), three still to try.
	 */
	const TELL = Object.fromEntries(TELLINGS.map((t) => [t.id, t.text]));
	const dial = (id: DialId) => DIALS.find((d) => d.id === id)!;

	type Line =
		| { kind: 'change'; n: number; what: string; from: string; to: string }
		| { kind: 'tutor'; text: string; gears?: boolean }
		| { kind: 'you'; text: string; tapped?: boolean; right?: boolean };
	const LOG: Line[] = [
		{ kind: 'change', n: 1, what: 'The picture leads', from: 'Words and symbols', to: 'The picture' },
		{ kind: 'tutor', text: TELL.picture, gears: true },
		{ kind: 'you', text: 'Better. The gears made it click.', tapped: true },
		{ kind: 'tutor', text: `Noted. Liking it and getting it differ, so a check: ${CHECK.prompt}` },
		{ kind: 'you', text: CHECK.choices[CHECK.right], right: true },
		{ kind: 'change', n: 2, what: 'Question first', from: 'Show me one solved', to: 'Let me try first' },
		{ kind: 'tutor', text: TELL.question },
		{ kind: 'you', text: '6 times as fast?' }
	];
	const ANSWER = 'Yes, 6. Rates multiply: $\\dfrac{dy}{dx} = \\dfrac{dy}{du}\\cdot\\dfrac{du}{dx}$.';
	const CHIPS = ['Better', 'Worse', 'About the same'];

	const LEARNED: { id: DialId; value: number; state: 'settled' | 'settling'; why: string }[] = [
		{ id: 'see', value: RESULT.dials.see, state: 'settled', why: 'You said Better to the gears, then got the check right.' },
		{ id: 'pace', value: RESULT.dials.pace, state: 'settled', why: 'You answered every small step fast; short chunks stay.' },
		{ id: 'start', value: 64, state: 'settling', why: 'Your answer to this change moves it.' }
	];
	const LATER: DialId[] = ['hook', 'push', 'prove'];
</script>

<PkFrame>
	<div class="screen">
		<LabBar step="A short lesson that tunes itself">
			{#snippet end()}
				<ProbeSteps at={2} total={5} found={['mastered']} dots label="changes" />
				<PkButton variant="quiet">Skip, use defaults</PkButton>
			{/snippet}
		</LabBar>

		<div class="body">
			<section class="chat pk-pane">
				<div class="log">
					{#each LOG as m, i (i)}
						{#if m.kind === 'change'}
							<div class="change">
								<span class="rule"></span>
								<span class="tag">Change {m.n}</span>
								<b>{m.what}</b>
								<span class="shift pk-faint">{m.from}<ArrowRight aria-hidden="true" /><span class="to">{m.to}</span></span>
								<span class="rule"></span>
							</div>
						{:else if m.kind === 'tutor'}
							<div class="tutor" class:pic={m.gears}>
								{#if m.gears}<div class="fig pk-sunk"><Gears width={210} /></div>{/if}
								<Markdown text={m.text} />
							</div>
						{:else}
							<div class="you" class:tapped={m.tapped}>
								<Markdown text={m.text} inline />
								{#if m.right}<span class="right"><Check aria-hidden="true" />right</span>{/if}
							</div>
						{/if}
					{/each}

					<div class="tutor"><Markdown text={ANSWER} /></div>
					<div class="now">
						<span class="pk-label">This time I asked before explaining, instead of showing one solved.</span>
						<p>Better or worse?</p>
					</div>
					<div class="chips">
						{#each CHIPS as c, i (c)}
							<span class="chip" class:hover={i === 0}>{c}</span>
						{/each}
						<span class="chip quiet">Just tell me</span>
					</div>
				</div>

				<footer class="compose">
					<div class="field pk-input">
						<span class="holder">Or say why, in your own words</span>
						<span class="send"><Send aria-hidden="true" /></span>
					</div>
				</footer>
			</section>

			<aside class="side pk-pane">
				<header>
					<h2 class="pk-h2">What I’ve learned so far</h2>
					<p class="pk-faint lede">Each change tests one dial. Your answer nudges it; the check after it counts more.</p>
				</header>

				<div class="dials">
					{#each LEARNED as l (l.id)}
						<div class="dial {l.state}">
							<span class="head">
								<span class="pk-label">{dial(l.id).name}</span>
								<span class="state">{l.state === 'settled' ? 'Settled' : 'Settling'}</span>
							</span>
							<DialBar dial={dial(l.id)} value={l.value} compact state={l.state === 'settling' ? 'drag' : 'rest'} />
							<span class="why">{l.why}</span>
						</div>
					{/each}
				</div>

				<div class="later">
					<span class="pk-label">Still to try</span>
					{#each LATER as id, i (id)}
						<span class="row"><i class="sw"></i><span class="t">{dial(id).name}</span><span class="pk-faint n">change {i + 3}</span></span>
					{/each}
				</div>

				<p class="note pk-sunk">
					<b>We measure what sticks, not just what you like.</b>
					<span class="pk-soft">Every change ends in a check question. A right answer moves a dial further than a “Better”.</span>
				</p>
			</aside>
		</div>
	</div>
</PkFrame>

<style>
	.screen {
		position: absolute;
		inset: 0;
		display: grid;
		grid-template-rows: auto 1fr;
		gap: 6px;
		padding: 6px;
	}
	.body {
		display: grid;
		grid-template-columns: 1fr 400px;
		gap: 6px;
		min-block-size: 0;
	}

	/* ---- the chat ---- */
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
		gap: 12px;
		inline-size: 720px;
		justify-self: center;
		padding: 8px 0 20px;
		font-size: 16px;
		line-height: 1.55;
		mask-image: linear-gradient(to bottom, transparent 0, black 110px);
	}
	.log :global(p) {
		margin: 0;
	}
	.tutor {
		display: grid;
		gap: 12px;
		max-inline-size: 620px;
		color: var(--dx-ink);
	}
	.tutor.pic {
		grid-template-columns: auto 1fr;
		align-items: center;
		gap: 22px;
		max-inline-size: 680px;
	}
	.fig {
		padding: 14px 24px 10px 14px;
		border-radius: 10px;
	}
	.you {
		align-self: flex-end;
		display: inline-flex;
		align-items: center;
		gap: 12px;
		max-inline-size: 480px;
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
	.right {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		color: var(--dx-accent-ink);
		font: 500 11px / 1 var(--dx-mono);
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}
	.right :global(svg) {
		inline-size: 13px;
		block-size: 13px;
	}

	.change {
		display: flex;
		align-items: center;
		gap: 12px;
		margin-block: 10px 2px;
		font-size: 13.5px;
		white-space: nowrap;
	}
	.change .rule {
		flex: 1;
		block-size: 1px;
		background: var(--dx-line-2);
	}
	.change .tag {
		padding: 2px 8px;
		border: 1px solid color-mix(in oklch, var(--dx-accent) 55%, transparent);
		border-radius: 4px;
		color: var(--dx-accent-ink);
		font: 500 11px / 1.4 var(--dx-mono);
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}
	.change b {
		font-weight: 600;
	}
	.shift {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font-size: 12.5px;
	}
	.shift :global(svg) {
		inline-size: 13px;
		block-size: 13px;
	}
	.shift .to {
		color: var(--dx-ink-2);
	}

	.now {
		display: grid;
		gap: 4px;
		margin-block-start: 10px;
	}
	.now p {
		font: 600 32px / 1.15 var(--pk-ui);
		letter-spacing: -0.02em;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
	}
	.chip {
		display: inline-flex;
		align-items: center;
		min-block-size: 54px;
		padding: 6px 26px;
		border: 1px dotted var(--dx-line-3);
		border-radius: 999px;
		background: var(--dx-sunk);
		font-size: 16px;
		font-weight: 500;
	}
	.chip.hover {
		border-style: solid;
		border-color: var(--dx-accent);
		background: color-mix(in oklch, var(--dx-accent) 12%, var(--dx-sunk));
	}
	.chip.quiet {
		margin-inline-start: auto;
		color: var(--dx-ink-2);
		background: transparent;
		font-weight: 400;
	}

	.compose {
		display: flex;
		align-items: center;
		gap: 12px;
		inline-size: 720px;
		justify-self: center;
		padding: 14px 0 20px;
		border-block-start: 1px solid var(--dx-line);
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

	/* ---- what the tutor has learned ---- */
	.side {
		display: flex;
		flex-direction: column;
		gap: 26px;
		padding: 28px 28px 24px;
	}
	.lede {
		margin: 8px 0 0;
		font-size: 13.5px;
	}
	.dials {
		display: grid;
		gap: 22px;
	}
	.dial {
		display: grid;
		gap: 8px;
	}
	.head {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
	}
	.state {
		font: 500 11px / 1 var(--dx-mono);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--dx-ink-3);
	}
	.settling .state {
		color: var(--dx-accent-ink);
	}
	.settling .head .pk-label {
		color: var(--dx-ink);
	}
	.why {
		font-size: 12.5px;
		line-height: 1.4;
		color: var(--dx-ink-3);
	}
	.later {
		display: grid;
		gap: 4px;
		padding-block-start: 22px;
		border-block-start: 1px solid var(--dx-line);
	}
	.later .pk-label {
		margin-block-end: 4px;
	}
	.row {
		display: flex;
		align-items: center;
		gap: 10px;
		min-block-size: 30px;
		font-size: 14px;
		color: var(--dx-ink-2);
	}
	.t {
		flex: 1;
	}
	.n {
		font-size: 12.5px;
	}
	.sw {
		inline-size: 10px;
		block-size: 10px;
		flex: none;
		border-radius: 999px;
		border: 1px dotted var(--dx-ink-3);
	}
	.note {
		display: grid;
		gap: 4px;
		margin: auto 0 0;
		padding: 14px 16px;
		border-radius: 10px;
		font-size: 13.5px;
		line-height: 1.45;
	}
	.note b {
		font-weight: 600;
	}
</style>
