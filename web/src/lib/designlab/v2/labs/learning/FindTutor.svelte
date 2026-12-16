<script lang="ts">
	import Reveal from './Reveal.svelte';
	import Shell from './Shell.svelte';

	/** Finder: pick a tutor character (ASCII art) and how strict; a sample first message shows what you'd get. */
	const TUTORS = [
		{ name: 'Coach', style: 'Socratic', art: ' (•_•)\n <)  )╯\n  /  \\', recipe: 'socratic', says: 'Before I explain: what do you think dy/dx means when y isn’t written alone?' },
		{ name: 'Explainer', style: 'Teach', art: ' (^‿^)\n /|≡|\\\n  / \\', recipe: 'show', says: 'Here’s a solved one first: x² + y² = 25 gives 2x + 2y·y′ = 0, so y′ = −x/y. Your turn next.' },
		{ name: 'Drill', style: 'Drill', art: ' [ò_ó]\n <|#|>\n  | |', recipe: 'cards', says: 'Quick fire. 1 of 10: d/dx of y² is…?' },
		{ name: 'Quiet', style: 'Just answer', art: ' (-_-)\n  |_|\n  | |', recipe: 'solo', says: 'y′ = −x / y.' }
	];
	const STRICT = ['Gentle', 'Firm', 'Strict'];
	const TAIL = ['Nice try. ', '', 'Not quite. '];
	let at = $state(0);
	let t = $state(0);
	let s = $state(1);
</script>

<Shell screens={['Tutor', 'Your style']} bind:at title={at ? '' : 'Who should teach you?'} sub={at ? '' : 'Pick one. You can switch in any chat.'} next={at ? 'Start over' : 'This one'} onnext={() => (at = at ? 0 : 1)}>
	{#if at === 0}
		<div class="pick">
			<div class="row">
				{#each TUTORS as x, i (x.name)}
					<button type="button" class="tutor" class:on={t === i} onclick={() => (t = i)}>
						<pre>{x.art}</pre>
						<b>{x.name}</b><i>{x.style}</i>
					</button>
				{/each}
			</div>
			<div class="seg" role="radiogroup" aria-label="How strict">
				{#each STRICT as x, i (x)}<button type="button" role="radio" aria-checked={s === i} class:on={s === i} onclick={() => (s = i)}>{x}</button>{/each}
			</div>
			<p class="say"><span class="who">{TUTORS[t].name}</span>{s === 2 && t === 0 ? TAIL[2] : ''}{TUTORS[t].says}</p>
		</div>
	{:else}
		<Reveal id={TUTORS[t].recipe} rules={[`${TUTORS[t].style} · ${STRICT[s].toLowerCase()}`]} levers={false} />
	{/if}
</Shell>

<style>
	.pick {
		display: grid;
		justify-items: center;
		gap: 22px;
	}
	.row {
		display: flex;
		gap: 16px;
	}
	button {
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: transparent;
		color: var(--dx-ink);
		font: 13px var(--dx-mono);
		cursor: pointer;
	}
	.tutor {
		display: grid;
		justify-items: center;
		gap: 6px;
		inline-size: 190px;
		padding: 22px 10px;
		background: var(--dx-pane-solid);
		transition: transform 300ms var(--dx-ease);
	}
	.tutor:hover {
		transform: translateY(-6px) rotateX(5deg) rotateY(-4deg);
	}
	.tutor.on {
		border-color: var(--dx-accent);
	}
	pre {
		margin: 0 0 8px;
		font: 20px/1.15 var(--dx-mono);
		color: var(--dx-accent-ink);
	}
	b {
		font: 400 24px var(--dx-pixel);
	}
	i {
		font-style: normal;
		color: var(--dx-ink-3);
	}
	.seg {
		display: flex;
	}
	.seg button {
		block-size: 34px;
		padding-inline: 18px;
		border-radius: 0;
		margin-inline-start: -1px;
	}
	.seg button:first-child {
		border-radius: var(--dx-r) 0 0 var(--dx-r);
	}
	.seg button:last-child {
		border-radius: 0 var(--dx-r) var(--dx-r) 0;
	}
	.seg .on {
		position: relative;
		border-color: var(--dx-accent);
		background: color-mix(in oklch, var(--dx-accent) 18%, transparent);
	}
	.say {
		inline-size: min(640px, 100%);
		margin: 0;
		padding: 14px 16px;
		border-inline-start: 2px solid var(--dx-chat);
		background: var(--dx-pane);
		line-height: 1.5;
	}
	.who {
		display: block;
		font: 11px var(--dx-mono);
		text-transform: uppercase;
		letter-spacing: 0.1em;
		color: var(--dx-chat-ink);
	}
</style>
