<script lang="ts">
	import ClipboardPaste from '@lucide/svelte/icons/clipboard-paste';
	import FileUp from '@lucide/svelte/icons/file-up';
	import Globe from '@lucide/svelte/icons/globe';
	import Plus from '@lucide/svelte/icons/plus';
	import Upload from '@lucide/svelte/icons/upload';
	import Button from '#lib/dx/Button.svelte';
	import type { AddStyle } from './spec.ts';
	import { getUi } from './ui.ts';

	/**
	 * Adding sources, laid out as `style` says: today's three blocks made tighter, one box that takes files, a link or
	 * text, a card with a tab for each, an Add button with a menu (drawn where the page puts it: the header), or a slim
	 * bar for links and text while files drop anywhere (the page draws the drop outline). `wide`: there is room for the
	 * parts side by side.
	 */
	let { style, wide = false }: { style: AddStyle; wide?: boolean } = $props();
	const ui = getUi();
</script>

{#snippet drop(tall: boolean)}
	<div class="drop" class:tall>
		<Upload />
		<span>Drop files here</span>
		<button type="button" class="dx-link">or choose files</button>
	</div>
{/snippet}

{#snippet link()}
	<div class="linkrow">
		<Globe />
		<input class="dx-input" placeholder="A web page or video: https://…" />
		<Button>Add link</Button>
	</div>
{/snippet}

{#snippet text(rows: number)}
	<input class="dx-input" placeholder="Title (optional), e.g. Lecture 12 notes" />
	<textarea class="dx-textarea" {rows} placeholder="Paste an excerpt, your notes, a page of the textbook…"></textarea>
	<div><Button>Add text</Button></div>
{/snippet}

{#if style === 'stacked'}
	<section class="add stacked" class:wide>
		<h2 class="h">Add sources</h2>
		{@render link()}
		<div class="pair">
			{@render drop(false)}
			<div class="paste">
				<span class="dx-label">Paste text</span>
				{@render text(3)}
			</div>
		</div>
	</section>
{:else if style === 'one'}
	<section class="add one">
		<h2 class="h">Add sources</h2>
		<div class="box">
			<span class="icons"><FileUp /><Globe /><ClipboardPaste /></span>
			<span class="big">Drop files, or paste a link or text</span>
			<textarea rows={wide ? 2 : 3} placeholder="https://… or any text: notes, an excerpt, a page of the book"></textarea>
			<div class="boxfoot">
				<button type="button" class="dx-link">Choose files</button>
				<span class="dx-hint">A link adds the page or video; text becomes a note.</span>
				<Button>Add</Button>
			</div>
		</div>
	</section>
{:else if style === 'tabs'}
	<section class="add tabs">
		<div class="tabbar" role="tablist">
			{#each [['files', 'Files', FileUp], ['link', 'Link', Globe], ['text', 'Text', ClipboardPaste]] as const as [k, label, Icon] (k)}
				<button type="button" role="tab" class="dx-dith" aria-selected={ui.addTab === k} onclick={() => (ui.addTab = k)}><Icon />{label}</button>
			{/each}
		</div>
		<div class="tabbody">
			{#if ui.addTab === 'files'}
				{@render drop(true)}
			{:else if ui.addTab === 'link'}
				{@render link()}
				<span class="dx-hint">A web page, a YouTube video, a PDF on the web.</span>
			{:else}
				{@render text(5)}
			{/if}
		</div>
	</section>
{:else if style === 'menu'}
	<span class="addmenu">
		<Button variant="secondary" size="lg" aria-expanded={ui.addMenu} onclick={() => (ui.addMenu = !ui.addMenu)}>{#snippet icon()}<Plus size={15} />{/snippet}Add</Button>
		{#if ui.addMenu}
			<div class="menu" role="menu">
				<button type="button" role="menuitem"><FileUp /><span>Files<small>PDF, slides, photos</small></span></button>
				<button type="button" role="menuitem"><Globe /><span>Web page or video<small>by its address</small></span></button>
				<button type="button" role="menuitem"><ClipboardPaste /><span>Paste text<small>notes, an excerpt</small></span></button>
			</div>
		{/if}
	</span>
{:else}
	<div class="slim">
		<Globe />
		<input class="dx-input" placeholder="Paste a link or some text to add it" />
		<button type="button" class="dx-link">Choose files</button>
		<span class="dx-hint">or drop them anywhere on the page</span>
	</div>
{/if}

<style>
	.add {
		display: grid;
		gap: 10px;
		align-content: start;
	}
	.h {
		margin: 0;
		font: 400 12.5px var(--dx-mono);
		color: var(--dx-ink-2);
	}
	.add :global(svg),
	.slim :global(svg) {
		flex: none;
		inline-size: 16px;
		block-size: 16px;
		color: var(--dx-ink-3);
	}
	.drop {
		display: grid;
		justify-items: center;
		align-content: center;
		gap: 4px;
		padding: 14px;
		border: 1px dashed var(--dx-line-3);
		background: var(--dx-sunk);
		color: var(--dx-ink-2);
		font-size: 13.5px;
	}
	.drop.tall {
		min-block-size: 150px;
		gap: 8px;
	}
	.linkrow,
	.slim {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	.linkrow input {
		flex: 1;
		min-inline-size: 0;
	}
	.pair,
	.paste {
		display: grid;
		gap: 10px;
	}
	.wide .pair {
		grid-template-columns: 1fr 1.4fr;
		align-items: stretch;
	}

	/* one box for all three */
	.box {
		display: grid;
		gap: 10px;
		padding: 16px;
		border: 1px dashed var(--dx-line-3);
		background:
			radial-gradient(ellipse 80% 70% at 50% 0%, color-mix(in oklch, var(--dx-accent) 8%, transparent), transparent),
			var(--dx-sunk);
	}
	.icons {
		display: flex;
		gap: 10px;
	}
	.icons :global(svg) {
		inline-size: 18px;
		block-size: 18px;
		color: var(--dx-ink-2);
	}
	.big {
		font-size: 15px;
		color: var(--dx-ink);
	}
	.box textarea {
		resize: none;
		padding: 0;
		border: 0;
		background: none;
		color: var(--dx-ink);
		font: inherit;
		font-size: 13.5px;
		outline: none;
	}
	.box textarea::placeholder {
		color: var(--dx-ink-3);
	}
	.boxfoot {
		display: flex;
		align-items: center;
		gap: 12px;
		padding-block-start: 10px;
		border-block-start: 1px solid var(--dx-line);
	}
	.boxfoot .dx-hint {
		flex: 1;
	}

	/* a card with a tab for each */
	.tabs {
		gap: 0;
		border: 1px solid var(--dx-line-2);
	}
	.tabbar {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		border-block-end: 1px solid var(--dx-line-2);
	}
	.tabbar button {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
		padding: 10px;
		border: 0;
		background: none;
		color: var(--dx-ink-3);
		font: 12.5px var(--dx-mono);
		cursor: pointer;
	}
	.tabbar button + button {
		border-inline-start: 1px solid var(--dx-line);
	}
	.tabbar button[aria-selected='true'] {
		color: var(--dx-ink);
	}
	.tabbar button[aria-selected='true'] :global(svg) {
		color: var(--dx-accent-ink);
	}
	.tabbody {
		display: grid;
		gap: 10px;
		padding: 14px;
	}

	/* an Add button and its menu */
	.addmenu {
		position: relative;
		display: inline-block;
	}
	.menu {
		position: absolute;
		z-index: 6;
		inset-block-start: calc(100% + 6px);
		inset-inline-end: 0;
		display: grid;
		min-inline-size: 260px;
		padding: 5px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-pane-2);
		box-shadow: 0 18px 48px -12px oklch(0 0 0 / 0.7);
	}
	.menu button {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 9px 10px;
		border: 0;
		background: none;
		text-align: start;
		cursor: pointer;
	}
	.menu button:hover {
		background: color-mix(in oklch, var(--dx-ink) 6%, transparent);
	}
	.menu :global(svg) {
		inline-size: 16px;
		block-size: 16px;
		color: var(--dx-ink-3);
	}
	.menu span {
		display: grid;
		font-size: 14px;
	}
	.menu small {
		font: 11px var(--dx-mono);
		color: var(--dx-ink-3);
	}

	/* the slim bar: links and text; files go anywhere */
	.slim {
		padding: 6px 6px 6px 14px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-sunk);
	}
	.slim input {
		flex: 1;
		min-inline-size: 0;
		border: 0;
		background: none;
	}
	.slim .dx-hint {
		padding-inline-end: 8px;
		white-space: nowrap;
	}
</style>
