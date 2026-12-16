<script lang="ts">
	import Reveal from './Reveal.svelte';
	import Shell from './Shell.svelte';
	import { CAT } from './data.ts';

	/** Finder: one question per screen over an ASCII sky (tamu-etam), a thinking cat, then the reveal. */
	const QS = [
		{ q: 'When is the exam?', short: 'Exam', a: [['3 days', '[!!]'], ['2+ weeks', '[..]'], ['No exam', '[  ]']] },
		{ q: 'Notes first?', short: 'Notes', a: [['Deep notes', '[≡≡]'], ['Skip them', '[→ ]']] },
		{ q: 'Flashcards?', short: 'Cards', a: [['Yes', '[▯▯]'], ['No, quiz me', '[ ? ]']] },
		{ q: 'A tutor to chat with?', short: 'Chat', a: [['Yes', '(o.o)'], ['Only if I ask', '( - )']] }
	];
	let at = $state(0);
	let ans = $state<number[]>([]);
	let spin = $state(0);
	const SKY = Array.from({ length: 60 }, (_, i) => ({ x: (i * 37) % 100, y: (i * 53) % 100, g: i % 11 === 0 ? '=^.^=' : ['.', '*', '·', '+'][i % 4], far: i % 3 === 0 }));
	const id = $derived(
		ans[0] === 0 ? 'cram' : ans[3] === 1 ? 'solo' : ans[1] === 1 ? 'quiz' : ans[1] === 0 && ans[2] === 1 ? 'deep' : ans[2] === 0 ? 'cards' : 'show'
	);
	function choose(i: number) {
		ans = [...ans.slice(0, at), i];
		at += 1;
		if (at === QS.length) {
			spin = 1;
			const t = setInterval(() => (spin < 12 ? spin++ : (clearInterval(t), (spin = 0), (at = QS.length + 1))), 110);
		}
	}
</script>

<div class="wrap">
	<div class="sky" aria-hidden="true">
		{#each SKY as s, i (i)}<span class:far={s.far} style:left={`${s.x}%`} style:top={`${s.y}%`}>{s.g}</span>{/each}
	</div>
	<Shell
		screens={[...QS.map((q) => q.short), '…', 'Your style']}
		bind:at
		title={QS[at]?.q ?? ''}
		next={at > QS.length ? 'Start over' : 'Skip'}
		canNext={at !== QS.length}
		onnext={() => (at > QS.length ? ((at = 0), (ans = [])) : choose(1))}
	>
		{#if at < QS.length}
			<div class="choices">
				{#each QS[at].a as [label, art], i (label)}
					<button type="button" class:on={ans[at] === i} onclick={() => choose(i)}><pre>{art}</pre>{label}</button>
				{/each}
			</div>
		{:else if at === QS.length}
			<div class="think"><pre>{CAT.think}</pre><span>{'|/-\\'[spin % 4]} finding your recipe</span></div>
		{:else}
			<Reveal {id} />
		{/if}
	</Shell>
</div>

<style>
	.wrap {
		position: relative;
		block-size: 100%;
	}
	.sky {
		position: absolute;
		inset: 0;
		z-index: 1;
		pointer-events: none;
		font-family: var(--dx-mono);
		font-size: 12px;
		color: var(--dx-ink-3);
		opacity: 0.5;
	}
	.sky span {
		position: absolute;
	}
	.sky .far {
		opacity: 0.4;
	}
	.choices {
		position: relative;
		z-index: 2;
		display: flex;
		gap: 20px;
	}
	button {
		display: grid;
		justify-items: center;
		gap: 14px;
		inline-size: 220px;
		padding: 34px 16px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: var(--dx-pane-solid);
		color: var(--dx-ink);
		font: 500 17px var(--dx-sans);
		cursor: pointer;
		transition: transform 300ms var(--dx-ease), border-color 200ms;
	}
	button:hover {
		transform: translateY(-6px) rotateX(5deg) rotateY(-4deg);
		border-color: var(--dx-line-3);
	}
	button.on {
		border-color: var(--dx-accent);
	}
	pre {
		margin: 0;
		font: 30px var(--dx-pixel);
		color: var(--dx-accent-ink);
	}
	.think {
		display: grid;
		justify-items: center;
		gap: 12px;
		font-family: var(--dx-mono);
		color: var(--dx-ink-2);
	}
	.think pre {
		font: 22px/1.1 var(--dx-mono);
		color: var(--dx-ink);
	}
</style>
