<script lang="ts">
	import { untrack } from 'svelte';
	import Btn from './Btn.svelte';
	import { notes } from './data.ts';

	/** One interactive-notes feature as a tiny live mock. */
	type F =
		| 'steps' | 'faded' | 'check' | 'cloze' | 'dial' | 'ask' | 'card' | 'figure'
		| 'predict' | 'spot' | 'peek' | 'order' | 'sure' | 'marks' | 'print' | 'explain';
	let { f }: { f: F } = $props();

	const ex = notes.find((s) => s.id === 'example')!.steps!;
	let n = $state(2);
	let pick = $state(-1);
	let open = $state(untrack(() => f === 'check'));
	let done = $state(false);
	let hide = $state(true);
	const shownTerms: Record<number, boolean> = $state({});
	let sel = $state(untrack(() => (f === 'ask' || f === 'card' ? 1 : -1)));
	let angle = $state(0.93);
	const px = $derived(5 * Math.cos(angle));
	const py = $derived(5 * Math.sin(angle));
	const slope = $derived(-px / py);
	const lit: Record<number, boolean> = $state({});
	let print = $state(false);
	let text = $state('y depends on x, so the chain rule gives a y′.');

	const sentences = [
		'Treat y as a function of x.',
		'Every y-term picks up a factor y′.',
		'Collect the y′ terms, factor, and divide.'
	];
	const cloze = [
		{ t: 'Differentiate ' },
		{ k: 'both sides' },
		{ t: ' with respect to x and treat y as a ' },
		{ k: 'function of x' },
		{ t: '. Every y-term picks up a factor ' },
		{ k: 'y′' },
		{ t: ' from the ' },
		{ k: 'chain rule' },
		{ t: '.' }
	];
	const spot = ['x² + y² = 25', '2x + 2y = 0', 'y = −x', 'Slope at (3, 4) is −1'];
	const orderRight = ['Differentiate both sides', 'Collect the y′ terms', 'Factor out y′', 'Divide'];
	const orderShown = [2, 0, 3, 1];
	let placed: number[] = $state([]);
	let miss = $state(false);
	function place(i: number) {
		if (i === placed.length) {
			placed.push(i);
			miss = false;
		} else miss = true;
	}
</script>

<div class="f">
	{#if f === 'steps'}
		<p class="q m">x³ + y³ = 6xy</p>
		<ol>{#each ex.slice(0, n) as s, i (i)}<li><span class="m">{s.math}</span><span class="dim">{s.why}</span></li>{/each}</ol>
		<div class="row">
			{#if n < ex.length}<Btn small onclick={() => n++}>Next step</Btn><Btn small kind="quiet" onclick={() => (n = ex.length)}>Show all</Btn>
			{:else}<Btn small kind="quiet" onclick={() => (n = 1)}>Start over</Btn>{/if}
		</div>
	{:else if f === 'faded'}
		<p class="q">Your turn: <span class="m">x² + y³ = 4x</span></p>
		<ol>
			<li class="m">2x + 3y²·y′ = 4</li>
			<li class="m">3y²·y′ = 4 − 2x</li>
			<li class="blank">{pick < 0 ? 'last step: ?' : ''}{#if pick >= 0}<span class="m">{['y′ = (4 − 2x)/(3y²)', 'y′ = 4 − 2x', 'y′ = (4 − 2x)/3'][pick]}</span>{/if}</li>
		</ol>
		{#if pick < 0}
			<div class="row">{#each ['y′ = (4 − 2x)/(3y²)', 'y′ = 4 − 2x', 'y′ = (4 − 2x)/3'] as c, i (c)}<Btn small onclick={() => (pick = i)}><span class="m">{c}</span></Btn>{/each}</div>
		{:else}
			<p class={pick === 0 ? 'ok' : 'bad'}>{pick === 0 ? 'Right. Next time two steps are hidden.' : 'Not quite: divide by 3y².'} <Btn small kind="quiet" onclick={() => (pick = -1)}>Again</Btn></p>
		{/if}
	{:else if f === 'check'}
		<p><b>Tangent line at a point.</b> <span class="dim">Find y′, plug the point in last, use point-slope.</span></p>
		<button type="button" class="fold" onclick={() => (open = !open)}>{open ? '▾' : '▸'} Check yourself</button>
		{#if open}
			<p>Slope of <span class="m">x² + y² = 25</span> at (−3, 4)?</p>
			{#if !done}<div class="row"><Btn small onclick={() => (done = true)}>Show answer</Btn></div>
			{:else}<p><b class="m ok">3/4</b> <span class="dim">y′ = −x/y = 3/4</span> <Btn small>Make a card</Btn></p>{/if}
		{/if}
	{:else if f === 'cloze'}
		<p class="para">
			{#each cloze as c, i (i)}{#if c.k}{#if hide && !shownTerms[i]}<button type="button" class="gap" onclick={() => (shownTerms[i] = true)}>{'\u2007'.repeat(c.k.length)}</button>{:else}<b>{c.k}</b>{/if}{:else}{c.t}{/if}{/each}
		</p>
		<div class="row"><Btn small on={hide} onclick={() => { hide = !hide; for (const k in shownTerms) delete shownTerms[k]; }}>Hide key terms</Btn><span class="dim">Tap a blank to show it.</span></div>
	{:else if f === 'dial'}
		<p><b>The method.</b> Differentiate → collect y′ → factor → divide.
			{#if !open}<button type="button" class="more" onclick={() => (open = true)}>more ▸</button>{/if}
		</p>
		{#if open}
			<p class="dim">Differentiate both sides with respect to x: the chain rule puts a y′ on every y-term and xy needs the product rule. Move every y′ term to the left, factor y′ out, and divide; the answer is usually in x and y. <span class="ref">Stewart pp. 209–210</span>
				<button type="button" class="more" onclick={() => (open = false)}>less ▴</button></p>
		{/if}
	{:else if f === 'ask' || f === 'card'}
		<p class="dim">Select a sentence:</p>
		{#each sentences as s, i (s)}<button type="button" class="sent" class:sel={sel === i} onclick={() => { sel = i; done = false; }}>{s}</button>{/each}
		{#if sel >= 0 && !done}
			<div class="selbar"><Btn small on={f === 'ask'} onclick={() => f === 'ask' && (done = true)}>New chat from this</Btn><Btn small>Quote</Btn><Btn small on={f === 'card'} onclick={() => f === 'card' && (done = true)}>Make a card</Btn></div>
		{/if}
		{#if done && f === 'ask'}
			<div class="bubble"><span class="who">Tutor</span>Because y is really y(x). Differentiating y² is the chain rule: 2y, times the inside’s derivative, y′.</div>
		{:else if done}
			<div class="cardmock"><span>Front: Why does every y-term pick up y′?</span><span class="dim">Back: {sentences[sel]}</span><span class="ref">Source: Stewart p. 209</span></div>
		{/if}
	{:else if f === 'figure'}
		<div class="fig">
			<svg viewBox="-7 -7 14 14" width="170" height="170" aria-label="Circle with a tangent line">
				<line x1="-7" y1="0" x2="7" y2="0" class="axis" /><line x1="0" y1="-7" x2="0" y2="7" class="axis" />
				<circle r="5" class="curve" />
				<line x1={px - 4} y1={-(py + slope * -4)} x2={px + 4} y2={-(py + slope * 4)} class="tan" />
				<circle cx={px} cy={-py} r="0.35" class="pt" />
			</svg>
			<div class="side">
				<span class="m">x² + y² = 25</span>
				<span>Point ({px.toFixed(1)}, {py.toFixed(1)})</span>
				<span>Slope <span class="m">−x/y</span> = <b class="ok">{slope.toFixed(2)}</b></span>
				<input type="range" min="0.2" max="2.9" step="0.01" bind:value={angle} aria-label="Move the point" />
			</div>
		</div>
	{:else if f === 'predict'}
		<pre><code>void bump(int n) {'{'} n++; {'}'}
int main() {'{'}
  int a = 4;
  bump(a);
  cout &lt;&lt; a;
{'}'}</code></pre>
		<div class="row"><span>What prints?</span>{#each ['4', '5'] as c, i (c)}<Btn small on={pick === i} onclick={() => (pick = i)}>{c}</Btn>{/each}</div>
		{#if pick >= 0}<p class={pick === 0 ? 'ok' : 'bad'}>Prints 4: bump got a copy of a (pass by value).</p>{/if}
	{:else if f === 'spot'}
		<p class="dim">Tap the step where it goes wrong.</p>
		{#each spot as s, i (s)}<button type="button" class="sent m" class:sel={pick === i} class:badbg={pick === 1 && i === 1} onclick={() => (pick = i)}>{i + 1}. {s}</button>{/each}
		{#if pick >= 0}<p class={pick === 1 ? 'ok' : 'bad'}>{pick === 1 ? 'Yes: 2y should be 2y·y′.' : 'That step follows. Look earlier.'}</p>{/if}
	{:else if f === 'peek'}
		<p>Factor y′ out and divide <button type="button" class="cite" onclick={() => (open = !open)}>[p. 210]</button>.</p>
		{#if open}
			<div class="page"><span class="dim">Stewart · p. 210</span><span><b>EXAMPLE 2</b> (a) Find y′ if x³ + y³ = 6xy.</span><mark>Now we solve for y′: y′(y² − 2x) = 2y − x²</mark><span class="ref">Open in reader →</span></div>
		{/if}
	{:else if f === 'order'}
		<p class="dim">Tap the steps in order.</p>
		<div class="row wrap">{#each orderShown as i (i)}<Btn small on={placed.includes(i)} onclick={() => place(i)}>{orderRight[i]}</Btn>{/each}</div>
		<ol>{#each placed as i (i)}<li>{orderRight[i]}</li>{/each}</ol>
		{#if miss}<p class="bad">Not yet: what comes first?</p>{:else if placed.length === 4}<p class="ok">In order. <Btn small kind="quiet" onclick={() => (placed = [])}>Again</Btn></p>{/if}
	{:else if f === 'sure'}
		<p><b>Common mistakes.</b> <span class="dim">Never drop y′; product rule on xy; plug in last.</span></p>
		<div class="row"><span>How sure are you?</span><Btn small on={pick === 0} onclick={() => (pick = 0)}>Got it</Btn><Btn small on={pick === 1} onclick={() => (pick = 1)}>Shaky</Btn></div>
		{#if pick === 1}<p class="dim">Marked shaky. The plan and the tutor come back to it.</p>{:else if pick === 0}<p class="dim">Noted.</p>{/if}
	{:else if f === 'marks'}
		<p class="dim">Tap a sentence to highlight it.</p>
		{#each sentences as s, i (s)}<button type="button" class="sent" class:hl={lit[i]} onclick={() => (lit[i] = !lit[i])}>{s}</button>{/each}
		<p class="dim">{Object.values(lit).filter(Boolean).length} highlights · kept when the notes are rewritten</p>
	{:else if f === 'print'}
		<div class="row"><Btn small on={!print} onclick={() => (print = false)}>Screen</Btn><Btn small on={print} onclick={() => (print = true)}>Print</Btn></div>
		<div class:paper={print}>
			<p>Every y-term picks up a factor {#if print}<span class="line">______</span>{:else}<b>y′</b>{/if}.</p>
			<p>Check: slope of <span class="m">x² + y² = 25</span> at (3, 4)? {#if print}<span class="line">______</span>{:else}<b class="ok">−3/4</b>{/if}</p>
			{#if print}<p class="foot">Answers on the last page</p>{/if}
		</div>
	{:else if f === 'explain'}
		<p>In your own words: why does <span class="m">y²</span> become <span class="m">2y·y′</span>?</p>
		<textarea bind:value={text} rows="2" aria-label="Your explanation"></textarea>
		<div class="row"><Btn small onclick={() => (done = true)}>Check</Btn></div>
		{#if done}<p class="dim"><b class="ok">2 of 3 key points.</b> Missing: it is the chain rule on y(x)².</p>{/if}
	{/if}
</div>

<style>
	.f {
		display: grid;
		align-content: start;
		gap: 8px;
		block-size: 100%;
		padding: 18px 22px;
		overflow: auto;
		scrollbar-width: thin;
		background: var(--dx-ground);
		color: var(--dx-ink);
		font: 14px/1.5 var(--dx-sans);
	}
	p {
		margin: 0;
	}
	.q {
		font-weight: 600;
	}
	.m {
		font-family: 'Times New Roman', 'Liberation Serif', serif;
		font-size: 15px;
	}
	.dim {
		color: var(--dx-ink-3);
		font-size: 13px;
	}
	ol {
		display: grid;
		gap: 4px;
		margin: 0;
		padding-inline-start: 20px;
	}
	li {
		display: flex;
		flex-wrap: wrap;
		gap: 2px 10px;
		align-items: baseline;
	}
	.blank {
		min-block-size: 24px;
		border-block-end: 1px dashed var(--dx-line-3);
		color: var(--dx-ink-3);
	}
	.row {
		display: flex;
		align-items: center;
		gap: 6px;
	}
	.wrap {
		flex-wrap: wrap;
	}
	.ok {
		color: oklch(0.8 0.13 var(--dx-right-h));
	}
	.bad {
		color: oklch(0.72 0.16 var(--dx-wrong-h));
	}
	.fold,
	.more,
	.cite {
		justify-self: start;
		padding: 0;
		border: 0;
		background: none;
		color: var(--dx-accent);
		font: 12px var(--dx-mono);
		cursor: pointer;
	}
	.ref {
		font: 11px var(--dx-mono);
		color: var(--dx-accent);
	}
	.para {
		line-height: 1.9;
	}
	.gap {
		padding: 0 4px;
		border: 0;
		border-block-end: 1px solid var(--dx-accent);
		background: radial-gradient(color-mix(in oklch, var(--dx-accent) 35%, transparent) 0.7px, transparent 1.1px) 0 0 / 3px 3px;
		font: inherit;
		cursor: pointer;
	}
	.sent {
		justify-self: start;
		padding: 3px 6px;
		border: 1px solid transparent;
		border-radius: 4px;
		background: none;
		color: var(--dx-ink);
		font: inherit;
		text-align: start;
		cursor: pointer;
	}
	.sent:hover {
		border-color: var(--dx-line-3);
	}
	.sel {
		background: color-mix(in oklch, var(--dx-accent) 22%, transparent);
	}
	.badbg {
		background: color-mix(in oklch, oklch(0.6 0.18 var(--dx-wrong-h)) 30%, transparent);
	}
	.hl {
		background: color-mix(in oklch, oklch(0.85 0.15 90) 30%, transparent);
	}
	.selbar {
		display: flex;
		gap: 4px;
		padding: 4px;
		justify-self: start;
		border: 1px solid var(--dx-line-2);
		border-radius: 4px;
		background: var(--dx-pane-solid, var(--dx-pane));
	}
	.bubble,
	.cardmock,
	.page {
		display: grid;
		gap: 4px;
		padding: 10px 12px;
		border: 1px solid var(--dx-line-2);
		border-radius: 4px;
		background: var(--dx-pane);
		font-size: 13px;
	}
	.bubble {
		border-color: var(--dx-chat);
	}
	.who {
		font: 11px var(--dx-mono);
		color: var(--dx-chat);
	}
	mark {
		background: color-mix(in oklch, oklch(0.85 0.15 90) 35%, transparent);
		color: var(--dx-ink);
	}
	.fig {
		display: flex;
		gap: 20px;
		align-items: center;
	}
	.axis {
		stroke: var(--dx-line-3);
		stroke-width: 0.05;
	}
	.curve {
		fill: none;
		stroke: var(--dx-ink-2);
		stroke-width: 0.08;
	}
	.tan {
		stroke: var(--dx-accent);
		stroke-width: 0.1;
	}
	.pt {
		fill: var(--dx-accent);
	}
	.side {
		display: grid;
		gap: 6px;
	}
	input[type='range'] {
		accent-color: var(--dx-accent);
	}
	pre {
		margin: 0;
		padding: 10px 12px;
		border: 1px solid var(--dx-line);
		background: var(--dx-sunk);
		font: 12.5px/1.45 var(--dx-mono);
	}
	.paper {
		display: grid;
		gap: 6px;
		padding: 12px 14px;
		background: #f4f1ea;
		color: #1a1a1a;
	}
	.paper .ok {
		color: inherit;
	}
	.line {
		letter-spacing: 1px;
	}
	.foot {
		font: 11px var(--dx-mono);
		color: #666;
	}
	textarea {
		padding: 8px;
		border: 1px solid var(--dx-line-3);
		border-radius: 4px;
		background: var(--dx-sunk);
		color: var(--dx-ink);
		font: inherit;
		resize: none;
	}
</style>
