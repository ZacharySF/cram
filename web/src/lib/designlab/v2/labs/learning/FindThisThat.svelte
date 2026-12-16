<script lang="ts">
	import Reveal from './Reveal.svelte';
	import Shell from './Shell.svelte';

	/** Finder: this or that, on his own units. Each screen teaches one idea two ways; he clicks the one he'd rather study from. */
	let at = $state(0);
	let picks = $state<number[]>([]);
	const ROUNDS = [
		{ unit: 'MATH 151 · Implicit differentiation', rules: ['Solved example first', 'Let me try first'] },
		{ unit: 'MATH 151 · Limits at infinity and asymptotes', rules: ['Always show a picture first', 'Formulas, no pictures'] },
		{ unit: 'CSCE · Functions, scope & parameter passing', rules: ['Short notes', 'In-depth notes'] }
	];
	function pick(side: number) {
		picks = [...picks.slice(0, at), side];
		setTimeout(() => (at = Math.min(at + 1, 3)), 300);
	}
	const rules = $derived(picks.map((p, i) => ROUNDS[i].rules[p]));
</script>

<Shell screens={['Examples', 'Pictures', 'Notes', 'Your style']} bind:at title={at < 3 ? 'Which would you rather study from?' : ''} sub={ROUNDS[at]?.unit ?? ''} next={at < 3 ? 'Skip' : 'Start over'} onnext={() => (at < 3 ? (at += 1) : ((at = 0), (picks = [])))}>
	{#if at < 3}
		<div class="pair">
			{#each [0, 1] as side (side)}
				<button type="button" class="panel" class:on={picks[at] === side} onclick={() => pick(side)}>
					{#if at === 0 && side === 0}
						<span class="k">Solved example</span>
						<p>Find <em>dy/dx</em> for <code>x² + y² = 25</code>.</p>
						<p class="m">2x + 2y·y′ = 0</p>
						<p class="m">y′ = −x / y</p>
						<p>At (3, 4): <code>y′ = −3/4</code>.</p>
					{:else if at === 0}
						<span class="k">Try it first</span>
						<p>The circle <code>x² + y² = 25</code>.</p>
						<p>What is the slope at <code>(3, 4)</code>?</p>
						<span class="ans">y′ = <u>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</u></span>
						<p class="dim">Stuck? Ask for one step.</p>
					{:else if at === 1 && side === 0}
						<span class="k">Picture</span>
						<svg viewBox="0 0 240 150" aria-hidden="true">
							<line x1="0" y1="45" x2="240" y2="45" class="asym" />
							<line x1="90" y1="0" x2="90" y2="150" class="asym" />
							<path d="M0 62 C40 60 70 70 84 140 M96 0 C110 25 150 40 240 47" class="curve" />
							<text x="200" y="38">y = 2</text>
						</svg>
						<p>As x grows, the curve hugs <code>y = 2</code>.</p>
					{:else if at === 1}
						<span class="k">Formula</span>
						<p class="m">lim (2x + 1)/(x − 3)</p>
						<p class="m">= lim (2 + 1/x)/(1 − 3/x)</p>
						<p class="m">= 2</p>
						<p>Divide by the highest power of x.</p>
					{:else if side === 0}
						<span class="k">Short note</span>
						<ul>
							<li>By value: a copy.</li>
							<li>By reference <code>&amp;</code>: the original.</li>
							<li>Locals die at <code>{'}'}</code>.</li>
						</ul>
					{:else}
						<span class="k">In-depth note</span>
						<p>Passing <code>int x</code> copies the value, so changes stay inside the function. <code>int&amp; x</code> binds to the caller's variable: changes are seen outside. Use <code>const&amp;</code> for big objects you only read.</p>
						<pre>void bump(int&amp; n) {'{'} n++; {'}'}
int a = 1; bump(a); // a == 2</pre>
					{/if}
				</button>
			{/each}
		</div>
	{:else}
		<Reveal id={picks[2] === 1 ? 'deep' : picks[0] === 1 ? 'quiz' : 'show'} {rules} />
	{/if}
</Shell>

<style>
	.pair {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 24px;
		inline-size: min(900px, 100%);
	}
	.panel {
		display: grid;
		align-content: start;
		gap: 10px;
		min-block-size: 330px;
		padding: 26px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: var(--dx-pane);
		color: var(--dx-ink);
		font: 16px/1.5 var(--dx-sans);
		text-align: start;
		cursor: pointer;
		transition: transform 300ms var(--dx-ease), border-color 200ms;
	}
	.panel:hover {
		transform: translateY(-4px);
		border-color: var(--dx-line-3);
	}
	.panel.on {
		border-color: var(--dx-accent);
	}
	.k {
		font-family: var(--dx-mono);
		font-size: 12px;
		text-transform: uppercase;
		letter-spacing: 0.1em;
		color: var(--dx-accent-ink);
	}
	p,
	ul {
		margin: 0;
	}
	.m,
	code,
	pre,
	.ans {
		font-family: var(--dx-mono);
		font-size: 15px;
	}
	pre {
		margin: 0;
		padding: 10px;
		background: var(--dx-sunk);
		border: 1px solid var(--dx-line);
	}
	.dim {
		color: var(--dx-ink-3);
		font-size: 14px;
	}
	svg {
		inline-size: 100%;
		block-size: 160px;
	}
	.asym {
		stroke: var(--dx-ink-3);
		stroke-dasharray: 4 4;
	}
	.curve {
		fill: none;
		stroke: var(--dx-accent);
		stroke-width: 2.5;
	}
	text {
		fill: var(--dx-ink-2);
		font: 12px var(--dx-mono);
	}
</style>
