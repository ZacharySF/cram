<script lang="ts">
	import '@fontsource/instrument-serif/400.css';
	import '@fontsource/instrument-serif/400-italic.css';
	import Check from '@lucide/svelte/icons/check';
	import Heart from '@lucide/svelte/icons/heart';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Strikethrough from '@lucide/svelte/icons/strikethrough';
	import Undo2 from '@lucide/svelte/icons/undo-2';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import PkFrame from '../picked/PkFrame.svelte';
	import PkButton from '../picked/PkButton.svelte';
	import DialBar from './parts/DialBar.svelte';
	import TypeEmblem from './parts/TypeEmblem.svelte';
	import RevealBar from './reveal/RevealBar.svelte';
	import { TASTE } from './reveal/reveal.ts';
	import { DIALS, RESULT, type, type DialId } from './learn.ts';

	/**
	 * q47 C, a letter from your tutor: "Dear Maya, here’s how I’ll teach you", set like a real letter in a serif, each
	 * promise a line with Strike and Change beside it. Shown in every state at once: the first line hovered, the second
	 * open on its alternatives, the third struck out (Undo), which moves How hard it pushes in the margin. The gutter
	 * says why each line is there; the left margin sums up the six dials. Signed by the tutor; Sounds right leads.
	 */
	const main = type(RESULT.primary);
	const touch = type(RESULT.secondary);
	const dial = (id: DialId) => DIALS.find((d) => d.id === id)!;

	/** the struck line eases the push dial: one good answer instead of two */
	const PUSHED = 68;

	/** the changing line's endings after "Wrong? I…": the original, the pick, one more */
	const ALTERNATIVES = ['ask a narrower question', 'give one hint, then ask again', 'show the step you missed'];
	type Line = { text: string; state: 'hover' | 'rest' | 'change' | 'struck'; from?: string; note: string; dial: DialId };
	const LINES: Line[] = [
		{ text: main.promises[0], state: 'hover', note: 'the question first is what stuck in your taste test.', dial: 'start' },
		{ text: `Wrong? I ${ALTERNATIVES[1]}.`, state: 'change', note: 'effort sticks, but only while it stays possible.', dial: 'push' },
		{ text: main.promises[2], state: 'struck', note: `struck, so one good answer will do: ${RESULT.dials.push} → ${PUSHED}.`, dial: 'push' },
		{ text: touch.promises[0], state: 'rest', from: touch.name, note: 'you get both; this puts the picture first.', dial: 'see' }
	];
	const dials = { ...RESULT.dials, push: PUSHED };
</script>

<PkFrame>
	<div class="screen">
		<RevealBar title="Your learning type">
			{#snippet end()}<PkButton variant="quiet" size="sm">Skip to today</PkButton>{/snippet}
		</RevealBar>

		<div class="body">
			<aside class="margin pk-pane">
				<h2 class="mono">Your dials, in the margin</h2>
				<ul class="dials">
					{#each DIALS as d (d.id)}
						<li>
							<span class="dname">{d.name}<b class:moved={dials[d.id] !== RESULT.dials[d.id]}>{dials[d.id]}</b></span>
							<DialBar dial={d} value={dials[d.id]} compact state={dials[d.id] !== RESULT.dials[d.id] ? 'drag' : 'rest'} />
							{#if dials[d.id] !== RESULT.dials[d.id]}<span class="moved-note">Moved by your edit, was {RESULT.dials[d.id]}</span>{/if}
						</li>
					{/each}
				</ul>
				<p class="foot-note pk-faint">From a {RESULT.minutes}-minute lab: a taste test and eight would-you-rathers. We measure what sticks, not just what you like.</p>
			</aside>

			<article class="sheet pk-raised">
				<div class="letterhead"><DitherFill ramp="right" from={0.1} to={0.9} cell={2} colors={ink.sweep} /></div>
				<span class="rule" aria-hidden="true"></span>

				<div class="row head">
					<span class="mono">From your tutor · to {RESULT.name} · Dec 13</span>
					<span class="seal"><TypeEmblem id={main.id} size={40} /><span class="mono">{main.name}<br />+ a touch of {touch.name.replace('The ', '')}</span></span>
				</div>

				<div class="row">
					<h1 class="dear">Dear {RESULT.name},<br /><em>here’s how I’ll teach you.</em></h1>
				</div>

				<div class="row">
					<p class="prose">
						You liked the gears picture best, but the question first is what you could still use a minute later. So I’ll ask before I
						tell, and keep a picture close by. Strike or change any line that isn’t you.
					</p>
					<div class="note taste">
						<span><Heart size={13} aria-hidden="true" /> Liked most: {TASTE.liked.telling.label.toLowerCase()}</span>
						<span><Check size={13} strokeWidth={2.5} aria-hidden="true" /> Stuck: {TASTE.stuck.telling.label.toLowerCase()}</span>
					</div>
				</div>

				<ol class="lines">
					{#each LINES as l, i (l.text)}
						<li class="row line {l.state}">
							<div class="say">
								<span class="n">{i + 1}.</span>
								<div class="what">
									{#if l.from}<span class="from mono">From {l.from}</span>{/if}
									<p class="text">
										<span class="words">{l.text}</span>
										<span class="ctl">
											{#if l.state === 'struck'}
												<span class="tool undo"><Undo2 size={14} aria-hidden="true" />Undo</span>
											{:else if l.state === 'change'}
												<span class="tool on"><Pencil size={13} aria-hidden="true" />Changing</span>
											{:else}
												<span class="tool" title="Strike out"><Strikethrough size={14} aria-hidden="true" />{#if l.state === 'hover'}Strike{/if}</span>
												<span class="tool" title="Change"><Pencil size={13} aria-hidden="true" />{#if l.state === 'hover'}Change{/if}</span>
											{/if}
										</span>
									</p>
									{#if l.state === 'change'}
										<div class="alts">
											<span class="mono">Wrong? I…</span>
											{#each ALTERNATIVES as a, k (a)}
												<span class="alt" class:on={k === 1}>{#if k === 1}<Check size={13} strokeWidth={2.5} aria-hidden="true" />{/if}{a}</span>
											{/each}
											<span class="alt own">Write my own…</span>
										</div>
									{/if}
								</div>
							</div>
							<p class="note"><span><span class="mono">{dial(l.dial).name}:</span> {l.note}</span></p>
						</li>
					{/each}
				</ol>

				<div class="row">
					<p class="prose close">If I get it wrong mid-lesson, just say so and I’ll change it on the spot.</p>
				</div>

				<div class="row sign">
					<div class="signed">
						<span class="prose">Yours in questions,</span>
						<span class="signature">your tutor</span>
					</div>
					<p class="note lineage"><span class="mono">Lineage</span>{main.lineage}; {touch.lineage.toLowerCase()}.</p>
				</div>

				<footer class="row foot">
					<div class="bar-in">
						<span class="pk-faint">1 line struck · 1 changed · the margin follows your edits</span>
						<span class="actions">
							<PkButton variant="quiet">Start over</PkButton>
							<PkButton variant="primary" size="lg">Sounds right</PkButton>
						</span>
					</div>
				</footer>
			</article>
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
		--serif: 'Instrument Serif', Georgia, serif;
	}
	.body {
		display: grid;
		grid-template-columns: 300px 1fr;
		gap: 6px;
		min-block-size: 0;
	}
	.mono {
		margin: 0;
		color: var(--dx-ink-3);
		font: 400 11px / 1.45 var(--dx-mono);
	}

	/* the margin: six dials, summed up */
	.margin {
		display: grid;
		grid-template-rows: auto 1fr auto;
		gap: 22px;
		padding: 26px 24px 22px;
	}
	.dials {
		display: grid;
		align-content: start;
		gap: 20px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.dials li {
		display: grid;
		gap: 6px;
	}
	.dname {
		display: flex;
		justify-content: space-between;
		color: var(--dx-ink-2);
		font-size: 13px;
		font-weight: 500;
	}
	.dname b {
		color: var(--dx-ink-3);
		font: 400 11.5px / 1.6 var(--dx-mono);
	}
	.dname b.moved {
		color: var(--dx-accent-ink);
	}
	.moved-note {
		color: var(--dx-accent-ink);
		font: 11px / 1.4 var(--dx-mono);
	}
	.foot-note {
		margin: 0;
		padding-block-start: 16px;
		border-block-start: 1px solid var(--dx-line);
		font-size: 12.5px;
		line-height: 1.5;
	}

	/* the sheet: a letter column and a gutter of notes, split by one hairline */
	.sheet {
		--gutter: 250px;
		--gap: 56px;
		--pad: 34px;
		display: flex;
		flex-direction: column;
		padding: 30px var(--pad) 0 64px;
		overflow: hidden;
	}
	.letterhead {
		position: absolute;
		inset: 0 0 auto;
		block-size: 4px;
	}
	.rule {
		position: absolute;
		inset-block: 0;
		inset-inline-end: calc(var(--pad) + var(--gutter) + var(--gap) / 2);
		inline-size: 1px;
		background: var(--dx-line);
	}
	.row {
		display: grid;
		grid-template-columns: 1fr var(--gutter);
		column-gap: var(--gap);
		align-items: start;
	}
	.head {
		align-items: center;
		margin-block-end: 22px;
	}
	.seal {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.dear {
		margin: 0 0 16px;
		font: 400 46px / 1.08 var(--serif);
		letter-spacing: -0.01em;
	}
	.dear em {
		color: var(--dx-ink-2);
	}
	.prose {
		margin: 0;
		max-inline-size: 640px;
		color: var(--dx-ink-2);
		font: 400 20px / 1.45 var(--serif);
	}
	.note {
		display: grid;
		gap: 3px;
		margin: 0;
		color: var(--dx-ink-3);
		font-size: 12.5px;
		line-height: 1.45;
	}
	.taste {
		gap: 6px;
		padding-block-start: 4px;
	}
	.taste span {
		display: inline-flex;
		align-items: center;
		gap: 7px;
	}
	.taste span:last-child {
		color: var(--dx-accent-ink);
	}

	/* the promises */
	.lines {
		display: grid;
		margin: 18px 0 14px;
		padding: 0;
		list-style: none;
		border-block-start: 1px solid var(--dx-line);
	}
	.line {
		position: relative;
		padding-block: 12px;
		border-block-end: 1px solid var(--dx-line);
	}
	.say {
		display: grid;
		grid-template-columns: 30px 1fr;
		align-items: baseline;
		gap: 12px;
	}
	.n {
		color: var(--dx-accent-ink);
		font: 400 22px / 1 var(--serif);
	}
	.what {
		display: grid;
		gap: 4px;
	}
	.from {
		color: var(--dx-ink-3);
	}
	.text {
		margin: 0;
		font: 400 23px / 1.3 var(--serif);
	}
	.ctl {
		display: inline-flex;
		gap: 4px;
		margin-inline-start: 10px;
		vertical-align: 3px;
		opacity: 0.45;
	}
	.hover::before {
		content: '';
		position: absolute;
		inset: 0 -14px 0 -28px;
		background: var(--dx-line);
		border-radius: 6px;
		z-index: -1;
	}
	.hover {
		isolation: isolate;
	}
	.hover .ctl,
	.change .ctl,
	.struck .ctl {
		opacity: 1;
	}
	.tool {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		block-size: 24px;
		padding: 0 8px;
		border: 1px solid var(--dx-line-2);
		border-radius: 999px;
		background: var(--dx-sunk);
		color: var(--dx-ink-2);
		font: 500 12px / 1 var(--pk-ui);
		white-space: nowrap;
	}
	.hover .tool,
	.tool.on,
	.tool.undo {
		padding: 0 10px;
	}
	.tool.on {
		border-color: var(--dx-accent);
		color: var(--dx-ink);
	}
	.change .words {
		text-decoration: underline dashed var(--dx-accent) 1.5px;
		text-underline-offset: 6px;
	}
	.alts {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px;
		margin-block-start: 6px;
	}
	.alt {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 4px 11px;
		border: 1px solid var(--dx-line-2);
		border-radius: 8px;
		color: var(--dx-ink-2);
		font-size: 13px;
	}
	.alt.on {
		border-color: var(--dx-accent);
		background: color-mix(in oklch, var(--dx-accent) 12%, transparent);
		color: var(--dx-ink);
	}
	.alt.own {
		border-style: dashed;
		color: var(--dx-ink-3);
	}
	.struck .words {
		color: var(--dx-ink-3);
		text-decoration: line-through 1.5px var(--dx-ink-2);
	}
	.struck .n {
		color: var(--dx-ink-3);
	}
	.undo {
		color: var(--dx-ink);
	}
	.struck .note {
		color: var(--dx-accent-ink);
	}
	.struck .note .mono {
		color: var(--dx-accent-ink);
	}

	/* the close */
	.close {
		margin-block-end: 14px;
	}
	.sign {
		align-items: end;
		margin-block-end: 20px;
	}
	.signed {
		display: grid;
		gap: 0;
	}
	.signature {
		font: italic 400 48px / 1.05 var(--serif);
		letter-spacing: -0.01em;
	}
	.lineage .mono {
		display: block;
	}
	.foot {
		position: relative;
		display: block;
		margin: auto calc(-1 * var(--pad)) 0 -64px;
		border-block-start: 1px solid var(--dx-line);
		background: var(--dx-pane-2);
	}
	.bar-in {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 14px var(--pad) 14px 64px;
		font-size: 13px;
	}
	.actions {
		display: inline-flex;
		align-items: center;
		gap: 6px;
	}
</style>
