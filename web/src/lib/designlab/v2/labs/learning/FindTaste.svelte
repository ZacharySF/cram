<script lang="ts">
	import Reveal from './Reveal.svelte';
	import Shell from './Shell.svelte';

	/** Finder: a taste test. Three mini-lessons of the same idea side by side; pick one; once for a procedure, once for code. */
	let at = $state(0);
	let picks = $state<number[]>([]);
	const KINDS = ['Solved example', 'Question first', 'Picture first'];
	const UNITS = ['MATH 152 · Integration by parts', 'CSCE · Functions, scope & parameter passing'];
	let guess = $state('');
	function pick(i: number) {
		picks = [...picks.slice(0, at), i];
		setTimeout(() => (at = Math.min(at + 1, 2)), 300);
	}
</script>

<Shell screens={['Math', 'Code', 'Your style']} bind:at title={at < 2 ? 'Which one would you keep?' : ''} sub={UNITS[at] ?? ''} next={at < 2 ? 'Skip' : 'Start over'} onnext={() => (at < 2 ? (at += 1) : ((at = 0), (picks = [])))}>
	{#if at < 2}
		<div class="row">
			{#each KINDS as k, i (k)}
				<div class="lesson" class:on={picks[at] === i}>
					<span class="k">{k}</span>
					{#if at === 0 && i === 0}
						<p class="m">∫ x·eˣ dx</p>
						<p>u = x, dv = eˣ dx</p>
						<p class="m">= x·eˣ − ∫ eˣ dx</p>
						<p class="m">= eˣ(x − 1) + C</p>
					{:else if at === 0 && i === 1}
						<p>In <span class="m">∫ x·eˣ dx</span>, which part is <b>u</b>?</p>
						<div class="opts">
							{#each ['x', 'eˣ'] as o (o)}<button type="button" class:on={guess === o} onclick={() => (guess = o)}>{o}</button>{/each}
						</div>
						{#if guess}<p class="dim">{guess === 'x' ? 'Yes: it gets simpler when you differentiate.' : 'Try again: what gets simpler?'}</p>{/if}
					{:else if at === 0}
						<svg viewBox="0 0 160 100" aria-hidden="true">
							<rect x="10" y="10" width="140" height="80" class="box" />
							<path d="M10 90 C60 85 100 40 150 10" class="curve" />
							<text x="95" y="75">∫ v du</text>
							<text x="25" y="30">∫ u dv</text>
						</svg>
						<p>The rectangle <span class="m">uv</span> splits into the two integrals.</p>
					{:else if i === 0}
						<pre>void bump(int&amp; n) {'{'} n++; {'}'}
int a = 1;
bump(a);   // a is now 2</pre>
						<p>The <span class="m">&amp;</span> means bump edits <i>a</i> itself.</p>
					{:else if i === 1}
						<pre>void bump(int n) {'{'} n++; {'}'}
int a = 1; bump(a);
cout &lt;&lt; a;</pre>
						<p>What prints? <b>1</b> or <b>2</b>?</p>
					{:else}
						<div class="frames">
							<span>main <b>a = 2</b></span>
							<span class="arrow">↑ same box</span>
							<span>bump <b>n → a</b></span>
						</div>
						<p>A reference is a second name for the same box.</p>
					{/if}
					<button type="button" class="keep" onclick={() => pick(i)}>Keep this one</button>
				</div>
			{/each}
		</div>
	{:else}
		<Reveal id="show" rules={[...new Set(picks.map((p) => `Write like: ${KINDS[p].toLowerCase()}`))]} levers={false} />
	{/if}
</Shell>

<style>
	.row {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 18px;
		inline-size: min(1100px, 100%);
	}
	.lesson {
		display: grid;
		grid-template-rows: auto 1fr auto auto;
		align-content: start;
		gap: 10px;
		min-block-size: 340px;
		padding: 22px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: var(--dx-pane);
		font-size: 15px;
		line-height: 1.5;
	}
	.lesson > :nth-child(2) {
		align-self: start;
	}
	.lesson.on {
		border-color: var(--dx-accent);
	}
	.k {
		font-family: var(--dx-mono);
		font-size: 12px;
		text-transform: uppercase;
		letter-spacing: 0.1em;
		color: var(--dx-accent-ink);
	}
	p {
		margin: 0;
	}
	.m,
	pre {
		font-family: var(--dx-mono);
	}
	pre {
		margin: 0;
		padding: 10px;
		font-size: 13px;
		background: var(--dx-sunk);
		border: 1px solid var(--dx-line);
	}
	.dim {
		color: var(--dx-ink-3);
		font-size: 13px;
	}
	button {
		block-size: 34px;
		padding-inline: 12px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: transparent;
		color: var(--dx-ink);
		font: 13px var(--dx-mono);
		cursor: pointer;
	}
	button.on {
		border-color: var(--dx-accent);
	}
	.opts {
		display: flex;
		gap: 8px;
	}
	.keep {
		justify-self: start;
	}
	.on .keep {
		background: var(--dx-ink);
		color: var(--dx-ground);
	}
	svg {
		inline-size: 100%;
		block-size: 120px;
	}
	.box {
		fill: none;
		stroke: var(--dx-line-3);
	}
	.curve {
		fill: none;
		stroke: var(--dx-accent);
		stroke-width: 2;
	}
	text {
		fill: var(--dx-ink-2);
		font: 10px var(--dx-mono);
	}
	.frames {
		display: grid;
		gap: 4px;
		font-family: var(--dx-mono);
		font-size: 13px;
	}
	.frames span:not(.arrow) {
		padding: 8px;
		border: 1px solid var(--dx-line-3);
	}
	.arrow {
		color: var(--dx-accent-ink);
		text-align: center;
	}
</style>
