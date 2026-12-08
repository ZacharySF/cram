<script lang="ts">
	import Markdown from '#lib/components/Markdown.svelte';

	/**
	 * A flash card in the round-1 picks, laid out like the review card (unit, front, then the back and why under a
	 * hairline): what you will see when it comes up. `changed` marks the parts a rewrite touched; `small` for side by side.
	 */
	let {
		meta,
		front,
		back,
		why,
		changed = [],
		small = false
	}: { meta: string; front: string; back: string; why: string; changed?: ('front' | 'back' | 'why')[]; small?: boolean } = $props();
</script>

<article class="card pk-pane" class:small>
	<span class="pk-label">{meta}</span>
	<div class="front" class:changed={changed.includes('front')}><Markdown text={front} /></div>
	<div class="back">
		<div class="answer" class:changed={changed.includes('back')}><Markdown text={back} /></div>
		<div class="why" class:changed={changed.includes('why')}><span class="pk-label">Why</span><Markdown text={why} /></div>
	</div>
</article>

<style>
	.card {
		display: grid;
		gap: 20px;
		padding: 28px 30px 30px;
		background: var(--dx-pane-solid, var(--dx-pane));
	}
	.front {
		font: 400 21px / 1.45 var(--pk-ui);
		color: var(--dx-ink);
	}
	.back {
		display: grid;
		gap: 16px;
		padding-block-start: 18px;
		border-block-start: 1px solid var(--dx-line-2);
	}
	.answer {
		font-size: 18px;
		line-height: 1.5;
	}
	.why {
		display: grid;
		gap: 4px;
		font-size: 14.5px;
		line-height: 1.55;
		color: var(--dx-ink-2);
	}
	.changed {
		margin-inline-start: -14px;
		padding-inline-start: 12px;
		border-inline-start: 2px solid var(--dx-accent);
	}
	.small {
		gap: 16px;
		padding: 22px 24px 24px;
	}
	.small .front {
		font-size: 18px;
	}
	.small .answer {
		font-size: 16px;
	}
	.small .why {
		font-size: 13.5px;
	}
</style>
