<script lang="ts">
	import Button from '#lib/dx/Button.svelte';
	import Markdown from '#lib/components/Markdown.svelte';
	import ConfidenceRail from '#lib/components/study/ConfidenceRail.svelte';
	import { ASK } from './ask.ts';

	/**
	 * q22 today, static: PrimingPanel (head, plan line, "Good enough") around PrimingQuestion as it is on main: the
	 * unit, the prompt, four numbered choices, the confidence rail (G U S) before you answer, Answer (Enter), the
	 * keys hint and "I haven't learned this yet" (0). The first choice picked, Unsure on the rail. No flag.
	 */
</script>

<aside class="panel dx-pane" aria-label={ASK.title}>
	<header class="head">
		<div class="row">
			<h2 class="dx-title">{ASK.title}</h2>
			<span class="grow"></span>
			<span class="dx-label num more">{ASK.more}</span>
		</div>
		<p class="dx-label">{ASK.scope}</p>
	</header>

	<div class="body">
		<article class="q">
			<p class="dx-label about">From <span class="unit">{ASK.unit}</span></p>
			<div class="prompt"><Markdown text={ASK.prompt} /></div>

			<div class="choices" role="radiogroup" aria-label="Pick one">
				{#each ASK.choices as c, i (i)}
					<button type="button" role="radio" aria-checked={i === ASK.picked} class:on={i === ASK.picked}>
						<kbd>{i + 1}</kbd>
						<Markdown text={c} inline />
					</button>
				{/each}
			</div>

			<ConfidenceRail value="unsure" keys={false} />

			<div class="row">
				<Button variant="secondary">Answer <kbd class="k">Enter</kbd></Button>
				<span class="dx-hint">{ASK.keysToday}</span>
			</div>

			<button type="button" class="notyet">
				<kbd>0</kbd>
				<span>I haven’t learned this yet</span>
			</button>
		</article>
	</div>

	<footer class="foot">
		<p class="line num">{ASK.plan}</p>
		<div class="row">
			<Button variant="secondary">Good enough, plan with this</Button>
			<button type="button" class="dx-link">Stop</button>
		</div>
	</footer>
</aside>

<style>
	/* PrimingPanel.svelte */
	.panel {
		display: grid;
		grid-template-rows: auto minmax(0, 1fr) auto;
		min-block-size: 0;
		block-size: 100%;
		background: var(--dx-pane-2);
		border-width: 0 0 0 1px;
		border-color: var(--dx-line-2);
	}
	.head {
		display: grid;
		gap: 4px;
		padding: 16px 18px 12px;
		border-block-end: 1px solid var(--dx-line);
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 12px;
	}
	.grow {
		flex: 1;
	}
	.head .dx-title {
		font-size: 22px;
	}
	.more {
		color: var(--dx-ink-2);
	}
	.body {
		overflow: hidden;
		padding: 18px;
		display: grid;
		gap: 14px;
		align-content: start;
	}
	.foot {
		display: grid;
		gap: 10px;
		padding: 12px 18px 14px;
		border-block-start: 1px solid var(--dx-line);
		background: var(--dx-pane-solid);
	}
	.line {
		font-size: 14px;
		color: var(--dx-ink);
	}

	/* PrimingQuestion.svelte */
	.q {
		display: grid;
		gap: 14px;
	}
	.q .row {
		gap: 8px 14px;
	}
	.about {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.unit {
		color: var(--dx-ink-2);
	}
	.prompt {
		font-size: 17px;
		line-height: 1.5;
		color: var(--dx-ink);
	}
	.choices {
		display: grid;
		gap: 6px;
	}
	.choices button {
		display: flex;
		align-items: center;
		gap: 12px;
		min-block-size: 46px;
		padding: 8px 12px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-sunk);
		color: var(--dx-ink);
		text-align: start;
		font-size: 15px;
	}
	.choices button.on {
		border-color: var(--dx-ink);
		background: color-mix(in oklch, var(--dx-ink) 8%, var(--dx-sunk));
	}
	.k {
		margin-inline-start: 6px;
	}
	.notyet {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 12px;
		min-block-size: 58px;
		margin-block-start: 4px;
		padding: 10px 16px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-pane-solid);
		font-size: 16px;
		font-weight: 550;
		color: var(--dx-ink);
	}
</style>
