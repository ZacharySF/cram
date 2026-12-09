<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import Plus from '@lucide/svelte/icons/plus';
	import Markdown from '#lib/components/Markdown.svelte';
	import PkButton from '../picked/PkButton.svelte';
	import PkFrame from '../picked/PkFrame.svelte';
	import { COURSE } from '../data.ts';
	import { EDIT } from './data.ts';

	/**
	 * q33 B: edit in place: the card itself, as it shows in review; click any text on it to change it. The front is
	 * being typed, its math already rendered up to the caret; the back and why wait, outlined, for a click.
	 */
	const TYPED = '\\dfrac{dz}{dt}';
</script>

<PkFrame>
	<div class="focus">
		<header class="top">
			<span class="close"><X /></span>
			<span class="pk-soft">{COURSE.code} · editing a card</span>
			<span class="grow"></span>
			<span class="kind">Basic<ChevronDown /></span>
			<PkButton variant="primary">Done</PkButton>
		</header>

		<main class="stage">
			<article class="card pk-pane">
				<span class="pk-label">{EDIT.unit}</span>
				<div class="front editing">
					<Markdown text={EDIT.front} inline /><span class="caret"></span>
					<span class="src pk-faint">math · {TYPED}</span>
				</div>
				<div class="back">
					<div class="answer can"><Markdown text={EDIT.back} /></div>
					<div class="why can"><span class="pk-label">Why</span><Markdown text={EDIT.why} /></div>
					<span class="add pk-faint"><Plus />Add a hint</span>
				</div>
			</article>
			<p class="pk-faint tip">Click any text on the card to change it. Type <span class="pk-kbd">$</span> to write math; it renders as you go.</p>
		</main>
	</div>
</PkFrame>

<style>
	.focus {
		block-size: 100%;
		display: grid;
		grid-template-rows: auto 1fr;
	}
	.top {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 14px 18px;
	}
	.close {
		display: inline-grid;
		place-items: center;
		inline-size: 32px;
		block-size: 32px;
		border-radius: 999px;
		color: var(--dx-ink-2);
	}
	.close :global(svg) {
		inline-size: 18px;
		block-size: 18px;
	}
	.grow {
		flex: 1;
	}
	.kind {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		block-size: 32px;
		padding: 0 12px 0 14px;
		border: 1px solid var(--dx-line-2);
		border-radius: 999px;
		background: var(--dx-sunk);
		font: 500 13.5px / 1 var(--pk-ui);
	}
	.kind :global(svg) {
		inline-size: 15px;
		block-size: 15px;
		color: var(--dx-ink-3);
	}
	.stage {
		display: grid;
		justify-items: center;
		align-content: start;
		gap: 18px;
		padding: 130px 16px 40px;
	}
	.card {
		inline-size: 720px;
		display: grid;
		gap: 22px;
		padding: 30px 34px 30px;
		background: var(--dx-pane-solid, var(--dx-pane));
	}
	.front {
		position: relative;
		margin: -10px -12px;
		padding: 10px 12px;
		font: 400 22px / 1.5 var(--pk-ui);
		color: var(--dx-ink);
	}
	.editing {
		border-radius: 8px;
		background: var(--dx-sunk);
		box-shadow: 0 0 0 1px var(--dx-accent);
	}
	.caret {
		display: inline-block;
		inline-size: 2px;
		block-size: 1.15em;
		margin-inline-start: 2px;
		vertical-align: -0.2em;
		background: var(--dx-accent);
	}
	.src {
		position: absolute;
		inset-block-end: -11px;
		inset-inline-end: 12px;
		padding: 1px 9px;
		border: 1px solid var(--dx-line-2);
		border-radius: 999px;
		background: var(--dx-pane-solid, var(--dx-pane));
		font: 500 11.5px / 1.5 var(--pk-ui);
	}
	.back {
		display: grid;
		gap: 14px;
		padding-block-start: 20px;
		border-block-start: 1px solid var(--dx-line-2);
	}
	.can {
		margin: -8px -12px;
		padding: 8px 12px;
		border-radius: 8px;
		outline: 1px dashed color-mix(in oklch, var(--dx-line-3) 70%, transparent);
	}
	.answer {
		font-size: 18px;
		line-height: 1.5;
	}
	.why {
		display: grid;
		gap: 4px;
		margin-block-start: 8px;
		font-size: 14.5px;
		line-height: 1.55;
		color: var(--dx-ink-2);
	}
	.add {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		margin-block-start: 4px;
		font-size: 13.5px;
	}
	.add :global(svg) {
		inline-size: 14px;
		block-size: 14px;
	}
	.tip {
		margin: 0;
		font-size: 13.5px;
		display: flex;
		align-items: center;
		gap: 6px;
	}
</style>
