<script lang="ts">
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Markdown from '#lib/components/Markdown.svelte';
	import PkCourseShell from '../people/sharing/PkCourseShell.svelte';

	/**
	 * q30 C: a source open as a reader. Textbook ch.14.pdf on the left with the passages cards came from highlighted in
	 * their unit's colour; the units this page feeds on the right, each with the cards from here. The first chain-rule
	 * card is picked, so its passage reads strongest.
	 */
	type Tone = 'chain' | 'partial' | 'gradient';
	const TONE: Record<Tone, string> = { chain: 'var(--dx-accent)', partial: 'var(--dx-a3)', gradient: 'var(--dx-a2)' };
	type Seg = { t: string; hl?: Tone; on?: boolean };

	const PAGE: Seg[][] = [
		[
			{ t: 'Recall that the chain rule for functions of a single variable gives the rule for differentiating a composite function. For functions of more than one variable it has several versions, each giving a rule for differentiating a composite function. ' },
			{ t: 'Here $\\partial f / \\partial x$ is the rate of change of $f$ as $x$ moves and $y$ is held fixed.', hl: 'partial' }
		],
		[
			{ t: 'The first version deals with the case where $z = f(x, y)$ and each of the variables $x$ and $y$ is, in turn, a function of a variable $t$. ' },
			{ t: 'Suppose that $z = f(x, y)$ is differentiable, where $x = g(t)$ and $y = h(t)$ are both differentiable functions of $t$. Then $z$ is a differentiable function of $t$ and', hl: 'chain', on: true }
		],
		[{ t: '$$\\frac{dz}{dt} = \\frac{\\partial f}{\\partial x}\\frac{dx}{dt} + \\frac{\\partial f}{\\partial y}\\frac{dy}{dt}$$', hl: 'chain', on: true }],
		[
			{ t: 'Since we often write $\\partial z / \\partial x$ in place of $\\partial f / \\partial x$, the rule can be rewritten in a more compact form. ' },
			{ t: 'Each term is the rate along one path from $t$ to $z$: one through $x$, one through $y$.', hl: 'chain' }
		],
		[
			{ t: 'A tree diagram helps you remember it: draw a branch from $z$ to each variable it depends on, then from each of those to $t$. ' },
			{ t: 'Written with the gradient, the same rule reads $\\frac{dz}{dt} = \\nabla f \\cdot \\mathbf{r}\'(t)$.', hl: 'gradient' }
		]
	];

	const FEEDS: { unit: string; tone: Tone; cards: { front: string; on?: boolean }[] }[] = [
		{
			unit: 'Chain rule',
			tone: 'chain',
			cards: [
				{ front: 'If $z = f(x, y)$ with $x = x(t)$ and $y = y(t)$, what is $\\frac{dz}{dt}$?', on: true },
				{ front: 'Why does the chain rule for $f(x(t), y(t))$ have two terms?' }
			]
		},
		{ unit: 'Partial derivatives', tone: 'partial', cards: [{ front: 'What does $\\partial f / \\partial x$ hold fixed?' }] },
		{ unit: 'Gradient & directional derivative', tone: 'gradient', cards: [{ front: 'Write $\\frac{dz}{dt}$ using $\\nabla f$.' }] }
	];
</script>

<PkCourseShell active="sources">
	<section class="screen pk-pane">
		<div class="reader">
			<header class="bar">
				<span class="back"><ArrowLeft />Sources</span>
				<span class="file">Textbook ch.14.pdf<ChevronDown /></span>
				<span class="grow"></span>
				<span class="pager"><span class="step"><ChevronLeft /></span><span class="pk-soft">Page 913</span><span class="step"><ChevronRight /></span></span>
			</header>
			<div class="scroll">
				<article class="sheet">
					<h2 class="pk-h2">14.5 &nbsp;The Chain Rule</h2>
					{#each PAGE as p, i (i)}
						<p class:display={p[0].t.startsWith('$$')}>
							{#each p as s, j (j)}
								{#if s.hl}
									<mark class:on={s.on} style:--tone={TONE[s.hl]}><Markdown text={s.t} inline /></mark>
								{:else}
									<Markdown text={s.t} inline />
								{/if}
							{/each}
						</p>
					{/each}
				</article>
			</div>
		</div>

		<aside class="feeds">
			<div class="intro">
				<h2 class="pk-h2">This page feeds 3 units</h2>
				<p class="pk-faint">Highlights show where each card came from.</p>
			</div>
			{#each FEEDS as f (f.unit)}
				<section class="unit" style:--tone={TONE[f.tone]}>
					<h3 class="pk-h3"><i class="pk-dot"></i>{f.unit}<span class="pk-faint count">{f.cards.length} card{f.cards.length === 1 ? '' : 's'} from here</span></h3>
					<ul>
						{#each f.cards as c, i (i)}
							<li class:on={c.on}><Markdown text={c.front} inline /></li>
						{/each}
					</ul>
				</section>
			{/each}
		</aside>
	</section>
</PkCourseShell>

<style>
	.screen {
		position: absolute;
		inset: 0;
		overflow: hidden;
		display: grid;
		grid-template-columns: minmax(0, 1fr) 420px;
	}
	.reader {
		display: grid;
		grid-template-rows: auto minmax(0, 1fr);
		min-inline-size: 0;
		border-inline-end: 1px solid var(--dx-line);
	}
	.bar {
		display: flex;
		align-items: center;
		gap: 18px;
		min-block-size: 60px;
		padding: 0 16px 0 20px;
		border-block-end: 1px solid var(--dx-line);
	}
	.bar :global(svg) {
		inline-size: 16px;
		block-size: 16px;
	}
	.back {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		color: var(--dx-ink-2);
		font-size: 14px;
	}
	.file {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		block-size: 32px;
		padding: 0 12px 0 14px;
		border: 1px solid var(--dx-line-2);
		border-radius: 999px;
		background: var(--dx-sunk);
		font: 500 14px / 1 var(--pk-ui);
	}
	.file :global(svg) {
		color: var(--dx-ink-3);
	}
	.grow {
		flex: 1;
	}
	.pager {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font-size: 13.5px;
	}
	.step {
		display: inline-grid;
		place-items: center;
		inline-size: 30px;
		block-size: 30px;
		border-radius: 999px;
		color: var(--dx-ink-2);
	}
	.scroll {
		overflow: hidden;
		padding: 36px 40px;
		background: var(--dx-sunk);
	}
	.sheet {
		max-inline-size: 640px;
		margin-inline: auto;
		display: grid;
		gap: 16px;
		padding: 40px 48px 56px;
		background: var(--dx-pane-solid, var(--dx-pane));
		border: 1px solid var(--dx-line);
		box-shadow: 0 18px 40px -18px oklch(0 0 0 / 0.7);
		font-size: 15.5px;
		line-height: 1.7;
		color: var(--dx-ink-2);
	}
	.sheet h2 {
		margin-block-end: 6px;
		color: var(--dx-ink);
	}
	.sheet p {
		margin: 0;
	}
	.sheet p.display {
		display: grid;
	}
	mark {
		padding: 1px 2px;
		color: var(--dx-ink);
		background: color-mix(in oklch, var(--tone) 16%, transparent);
		box-shadow: inset 0 -2px 0 color-mix(in oklch, var(--tone) 55%, transparent);
		box-decoration-break: clone;
		-webkit-box-decoration-break: clone;
	}
	mark.on {
		background: color-mix(in oklch, var(--tone) 30%, transparent);
		box-shadow: inset 0 -2px 0 var(--tone);
	}
	.display mark {
		display: block;
		padding: 2px 0;
	}
	.feeds {
		display: grid;
		align-content: start;
		gap: 26px;
		padding: 28px 28px;
		background: var(--dx-pane-solid, var(--dx-pane));
	}
	.intro {
		display: grid;
		gap: 4px;
	}
	.intro p {
		margin: 0;
		font-size: 13.5px;
	}
	.unit {
		display: grid;
		gap: 10px;
	}
	.unit h3 {
		display: flex;
		align-items: center;
		gap: 9px;
	}
	.unit .pk-dot {
		inline-size: 9px;
		block-size: 9px;
	}
	.count {
		margin-inline-start: auto;
		font: 400 12.5px / 1 var(--pk-ui);
	}
	ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 8px;
	}
	li {
		padding: 12px 14px;
		border: 1px solid var(--dx-line);
		border-inline-start: 3px solid color-mix(in oklch, var(--tone) 70%, transparent);
		background: var(--dx-sunk);
		font-size: 14px;
		line-height: 1.5;
	}
	li.on {
		border-color: var(--tone);
		background: color-mix(in oklch, var(--tone) 10%, var(--dx-sunk));
	}
</style>
