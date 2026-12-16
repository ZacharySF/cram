<script lang="ts">
	/** One comfort setting switched on, shown on the same small lesson card so the difference is the only change. */
	type Kind = 'read' | 'bigger' | 'bursts' | 'calm' | 'plain' | 'typed' | 'notimer' | 'focus';
	let { kind }: { kind: Kind } = $props();
	const WORDS = 'Treat y as a function of x, then take the slope of both sides.'.split(' ');
	let playing = $state(true);
	let w = $state(3);
	$effect(() => {
		if (kind !== 'read' || !playing) return;
		const t = setInterval(() => (w = (w + 1) % WORDS.length), 380);
		return () => clearInterval(t);
	});
</script>

<div class="mock" class:big={kind === 'bigger'} class:calm={kind === 'calm'}>
	{#if kind !== 'calm' && kind !== 'focus'}
		<div class="bar"><span>MATH 151 · Implicit differentiation</span>{#if kind === 'bursts'}<span class="timer"><span style:width="70%"></span></span><span>7 of 10 min</span>{:else if kind === 'notimer'}<span class="hi">no timer · take your time</span>{:else}<span>Streak 6 · 4:12</span>{/if}</div>
	{:else if kind === 'calm'}
		<div class="bar soft"><span>Whenever you’re ready.</span><span>4 cards today</span></div>
	{/if}
	<div class="card" class:solo={kind === 'focus'}>
		{#if kind === 'read'}
			<button type="button" class="play" onclick={() => (playing = !playing)}>{playing ? '❚❚ Reading aloud' : '▶ Read it to me'}</button>
			<p>{#each WORDS as word, i (i)}<span class:now={i === w}>{word}</span>{' '}{/each}</p>
		{:else if kind === 'plain'}
			<p class="was">Implicitly differentiate both sides with respect to x, applying the chain rule to terms in y.</p>
			<p><span class="hi">Simpler:</span> Take the slope of both sides. Every y gets a y′ next to it.</p>
		{:else if kind === 'typed'}
			<p>Find y′ for <code>x² + y² = 25</code>.</p>
			<div class="input">y′ = −x / y<span class="caret"></span></div>
		{:else}
			<p>{WORDS.join(' ')}</p>
			<p class="m">2x + 2y·y′ = 0 → y′ = −x / y</p>
		{/if}
		{#if kind === 'bursts'}<p class="hi">Break after this card.</p>{/if}
		{#if kind === 'calm'}<p class="soft">Not yet. Here’s the step you missed.</p>{/if}
	</div>
	{#if kind === 'focus'}<span class="esc">Esc shows everything else</span>{/if}
</div>

<style>
	.mock {
		display: grid;
		align-content: start;
		gap: 14px;
		block-size: 100%;
		padding: 18px 22px;
		background: var(--dx-ground);
		color: var(--dx-ink);
		font: 15px/1.5 var(--dx-sans);
	}
	.big {
		font-size: 21px;
	}
	.bar {
		display: flex;
		align-items: center;
		flex-direction: row-reverse;
		justify-content: flex-end;
		gap: 12px;
		padding-block-end: 10px;
		border-block-end: 1px solid var(--dx-line);
		font: 12px var(--dx-mono);
		color: var(--dx-ink-3);
	}
	.big .bar {
		font-size: 15px;
	}
	.timer {
		flex: 1;
		block-size: 6px;
		border: 1px solid var(--dx-line-2);
	}
	.timer span {
		display: block;
		block-size: 100%;
		background: var(--dx-accent);
	}
	.card {
		display: grid;
		gap: 10px;
		padding: 18px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: var(--dx-pane);
	}
	.solo {
		margin-block-start: 40px;
		border-color: var(--dx-line-3);
	}
	.calm .card {
		border-color: var(--dx-line);
	}
	p {
		margin: 0;
	}
	.m,
	code,
	.input {
		font-family: var(--dx-mono);
	}
	.now {
		background: color-mix(in oklch, var(--dx-accent) 35%, transparent);
	}
	.play {
		justify-self: start;
		block-size: 30px;
		padding-inline: 10px;
		border: 1px solid var(--dx-accent);
		border-radius: var(--dx-r);
		background: transparent;
		color: var(--dx-ink);
		font: 12px var(--dx-mono);
		cursor: pointer;
	}
	.was {
		color: var(--dx-ink-3);
		text-decoration: line-through;
	}
	.hi {
		color: var(--dx-accent-ink);
	}
	.soft {
		color: var(--dx-ink-2);
	}
	.input {
		padding: 8px 10px;
		border: 1px solid var(--dx-line-3);
		border-radius: var(--dx-r);
	}
	.caret {
		display: inline-block;
		inline-size: 1px;
		block-size: 1em;
		margin-inline-start: 2px;
		vertical-align: middle;
		background: var(--dx-ink);
	}
	.esc {
		justify-self: center;
		font: 12px var(--dx-mono);
		color: var(--dx-ink-3);
	}
</style>
