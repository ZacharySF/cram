<script lang="ts">
	import { ArrowUp, GripVertical, Plus, X } from '@lucide/svelte';
	import PkFrame from '../picked/PkFrame.svelte';
	import PkButton from '../picked/PkButton.svelte';
	import { CHAT, COURSE, SECTIONS_NAV } from '../data.ts';

	/** q5 D/E: the tutor full screen; `split` shows two half-width chats after "New chat from this". */
	let { split = false }: { split?: boolean } = $props();

	const QUOTE = 'Each path contributes its rate';
	const PRE = 'Think of t as the only thing that moves. When t changes, x moves and y moves, and f feels both. ';
	const POST = ', so you add them:';
	const FORMULA = 'dz/dt = ∂f/∂x · dx/dt + ∂f/∂y · dy/dt';
	const AFTER = 'The first term is how fast f changes through x, the second through y. If y did not depend on t, dy/dt would be 0 and you would be back to the one-variable chain rule.';
	const REPLY = [
		'Because z reaches t along two separate roads: one through x and one through y.',
		'Along the x road, z changes at ∂f/∂x for every unit of x, and x changes at dx/dt, so that road gives ∂f/∂x · dx/dt. The y road works the same way. Rates along separate roads add, which is why there are exactly as many terms as inner variables.'
	];
</script>

{#snippet input(placeholder: string)}
	<div class="ask">
		<div class="pk-input field"><span>{placeholder}</span></div>
		<span class="send"><ArrowUp /></span>
	</div>
{/snippet}

{#snippet tab(title: string, closable: boolean)}
	<div class="tabs">
		<span class="tab on">{title}{#if closable}<span class="x" title="Close split"><X /></span>{/if}</span>
		<span class="tab add"><Plus /></span>
	</div>
{/snippet}

<PkFrame>
	<div class="screen">
		<header class="pk-pane bar">
			<span class="pk-h3">{COURSE.code}</span>
			<span class="pk-faint">{COURSE.title}</span>
			<nav>
				<span class="sec on">Tutor</span>
				{#each SECTIONS_NAV.slice(0, 5) as s (s.id)}<span class="sec">{s.label}</span>{/each}
			</nav>
			<PkButton variant="primary" size="sm">Begin</PkButton>
		</header>

		<div class="chats" class:split>
			<section class="pk-pane chat">
				{@render tab('Chain rule, two paths', false)}
				<div class="scroll">
					<div class="col">
						<p class="you">{CHAT[0].text}</p>
						<div class="tutor">
							<p>
								{PRE}<span class="sel">{QUOTE}{#if !split}<span class="bubble pk-raised"><PkButton variant="primary" size="sm">New chat from this</PkButton><PkButton variant="quiet" size="sm">Quote</PkButton></span>{/if}</span>{POST}
							</p>
							<p class="formula">{FORMULA}</p>
							<p>{AFTER}</p>
							{#if !split}<p>{CHAT[1].text.split('. ').at(-1)}</p>{/if}
						</div>
						{#if !split}<p class="you">{CHAT[2].text}</p>{/if}
					</div>
				</div>
				{@render input('Ask the tutor…')}
			</section>

			{#if split}
				<div class="divider"><span class="grip"><GripVertical /></span></div>
				<section class="pk-pane chat">
					{@render tab('Why two terms?', true)}
					<div class="scroll">
						<div class="col">
							<blockquote>“{QUOTE}”<span class="pk-faint src">from Chain rule, two paths</span></blockquote>
							<div class="tutor">
								{#each REPLY as r (r)}<p>{r}</p>{/each}
								<p class="formula">{FORMULA}</p>
							</div>
						</div>
					</div>
					{@render input('Ask about this…')}
				</section>
			{/if}
		</div>
	</div>
</PkFrame>

<style>
	.screen {
		display: flex;
		flex-direction: column;
		gap: 8px;
		height: 100%;
		padding: 8px;
	}
	.bar {
		display: flex;
		align-items: center;
		gap: 12px;
		block-size: 48px;
		padding: 0 10px 0 16px;
		flex: none;
	}
	.bar nav {
		display: flex;
		gap: 2px;
		margin: 0 auto;
	}
	.sec {
		padding: 5px 12px;
		border-radius: 999px;
		color: var(--dx-ink-2);
		font-size: 13.5px;
	}
	.sec.on {
		background: var(--dx-line);
		color: var(--dx-ink);
	}
	.chats {
		flex: 1;
		min-block-size: 0;
		display: flex;
	}
	.chat {
		flex: 1 1 0;
		min-inline-size: 0;
		display: flex;
		flex-direction: column;
	}
	.tabs {
		display: flex;
		align-items: center;
		gap: 4px;
		padding: 8px 10px;
		border-block-end: 1px solid var(--dx-line);
	}
	.tab {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		padding: 5px 12px;
		border-radius: 999px;
		color: var(--dx-ink-3);
		font-size: 13px;
	}
	.tab.on {
		background: var(--dx-sunk);
		border: 1px solid var(--dx-line-2);
		color: var(--dx-ink);
		font-weight: 500;
	}
	.tab :global(svg) {
		inline-size: 14px;
		block-size: 14px;
	}
	.x {
		display: inline-grid;
		place-items: center;
		inline-size: 18px;
		block-size: 18px;
		border-radius: 999px;
		background: var(--dx-line);
		color: var(--dx-ink-2);
	}
	.scroll {
		flex: 1;
		min-block-size: 0;
		overflow: hidden;
		padding: 40px 32px 0;
	}
	.col {
		max-inline-size: 760px;
		margin: 0 auto;
		display: flex;
		flex-direction: column;
		gap: 24px;
		font-size: 16px;
		line-height: 1.6;
	}
	.col p {
		margin: 0;
	}
	.you {
		align-self: flex-end;
		max-inline-size: 70%;
		padding: 10px 16px;
		border-radius: 18px;
		background: var(--dx-pane-2);
		border: 1px solid var(--dx-line-2);
	}
	.tutor {
		display: flex;
		flex-direction: column;
		gap: 14px;
		color: var(--dx-ink);
	}
	.formula {
		padding: 14px 18px;
		border-radius: 8px;
		background: var(--dx-sunk);
		border: 1px solid var(--dx-line);
		font-size: 18px;
		text-align: center;
	}
	.sel {
		position: relative;
		background: color-mix(in oklch, var(--dx-accent) 38%, transparent);
		color: var(--dx-ink);
		box-shadow: 0 0 0 1px color-mix(in oklch, var(--dx-accent) 50%, transparent);
	}
	.bubble {
		position: absolute;
		inset-block-end: calc(100% + 10px);
		inset-inline-start: 50%;
		translate: -50% 0;
		display: flex;
		gap: 4px;
		padding: 5px;
		border-radius: 999px;
		white-space: nowrap;
	}
	blockquote {
		margin: 0;
		padding: 10px 16px;
		border-inline-start: 3px solid var(--dx-accent);
		background: var(--dx-sunk);
		font-style: italic;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.src {
		font-style: normal;
		font-size: 12.5px;
	}
	.ask {
		position: relative;
		max-inline-size: 760px;
		inline-size: calc(100% - 64px);
		margin: 16px auto 20px;
	}
	.field {
		min-block-size: 48px;
		padding-inline: 16px 52px;
		border-radius: 14px;
		font-size: 15px;
	}
	.send {
		position: absolute;
		inset-block: 8px;
		inset-inline-end: 8px;
		display: grid;
		place-items: center;
		inline-size: 32px;
		border-radius: 999px;
		background: var(--dx-ink);
		color: var(--dx-ground);
	}
	.send :global(svg) {
		inline-size: 16px;
		block-size: 16px;
	}
	.divider {
		position: relative;
		inline-size: 9px;
		flex: none;
		display: grid;
		place-items: center;
	}
	.divider::before {
		content: '';
		position: absolute;
		inset-block: 0;
		inset-inline-start: 4px;
		inline-size: 1px;
		background: var(--dx-line-2);
	}
	.grip {
		position: relative;
		display: grid;
		place-items: center;
		inline-size: 14px;
		block-size: 36px;
		border-radius: 999px;
		background: var(--dx-pane-2);
		border: 1px solid var(--dx-line-2);
		color: var(--dx-ink-3);
	}
	.grip :global(svg) {
		inline-size: 12px;
		block-size: 12px;
	}
</style>
