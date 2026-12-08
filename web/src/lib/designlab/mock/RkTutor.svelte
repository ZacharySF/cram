<script lang="ts">
	import { CHAT, CHATS } from './data.ts';

	/**
	 * The tutor chat in Rika's look (rika/RikaPanel + RikaConversation + RikaInput): a heading, the conversation from
	 * CHAT (yours as right-hand bubbles, the tutor's unboxed beside the ring mark) and the 44px chat field with the
	 * mark and an Auto model chip at the foot. Fills its parent's height; place inside a `.rk` root. `compact` is the
	 * dock's tighter fit; `field={false}` drops the foot field when the page already draws one.
	 */
	let { title = 'Tutor', compact = false, field = true }: { title?: string; compact?: boolean; field?: boolean } = $props();
	const unit = CHATS.find((c) => c.active)?.unit;
</script>

<section class="tutor" class:compact aria-label={title}>
	<header>
		<span class="rk-mark"></span>
		<h2>{title}</h2>
		{#if unit}<span class="rk-dim when">{unit}</span>{/if}
	</header>
	<ol class="conversation">
		{#each CHAT as m, i (i)}
			<li>
				{#if m.who === 'you'}
					<div class="you"><p>{m.text}</p></div>
				{:else}
					<div class="said"><span class="mark"><span class="rk-mark"></span></span><p>{m.text}</p></div>
				{/if}
			</li>
		{/each}
	</ol>
	{#if field}<div class="foot">
		<div class="rk-field">
			<span class="rk-mark"></span>
			<span class="grow">Ask the tutor…</span>
			<span class="model">Auto</span>
		</div>
	</div>{/if}
</section>

<style>
	.tutor {
		display: flex;
		flex-direction: column;
		block-size: 100%;
		min-block-size: 0;
		min-inline-size: 0;
	}
	header {
		display: flex;
		align-items: center;
		gap: 10px;
		padding-block-end: 14px;
	}
	h2 {
		margin: 0;
		font: 600 19px / 1.2 var(--rk-font-ui);
		color: var(--rk-ink);
	}
	.when {
		margin-inline-start: auto;
		font-size: 13px;
	}
	.conversation {
		flex: 1 1 auto;
		min-block-size: 0;
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		gap: 18px;
		margin: 0;
		padding: 0;
		list-style: none;
		overflow: hidden;
	}
	p {
		margin: 0;
		font-size: 13.5px;
		line-height: 1.55;
		color: var(--rk-ink);
		overflow-wrap: anywhere;
	}
	.you {
		display: grid;
		justify-items: end;
		margin-inline-start: 56px;
	}
	.you p {
		padding: 8px 13px;
		border-radius: 16px 16px 5px 16px;
		background: color-mix(in srgb, var(--rk-ink) 8%, transparent);
	}
	.said {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		gap: 10px;
		margin-inline-end: 16px;
	}
	.mark {
		display: grid;
		margin-block-start: 4px;
	}
	.mark .rk-mark {
		inline-size: 12px;
		block-size: 12px;
	}
	.foot {
		flex: none;
		padding: 12px 0 2px;
	}
	.compact header {
		padding-block-end: 10px;
	}
	.compact h2 {
		font-size: 16px;
	}
	.compact .conversation {
		gap: 14px;
	}
	.compact .foot {
		padding-block-start: 10px;
	}
</style>
