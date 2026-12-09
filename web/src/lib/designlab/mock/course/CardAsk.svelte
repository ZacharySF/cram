<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import PkButton from '../picked/PkButton.svelte';
	import PkCourseShell from '../people/sharing/PkCourseShell.svelte';
	import PkCard from './PkCard.svelte';
	import { EDIT } from './data.ts';

	/**
	 * q33 C: ask for it: “make this easier” / “add a worked example” chips and a field; omp rewrites the card and
	 * shows before and after. “Add a worked example” was asked; the parts it changed are marked.
	 */
	const ASKS = ['Make this easier', 'Add a worked example', 'Make it shorter', 'Ask it another way'];
	const ASKED = 'Add a worked example';
</script>

<PkCourseShell active="map">
	{#snippet overlay()}
		<div class="dim"></div>
		<div class="dialog pk-raised">
			<header class="head">
				<div class="words">
					<h2 class="pk-h2">Change this card</h2>
					<span class="pk-faint">{EDIT.unit}</span>
				</div>
				<span class="close"><X /></span>
			</header>

			<section class="ask">
				<div class="chips">
					{#each ASKS as a (a)}<span class="pk-chip" class:on={a === ASKED}>{a}</span>{/each}
				</div>
				<div class="pk-input field">
					<span class="grow">Or say what to change…</span>
					<span class="send"><ArrowUp /></span>
				</div>
			</section>

			<section class="compare">
				<div class="side">
					<span class="pk-label">Before</span>
					<PkCard small meta={EDIT.unit} front={EDIT.front} back={EDIT.back} why={EDIT.why} />
				</div>
				<div class="side">
					<span class="pk-label after"><Sparkles />After · omp added a worked example</span>
					<PkCard small meta={EDIT.unit} front={EDIT.front} back={EDIT.after.back} why={EDIT.after.why} changed={['back', 'why']} />
				</div>
			</section>

			<footer class="foot">
				<PkButton variant="quiet">Edit by hand</PkButton>
				<span class="grow"></span>
				<PkButton>Keep mine</PkButton>
				<PkButton variant="primary">Use the new one</PkButton>
			</footer>
		</div>
	{/snippet}
</PkCourseShell>

<style>
	.dim {
		position: absolute;
		inset: 0;
		z-index: 4;
		background: oklch(0 0 0 / 0.5);
	}
	.dialog {
		position: absolute;
		z-index: 5;
		inset-block-start: 100px;
		inset-inline: 150px;
		display: grid;
		grid-template-rows: auto auto auto auto;
		background: var(--dx-pane-solid, var(--dx-pane-2));
	}
	.head {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 20px 18px 18px 30px;
		border-block-end: 1px solid var(--dx-line);
	}
	.words {
		flex: 1;
		display: flex;
		align-items: baseline;
		gap: 12px;
	}
	.close {
		display: inline-grid;
		place-items: center;
		inline-size: 32px;
		block-size: 32px;
		border-radius: 999px;
		color: var(--dx-ink-2);
	}
	.close :global(svg) {
		inline-size: 18px;
		block-size: 18px;
	}
	.ask {
		display: grid;
		gap: 12px;
		padding: 22px 30px 4px;
	}
	.chips {
		display: flex;
		gap: 8px;
	}
	.chips .pk-chip {
		padding: 5px 14px;
		font-size: 13.5px;
	}
	.field {
		min-block-size: 44px;
		padding: 0 6px 0 14px;
	}
	.grow {
		flex: 1;
	}
	.send {
		display: inline-grid;
		place-items: center;
		inline-size: 32px;
		block-size: 32px;
		border-radius: 999px;
		background: var(--dx-line-2);
		color: var(--dx-ink-2);
	}
	.compare {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 24px;
		align-content: start;
		padding: 22px 30px 24px;
		min-block-size: 0;
	}
	.side {
		display: grid;
		align-content: start;
		gap: 10px;
	}
	.after {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		color: var(--dx-ink);
	}
	.after :global(svg) {
		inline-size: 14px;
		block-size: 14px;
		color: var(--dx-accent);
	}
	.foot {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 14px 18px;
		border-block-start: 1px solid var(--dx-line);
	}
</style>
