<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import { CARD_KINDS } from '#lib/model.ts';
	import PkButton from '../picked/PkButton.svelte';
	import PkCourseShell from '../people/sharing/PkCourseShell.svelte';
	import PkSegment from '../people/sharing/PkSegment.svelte';
	import PkCard from './PkCard.svelte';
	import { EDIT } from './data.ts';

	/** q33 A: editing side by side: plain fields on the left, the card exactly as you will see it on the right. */
	const KINDS = CARD_KINDS.map((k) => ({ value: k.value as string, label: k.label }));
</script>

<PkCourseShell active="map">
	{#snippet overlay()}
		<div class="dim"></div>
		<div class="dialog pk-raised">
			<header class="head">
				<div class="words">
					<h2 class="pk-h2">Edit card</h2>
					<span class="pk-faint">{EDIT.unit}</span>
				</div>
				<span class="close"><X /></span>
			</header>

			<div class="cols">
				<div class="fields">
					<div class="field">
						<span class="pk-label">Kind</span>
						<PkSegment options={KINDS} value={EDIT.kind} />
					</div>
					<div class="field">
						<span class="pk-label">Front</span>
						<span class="pk-input filled text focus">{EDIT.front}</span>
					</div>
					<div class="field">
						<span class="pk-label">Back</span>
						<span class="pk-input filled text">{EDIT.back}</span>
					</div>
					<div class="field">
						<span class="pk-label">Why it’s right</span>
						<span class="pk-input filled text">{EDIT.why}</span>
					</div>
					<div class="field">
						<span class="pk-label">Hint <span class="pk-faint">(optional)</span></span>
						<span class="pk-input filled text">{EDIT.hint}</span>
					</div>
					<p class="pk-faint tip">Math goes between $ signs.</p>
				</div>

				<div class="preview">
					<span class="pk-label">As you’ll see it</span>
					<PkCard meta={`${EDIT.unit} · review`} front={EDIT.front} back={EDIT.back} why={EDIT.why} />
				</div>
			</div>

			<footer class="foot">
				<PkButton variant="quiet">Cancel</PkButton>
				<PkButton variant="primary">Save card</PkButton>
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
		inset-block-start: 110px;
		inset-inline: 150px;
		display: grid;
		grid-template-rows: auto auto auto;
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
	.cols {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		min-block-size: 0;
	}
	.fields {
		display: grid;
		align-content: start;
		gap: 16px;
		padding: 24px 30px;
		border-inline-end: 1px solid var(--dx-line);
	}
	.field {
		display: grid;
		justify-items: start;
		gap: 7px;
	}
	.text {
		inline-size: 100%;
		align-items: start;
		padding: 10px 12px;
		line-height: 1.5;
		white-space: pre-wrap;
	}
	.tip {
		margin: 0;
		font-size: 12.5px;
	}
	.preview {
		display: grid;
		align-content: start;
		gap: 10px;
		padding: 24px 30px;
		background: var(--dx-sunk);
	}
	.foot {
		display: flex;
		justify-content: flex-end;
		gap: 8px;
		padding: 14px 18px;
		border-block-start: 1px solid var(--dx-line);
	}
</style>
