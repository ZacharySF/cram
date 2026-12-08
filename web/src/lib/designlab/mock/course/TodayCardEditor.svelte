<script lang="ts">
	import Button from '#lib/dx/Button.svelte';
	import Segmented from '#lib/dx/Segmented.svelte';
	import Markdown from '#lib/components/Markdown.svelte';
	import { CARD_KINDS } from '#lib/model.ts';
	import { EDIT } from './data.ts';

	/** `#lib/components/CardEditor.svelte`, static, editing the chain-rule card: kind, front and back beside their KaTeX previews, why, hint. */
</script>

<div class="editor">
	<div class="row">
		<div class="dx-field">
			<span class="dx-label">Kind</span>
			<Segmented options={CARD_KINDS} value={EDIT.kind} label="Card kind" />
		</div>
	</div>
	<p class="dx-hint">{CARD_KINDS.find((k) => k.value === EDIT.kind)?.about} Math goes between <code>$…$</code>.</p>

	<div class="side">
		<label class="dx-field">
			<span class="dx-label">Front</span>
			<textarea class="dx-textarea" rows="3" value={EDIT.front} tabindex="-1" readonly></textarea>
		</label>
		<div class="preview" aria-label="Front preview"><Markdown text={EDIT.front} /></div>
	</div>
	<div class="side">
		<label class="dx-field">
			<span class="dx-label">Back</span>
			<textarea class="dx-textarea" rows="2" value={EDIT.back} tabindex="-1" readonly></textarea>
		</label>
		<div class="preview" aria-label="Back preview"><Markdown text={EDIT.back} /></div>
	</div>
	<div class="row">
		<label class="dx-field grow">
			<span class="dx-label">Why it’s right <span class="dx-faint">(shown after grading)</span></span>
			<textarea class="dx-textarea" rows="2" value={EDIT.why} tabindex="-1" readonly></textarea>
		</label>
		<label class="dx-field grow">
			<span class="dx-label">Hint or example <span class="dx-faint">(optional)</span></span>
			<textarea class="dx-textarea" rows="2" value={EDIT.hint} tabindex="-1" readonly></textarea>
		</label>
	</div>
	<footer>
		<Button variant="quiet">Cancel</Button>
		<Button variant="secondary">Save card</Button>
	</footer>
</div>

<style>
	.editor {
		display: grid;
		gap: 14px;
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		gap: 12px;
		align-items: end;
	}
	.grow {
		flex: 1 1 240px;
	}
	.side {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 12px;
		align-items: end;
	}
	.preview {
		min-block-size: 72px;
		padding: 8px 10px;
		border: 1px dashed var(--dx-line-2);
		font-size: 14px;
		overflow: auto;
	}
	code {
		font-family: var(--dx-mono);
		font-size: 11.5px;
	}
	footer {
		display: flex;
		justify-content: flex-end;
		gap: 8px;
	}
</style>
