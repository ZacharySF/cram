<script lang="ts">
	import Shell from './Shell.svelte';

	/** Finder: zero questions. Start straight away; CRAM picks by what you know; one chip row after the session. */
	let at = $state(0);
	let said = $state('');
	const CHIPS = ['Keep this', 'More examples', 'More questions', 'Shorter'];
</script>

<Shell
	screens={['Start', 'Lesson', 'After']}
	bind:at
	title={['Just start.', 'Implicit differentiation', 'How was that?'][at]}
	sub={['No questions first. CRAM learns as you go.', 'MATH 151 · new to you', 'One tap, or nothing.'][at]}
	next={['Start studying', 'Finish session', 'Start over'][at]}
	onnext={() => ((at = (at + 1) % 3), (said = ''))}
>
	{#if at === 0}
		<div class="due">
			<span class="m">MATH 151</span>
			<b>Implicit differentiation</b>
			<span class="dim">about 25 min · 6 cards due</span>
		</div>
	{:else if at === 1}
		<div class="lesson">
			<span class="tag">why this? new topic → solved example first</span>
			<p>Differentiate both sides of <code>x² + y² = 25</code>, treating y as a function of x:</p>
			<p class="m">2x + 2y·y′ = 0 &nbsp;→&nbsp; y′ = −x / y</p>
			<p>Now you: find y′ for <code>x² + xy = 7</code>.</p>
			<div class="acts"><button type="button">Teach me another way</button><button type="button">I know this</button></div>
		</div>
	{:else}
		<div class="after">
			<div class="chips">
				{#each CHIPS as c (c)}
					<button type="button" class:on={said === c} onclick={() => (said = c)}>{c}</button>
				{/each}
			</div>
			<p class="toast" class:show={!!said}>{said === 'Keep this' ? 'Nothing changes.' : `Noted: “${said.toLowerCase()}” from now on.`} <u>Undo</u></p>
		</div>
	{/if}
</Shell>

<style>
	.due,
	.lesson {
		display: grid;
		gap: 10px;
		inline-size: min(620px, 100%);
		padding: 28px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: var(--dx-pane);
		font-size: 16px;
		line-height: 1.5;
	}
	.due b {
		font-family: var(--dx-pixel);
		font-size: 34px;
		font-weight: 400;
	}
	.m,
	code {
		font-family: var(--dx-mono);
	}
	.dim {
		color: var(--dx-ink-3);
	}
	p {
		margin: 0;
	}
	.tag {
		justify-self: start;
		padding: 3px 8px;
		border: 1px dashed var(--dx-line-3);
		border-radius: var(--dx-r-sm);
		font: 12px var(--dx-mono);
		color: var(--dx-accent-ink);
	}
	.acts,
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.chips {
		justify-content: center;
	}
	button {
		block-size: 38px;
		padding-inline: 16px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: transparent;
		color: var(--dx-ink);
		font: 14px var(--dx-mono);
		cursor: pointer;
	}
	button.on {
		border-color: var(--dx-accent);
		background: color-mix(in oklch, var(--dx-accent) 16%, transparent);
	}
	.after {
		display: grid;
		gap: 22px;
		justify-items: center;
	}
	.toast {
		opacity: 0;
		color: var(--dx-ink-2);
		transition: opacity 300ms;
	}
	.toast.show {
		opacity: 1;
	}
</style>
