<script lang="ts">
	import Btn from './Btn.svelte';
	import { likeThis, quiz } from './data.ts';

	/** Where "New one like this" sits: under the feedback, in a ⋯ menu, on each result row, or in the tutor chat. Live. */
	type Place = 'under' | 'menu' | 'results' | 'tutor';
	let { place = 'under' }: { place?: Place } = $props();

	type Made = { q: string; harder: boolean; after: number };
	const made: Made[] = $state([]);
	let si = 0;
	let hi = 0;
	let menu = $state(false);
	function make(harder: boolean, after = 0) {
		const q = harder ? likeThis.harder[hi++ % 3] : likeThis.same[si++ % 3];
		made.push({ q, harder, after });
		menu = false;
	}
	const rows = [{ q: quiz[1].q, ok: true }, { q: likeThis.base, ok: false }, { q: quiz[2].q, ok: true }, { q: 'Find y′ for y³ = x² + 1.', ok: false }];
</script>

{#snippet item(m: Made)}
	<div class="newq">
		<span class="tag">{m.harder ? 'Harder · Level 3' : 'New · Level 2'} · checked</span>
		<span class="m">{m.q}</span>
	</div>
{/snippet}

<div class="wrap">
	{#if place === 'under' || place === 'menu'}
		<div class="qcard">
			<div class="top">
				<span class="tag">Question 2 of 8 · Level 2</span>
				{#if place === 'menu'}
					<button type="button" class="dots" aria-label="More" onclick={() => (menu = !menu)}>⋯</button>
					{#if menu}
						<div class="menu">
							<button type="button" onclick={() => make(false)}>New one like this</button>
							<button type="button" onclick={() => make(true)}>Harder one</button>
							<button type="button" class="dim">This question is wrong</button>
						</div>
					{/if}
				{/if}
			</div>
			<p class="m q">{likeThis.base}</p>
			<div class="fb bad">✗ You picked <span class="m">−2x/(2y)</span>. Right: <span class="m">−(2x + y)/(x + 2y)</span></div>
			<p class="dim">xy needs the product rule: y + x·y′.</p>
			{#if place === 'under'}
				<div class="row"><span class="dim mono">New one like this</span><Btn small onclick={() => make(false)}>Same level</Btn><Btn small onclick={() => make(true)}>Harder</Btn></div>
			{/if}
		</div>
		{#each [...made].reverse() as m (m)}{@render item(m)}{/each}
	{:else if place === 'results'}
		<p class="head"><b>2 of 4 right</b> <span class="dim">· Level 2 quiz</span></p>
		<ul class="rows">
			{#each rows as r, i (r.q)}
				<li>
					<span class={r.ok ? 'ok' : 'bad'}>{r.ok ? '✓' : '✗'}</span><span class="m">{r.q}</span>
					<span class="acts"><Btn small kind="quiet" onclick={() => make(false, i)}>↻ Like this</Btn><Btn small kind="quiet" onclick={() => make(true, i)}>↑ Harder</Btn></span>
				</li>
				{#each made.filter((m) => m.after === i) as m (m)}<li class="sub">{@render item(m)}</li>{/each}
			{/each}
		</ul>
	{:else}
		<div class="chat">
			<div class="msg tutor"><span class="who">Tutor</span>Find <span class="m">y′</span> for <span class="m">x² + xy + y² = 7</span>.</div>
			<div class="msg me"><span class="m">−2x/(2y)</span></div>
			<div class="msg tutor">
				<span class="who">Tutor</span>Close: <span class="m">xy</span> needs the product rule, so it gives <span class="m">y + x·y′</span>. Right answer: <span class="m">−(2x + y)/(x + 2y)</span>.
				<div class="row"><Btn small onclick={() => make(false)}>New one like this</Btn><Btn small onclick={() => make(true)}>Harder</Btn></div>
			</div>
			{#each made as m (m)}
				<div class="msg tutor"><span class="who">Tutor · {m.harder ? 'harder' : 'same skill'}</span><span class="m">{m.q}</span></div>
			{/each}
			<div class="composer">Reply… <span class="dim mono">or type “another one”</span></div>
		</div>
	{/if}
</div>

<style>
	.wrap {
		display: grid;
		align-content: start;
		gap: 12px;
		block-size: 100%;
		padding: 28px 36px;
		overflow: auto;
		scrollbar-width: thin;
		background: var(--dx-ground);
		color: var(--dx-ink);
		font: 14px/1.5 var(--dx-sans);
	}
	p {
		margin: 0;
	}
	.qcard {
		display: grid;
		gap: 10px;
		padding: 20px 22px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-pane);
	}
	.top {
		position: relative;
		display: flex;
		justify-content: space-between;
	}
	.tag,
	.mono {
		font: 11px var(--dx-mono);
		color: var(--dx-ink-3);
	}
	.q {
		font-size: 19px;
	}
	.m {
		font-family: 'Times New Roman', 'Liberation Serif', serif;
		font-size: 15px;
	}
	.dim {
		color: var(--dx-ink-3);
	}
	.ok {
		color: oklch(0.8 0.13 var(--dx-right-h));
	}
	.bad {
		color: oklch(0.72 0.16 var(--dx-wrong-h));
	}
	.fb {
		padding: 8px 12px;
		border-inline-start: 2px solid currentColor;
		background: var(--dx-sunk);
	}
	.fb .m {
		color: var(--dx-ink);
	}
	.row {
		display: flex;
		align-items: center;
		gap: 6px;
	}
	.dots {
		padding: 0 8px;
		border: 1px solid var(--dx-line-3);
		border-radius: 4px;
		background: none;
		color: var(--dx-ink);
		cursor: pointer;
	}
	.menu {
		position: absolute;
		inset-block-start: 28px;
		inset-inline-end: 0;
		z-index: 2;
		display: grid;
		min-inline-size: 200px;
		padding: 4px;
		border: 1px solid var(--dx-line-3);
		border-radius: 4px;
		background: var(--dx-pane-solid, var(--dx-pane));
	}
	.menu button {
		padding: 7px 10px;
		border: 0;
		border-radius: 4px;
		background: none;
		color: var(--dx-ink);
		font: 13px var(--dx-sans);
		text-align: start;
		cursor: pointer;
	}
	.menu button:hover {
		background: radial-gradient(color-mix(in oklch, var(--dx-accent) 45%, transparent) 0.7px, transparent 1.1px) 0 0 / 3px 3px;
	}
	.menu .dim {
		color: var(--dx-ink-3);
	}
	.newq {
		display: grid;
		gap: 4px;
		padding: 12px 16px;
		border: 1px solid var(--dx-accent);
		border-radius: 4px;
		background: color-mix(in oklch, var(--dx-accent) 8%, transparent);
	}
	.newq .tag {
		color: var(--dx-accent);
	}
	.head {
		font-size: 16px;
	}
	.rows {
		margin: 0;
		padding: 0;
		list-style: none;
		border: 1px solid var(--dx-line);
	}
	.rows li {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 10px 14px;
	}
	.rows li + li {
		border-block-start: 1px solid var(--dx-line);
	}
	.rows .sub {
		display: block;
		padding-inline-start: 36px;
	}
	.acts {
		display: flex;
		margin-inline-start: auto;
	}
	.chat {
		display: grid;
		gap: 10px;
		max-inline-size: 560px;
	}
	.msg {
		display: grid;
		gap: 6px;
		padding: 10px 14px;
		border-radius: 4px;
	}
	.tutor {
		border: 1px solid var(--dx-line-2);
		background: var(--dx-pane);
	}
	.me {
		justify-self: end;
		background: color-mix(in oklch, var(--dx-chat) 30%, transparent);
	}
	.who {
		font: 11px var(--dx-mono);
		color: var(--dx-chat);
	}
	.composer {
		padding: 10px 14px;
		border: 1px solid var(--dx-line-3);
		border-radius: 4px;
		color: var(--dx-ink-3);
	}
</style>
