<script lang="ts">
	import Emblem from './Emblem.svelte';

	/** The in-chat style chip in a tutor chat's header, in one of four forms; click it to open its menu (this chat only). */
	let { variant = 'current' }: { variant?: 'current' | 'split' | 'why' | 'icon' } = $props();
	const TYPES = [
		['Sparring', 'argues back'],
		['Apprentice', 'shows, then lets you'],
		['Cartographer', 'map first'],
		['Storyteller', 'stories and why'],
		['Tinkerer', 'try, break, fix'],
		['Sprinter', 'quick and short']
	];
	const STYLES = [
		['Teach', 'explains, then checks'],
		['Socratic', 'only questions'],
		['Drill', 'quick fire'],
		['Just answer', 'no lesson']
	];
	const list = $derived(variant === 'current' ? TYPES : STYLES);
	let picked = $state<number | null>(null);
	const pick = $derived(picked ?? (variant === 'current' ? 4 : 1));
	let strict = $state(2);
	let open = $state(false);
	const S = ['Gentle', 'Firm', 'Strict'];
	const name = $derived(list[pick][0]);
</script>

<div class="chat">
	<header>
		<div class="t"><b>Implicit differentiation</b>{#if variant !== 'split'}<i>MATH 151</i>{/if}</div>
		<div class="anchor">
			{#if variant === 'split'}
				<span class="pair">
					<button type="button" class="chip" onclick={() => (open = !open)}><Emblem size={18} glyph={name[0]} />{name} ⌄</button>
					<button type="button" class="chip" onclick={() => (open = !open)}>{S[strict].toLowerCase()} ⌄</button>
				</span>
			{:else if variant === 'icon'}
				<button type="button" class="chip sq" class:open aria-label={`${name} · ${S[strict]}`} onclick={() => (open = !open)}><Emblem size={22} glyph={name[0]} /><span class="tip">{name} · {S[strict].toLowerCase()}</span></button>
			{:else}
				<button type="button" class="chip" class:open onclick={() => (open = !open)}><Emblem size={18} glyph={name[0]} />{name} · {S[strict].toLowerCase()} <span class="chev">⌄</span></button>
			{/if}
			{#if open}
				<div class="menu">
					<span class="k">{variant === 'current' ? 'Tutor mode' : 'Style'} · this chat only</span>
					{#each list as [n, m], i (n)}
						<button type="button" class="item" class:on={pick === i} onclick={() => (picked = i)}><Emblem size={24} glyph={n[0]} /><span><b>{n}</b><i>{m}</i></span>{pick === i ? '✓' : ''}</button>
					{/each}
					<span class="k">How strict</span>
					<span class="seg">{#each S as s, i (s)}<button type="button" class:on={strict === i} onclick={() => (strict = i)}>{s}</button>{/each}</span>
				</div>
			{/if}
		</div>
	</header>
	{#if variant === 'why'}<span class="why">why this? new topic → solved example first · <u>Teach me instead</u></span>{/if}
	<p class="msg">Not quite. If y depends on x, what does the chain rule say d/dx of y² is?</p>
	<p class="me">2y?</p>
	<div class="composer">Answer, or ask…</div>
</div>

<style>
	.chat {
		display: flex;
		flex-direction: column;
		gap: 12px;
		block-size: 100%;
		padding: 0 24px 20px;
		background: var(--dx-ground);
		color: var(--dx-ink);
		font: 14px/1.45 var(--dx-sans);
	}
	header {
		display: flex;
		align-items: center;
		justify-content: flex-start;
		gap: 16px;
		block-size: 56px;
		margin-inline: -24px;
		padding-inline: 24px;
		border-block-end: 1px solid var(--dx-line);
	}
	.t b {
		margin-inline-end: 8px;
	}
	i {
		font: normal 12px var(--dx-mono);
		color: var(--dx-ink-3);
	}
	.anchor {
		position: relative;
		display: flex;
		align-items: center;
		gap: 10px;
	}
	button {
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: transparent;
		color: var(--dx-ink);
		font: 13px var(--dx-mono);
		cursor: pointer;
	}
	.chip {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		block-size: 32px;
		padding: 0 10px 0 6px;
		background: var(--dx-sunk);
	}
	.chip:hover,
	.chip.open {
		border-color: color-mix(in oklch, var(--dx-accent) 70%, var(--dx-line-3));
	}
	.chev {
		color: var(--dx-ink-3);
	}
	.pair {
		display: flex;
	}
	.pair .chip:first-child {
		border-radius: var(--dx-r) 0 0 var(--dx-r);
	}
	.pair .chip:last-child {
		margin-inline-start: -1px;
		padding-inline-start: 10px;
		border-radius: 0 var(--dx-r) var(--dx-r) 0;
	}
	.sq {
		position: relative;
		padding: 4px;
	}
	.tip {
		position: absolute;
		inset: 50% auto auto calc(100% + 8px);
		transform: translateY(-50%);
		padding: 3px 8px;
		white-space: nowrap;
		background: var(--dx-pane-solid);
		border: 1px solid var(--dx-line-2);
		opacity: 0;
		transition: opacity 150ms;
	}
	.sq:hover .tip {
		opacity: 1;
	}
	.why {
		align-self: flex-start;
		font: 12px var(--dx-mono);
		color: var(--dx-accent-ink);
		padding: 3px 8px;
		border: 1px dashed var(--dx-line-3);
		border-radius: var(--dx-r-sm);
	}
	.why u {
		margin-inline-start: 6px;
		color: var(--dx-ink-2);
	}
	.menu {
		position: absolute;
		inset: calc(100% + 6px) auto auto 0;
		z-index: 3;
		display: grid;
		gap: 4px;
		inline-size: 270px;
		padding: 10px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-pane-solid);
	}
	.k {
		font: 11px var(--dx-mono);
		text-transform: uppercase;
		letter-spacing: 0.1em;
		color: var(--dx-ink-3);
		margin-block: 4px;
	}
	.item {
		display: grid;
		grid-template-columns: auto 1fr auto;
		gap: 10px;
		align-items: center;
		padding: 5px 6px;
		border-color: transparent;
		text-align: start;
	}
	.item.on {
		border-color: var(--dx-line-2);
		box-shadow: inset 0 -2px color-mix(in oklch, var(--dx-accent) 60%, transparent);
	}
	.item b {
		display: block;
		font: 600 13px var(--dx-sans);
	}
	.seg {
		display: flex;
	}
	.seg button {
		flex: 1;
		block-size: 28px;
		border-radius: 0;
		margin-inline-start: -1px;
	}
	.seg .on {
		border-color: var(--dx-accent);
		background: color-mix(in oklch, var(--dx-accent) 18%, transparent);
	}
	.msg,
	.me {
		margin: 0;
		padding: 8px 12px;
	}
	.msg {
		align-self: flex-start;
		margin-block-start: auto;
		border-inline-start: 2px solid var(--dx-chat);
		background: var(--dx-pane);
	}
	.me {
		align-self: flex-end;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r-sm);
	}
	.composer {
		padding: 10px 12px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		color: var(--dx-ink-3);
	}
</style>
