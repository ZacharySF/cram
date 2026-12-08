<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import Copy from '@lucide/svelte/icons/copy';
	import FileText from '@lucide/svelte/icons/file-text';
	import Folder from '@lucide/svelte/icons/folder';
	import Mail from '@lucide/svelte/icons/mail';
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import NotebookPen from '@lucide/svelte/icons/notebook-pen';
	import Plus from '@lucide/svelte/icons/plus';
	import Printer from '@lucide/svelte/icons/printer';
	import Radio from '@lucide/svelte/icons/radio';
	import Search from '@lucide/svelte/icons/search';
	import X from '@lucide/svelte/icons/x';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import PkFrame from '../../picked/PkFrame.svelte';
	import PkButton from '../../picked/PkButton.svelte';
	import Phone from '../../picked/Phone.svelte';
	import { COURSES } from '../../data.ts';

	/**
	 * q13 C: share to cram from any app. 1: the iOS share sheet over Files with cram among the apps; 2: cram's
	 * small sheet "Add to…" with your courses and "New course"; 3: done, a tick, and omp starts reading it.
	 */
	const FILE = { name: 'Stewart ch. 14.pdf', about: 'PDF document · 4.2 MB' };
	const RECENTS = [
		{ name: 'Stewart ch. 14.pdf', meta: 'Today, 9:12 · 4.2 MB' },
		{ name: 'Lab report draft.docx', meta: 'Yesterday · 88 KB' },
		{ name: 'Slides week 9.pdf', meta: 'Mon · 5.3 MB' },
		{ name: 'Circuits HW 7.pdf', meta: 'Sun · 410 KB' },
		{ name: 'Periodic table.png', meta: 'Dec 1 · 1.1 MB' }
	];
	const APPS = [
		{ name: 'AirDrop', icon: Radio, bg: 'linear-gradient(#5ac8fa, #0a84ff)' },
		{ name: 'Messages', icon: MessageCircle, bg: 'linear-gradient(#5ff777, #2fc94d)' },
		{ name: 'Mail', icon: Mail, bg: 'linear-gradient(#55b6ff, #1a73e8)' },
		{ name: 'cram', icon: null, bg: '' },
		{ name: 'Notes', icon: NotebookPen, bg: 'linear-gradient(#ffe066, #ffc300)' }
	];
</script>

{#snippet files()}
	<div class="files">
		<header class="f-head">
			<span class="f-title">Recents</span>
			<span class="f-search"><Search />Search</span>
		</header>
		<ul class="f-list">
			{#each RECENTS as r, i (r.name)}
				<li class:hot={i === 0}>
					<span class="f-icon"><FileText /></span>
					<span class="f-text"><span>{r.name}</span><span class="f-meta">{r.meta}</span></span>
				</li>
			{/each}
		</ul>
	</div>
{/snippet}

{#snippet cramIcon(size: number)}
	<span class="cram-icon" style:--z={`${size}px`}>
		<DitherFill ramp="up" from={-0.2} to={0.45} cell={2} colors={[ink.accent]} />
		<span class="pk-word">c<span class="bang">!</span></span>
	</span>
{/snippet}

{#snippet fileRow()}
	<div class="file-row">
		<span class="f-icon big"><FileText /></span>
		<span class="f-text"><span class="pk-h3">{FILE.name}</span><span class="pk-faint">{FILE.about}</span></span>
	</div>
{/snippet}

<PkFrame>
	<div class="row-phones">
		<Phone scale={0.9} label="1 · Share from any app">
			<div class="screen">
				{@render files()}
				<div class="dim"></div>
				<div class="ios-sheet">
					<div class="ios-head">
						<span class="f-icon big"><FileText /></span>
						<span class="f-text"><span class="ios-name">{FILE.name}</span><span class="f-meta">{FILE.about}</span></span>
						<span class="ios-x"><X /></span>
					</div>
					<div class="apps">
						{#each APPS as a (a.name)}
							<span class="app" class:pick={a.name === 'cram'}>
								{#if a.icon}{@const Icon = a.icon}<span class="app-icon" style:background={a.bg}><Icon /></span>{:else}{@render cramIcon(62)}{/if}
								<span class="app-name">{a.name}</span>
							</span>
						{/each}
					</div>
					<ul class="actions">
						<li>Copy<Copy /></li>
						<li>Save to Files<Folder /></li>
						<li>Print<Printer /></li>
					</ul>
				</div>
			</div>
		</Phone>

		<Phone scale={0.9} label="2 · Pick a course, or a new one">
			<div class="screen">
				{@render files()}
				<div class="dim"></div>
				<div class="cram-sheet">
					<header class="c-head">
						<span class="c-cancel">Cancel</span>
						<span class="c-title">{@render cramIcon(22)} Add to cram</span>
						<span></span>
					</header>
					<div class="c-body">
						{@render fileRow()}
						<h2 class="pk-h2">Add to…</h2>
						<ul class="courses">
							{#each COURSES as c, i (c.id)}
								<li class:on={i === 0}>
									<span class="tile" style:--tone={`var(--dx-a${(i % 3) + 1}, var(--dx-accent))`}></span>
									<span class="f-text"><span class="pk-h3">{c.code}</span><span class="pk-faint">{c.title}</span></span>
									{#if i === 0}<span class="ok"><Check /></span>{/if}
								</li>
							{/each}
							<li class="new">
								<span class="tile plus"><Plus /></span>
								<span class="f-text"><span class="pk-h3">New course</span><span class="pk-faint">omp builds one from this file</span></span>
							</li>
						</ul>
					</div>
					<div class="c-foot"><PkButton variant="primary" size="lg" wide>Add to {COURSES[0].code}</PkButton></div>
				</div>
			</div>
		</Phone>

		<Phone scale={0.9} label="3 · Done">
			<div class="screen">
				{@render files()}
				<div class="dim"></div>
				<div class="cram-sheet">
					<header class="c-head">
						<span></span>
						<span class="c-title">{@render cramIcon(22)} Add to cram</span>
						<span></span>
					</header>
					<div class="c-done">
						<span class="big-tick"><Check /></span>
						<h2 class="pk-title">Added to {COURSES[0].code}</h2>
						<p class="pk-soft">omp is reading {FILE.name} now. It shows up in the course in a minute.</p>
					</div>
					<div class="c-foot"><PkButton size="lg" wide>Done</PkButton></div>
				</div>
			</div>
		</Phone>
	</div>
</PkFrame>

<style>
	.row-phones {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 56px;
		block-size: 100%;
	}
	.screen {
		position: absolute;
		inset: 0;
		overflow: hidden;
		font-family: system-ui, -apple-system, sans-serif;
	}

	/* the Files app behind */
	.files {
		position: absolute;
		inset: 0;
		background: #000;
		color: #fff;
	}
	.f-head {
		display: grid;
		gap: 10px;
		padding: 14px 18px 10px;
	}
	.f-title {
		font: 700 32px / 1.1 system-ui, sans-serif;
	}
	.f-search {
		display: flex;
		align-items: center;
		gap: 6px;
		block-size: 36px;
		padding: 0 10px;
		border-radius: 10px;
		background: #1c1c1e;
		color: #8e8e93;
		font-size: 16px;
	}
	.f-search :global(svg) {
		inline-size: 16px;
		block-size: 16px;
	}
	.f-list {
		list-style: none;
		margin: 0;
		padding: 0 18px;
	}
	.f-list li {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 10px 0;
		border-block-end: 1px solid #2c2c2e;
	}
	.f-icon {
		display: grid;
		place-items: center;
		inline-size: 38px;
		block-size: 46px;
		flex: none;
		border-radius: 4px;
		background: #f2f2f7;
		color: #c0392b;
	}
	.f-icon :global(svg) {
		inline-size: 20px;
		block-size: 20px;
	}
	.f-icon.big {
		inline-size: 42px;
		block-size: 52px;
	}
	.f-text {
		display: grid;
		gap: 2px;
		flex: 1;
		min-inline-size: 0;
		font-size: 16px;
	}
	.f-meta {
		color: #8e8e93;
		font-size: 13px;
	}
	.dim {
		position: absolute;
		inset: 0;
		background: rgb(0 0 0 / 0.5);
	}

	/* iOS share sheet */
	.ios-sheet {
		position: absolute;
		inset-inline: 0;
		inset-block-end: 0;
		block-size: 500px;
		padding: 16px 16px 0;
		border-radius: 14px 14px 0 0;
		background: #1c1c1e;
		color: #fff;
	}
	.ios-head {
		display: flex;
		align-items: center;
		gap: 12px;
		padding-block-end: 16px;
		border-block-end: 1px solid #38383a;
	}
	.ios-name {
		font-weight: 600;
	}
	.ios-x {
		display: grid;
		place-items: center;
		inline-size: 30px;
		block-size: 30px;
		border-radius: 999px;
		background: #3a3a3c;
		color: #aeaeb2;
	}
	.ios-x :global(svg) {
		inline-size: 16px;
		block-size: 16px;
	}
	.apps {
		display: flex;
		justify-content: space-between;
		padding: 20px 2px 18px;
		border-block-end: 1px solid #38383a;
	}
	.app {
		display: grid;
		justify-items: center;
		gap: 7px;
		inline-size: 66px;
	}
	.app-icon {
		display: grid;
		place-items: center;
		inline-size: 62px;
		block-size: 62px;
		border-radius: 15px;
		color: #fff;
	}
	.app-icon :global(svg) {
		inline-size: 30px;
		block-size: 30px;
	}
	.app-name {
		font-size: 12px;
		color: #e5e5ea;
	}
	.app.pick .app-name {
		color: #fff;
		font-weight: 600;
	}
	.app.pick :global(.cram-icon) {
		outline: 3px solid var(--dx-accent);
		outline-offset: 3px;
	}
	.actions {
		list-style: none;
		margin: 18px 0 0;
		padding: 0;
		border-radius: 12px;
		background: #2c2c2e;
	}
	.actions li {
		display: flex;
		align-items: center;
		justify-content: space-between;
		block-size: 48px;
		padding: 0 16px;
		border-block-start: 1px solid #3a3a3c;
		font-size: 16px;
	}
	.actions li:first-child {
		border: 0;
	}
	.actions :global(svg) {
		inline-size: 20px;
		block-size: 20px;
		color: #fff;
	}

	/* the cram app icon */
	.cram-icon {
		position: relative;
		isolation: isolate;
		overflow: hidden;
		display: inline-grid;
		place-items: center;
		inline-size: var(--z);
		block-size: var(--z);
		flex: none;
		border-radius: calc(var(--z) * 0.24);
		background: var(--dx-ground);
		box-shadow: inset 0 0 0 1px var(--dx-line-2);
		vertical-align: middle;
	}
	.cram-icon .pk-word {
		position: relative;
		font-size: calc(var(--z) * 0.5);
		color: var(--dx-ink);
	}

	/* cram's share extension, in the picked direction */
	.cram-sheet {
		position: absolute;
		inset: 46px 0 0;
		display: grid;
		grid-template-rows: auto minmax(0, 1fr) auto;
		border-radius: 14px 14px 0 0;
		background: var(--dx-ground);
		border-block-start: 1px solid var(--dx-line-2);
		font-family: var(--pk-ui);
	}
	.c-head {
		display: grid;
		grid-template-columns: 1fr auto 1fr;
		align-items: center;
		block-size: 56px;
		padding: 0 18px;
		border-block-end: 1px solid var(--dx-line);
	}
	.c-cancel {
		color: var(--dx-accent-ink);
		font-size: 16px;
	}
	.c-title {
		display: flex;
		align-items: center;
		gap: 8px;
		font: 600 16px / 1 var(--pk-ui);
	}
	.c-body {
		display: grid;
		align-content: start;
		gap: 18px;
		padding: 20px;
	}
	.file-row {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 12px;
		border: 1px solid var(--dx-line);
		background: var(--dx-pane);
		font-size: 13px;
	}
	.courses {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 8px;
	}
	.courses li {
		display: flex;
		align-items: center;
		gap: 14px;
		min-block-size: 62px;
		padding: 10px 14px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-pane);
		font-size: 13.5px;
	}
	.courses li.on {
		border-color: var(--dx-accent);
		background: color-mix(in oklch, var(--dx-accent) 12%, var(--dx-pane));
	}
	.courses li.new {
		border-style: dashed;
		background: transparent;
	}
	.tile {
		inline-size: 12px;
		block-size: 12px;
		border-radius: 999px;
		flex: none;
		background: var(--tone);
	}
	.tile.plus {
		display: grid;
		place-items: center;
		inline-size: 28px;
		block-size: 28px;
		margin-inline: -8px;
		background: var(--dx-line);
		color: var(--dx-ink);
	}
	.tile.plus :global(svg) {
		inline-size: 16px;
		block-size: 16px;
	}
	.ok {
		display: grid;
		place-items: center;
		inline-size: 24px;
		block-size: 24px;
		border-radius: 999px;
		background: var(--dx-accent);
		color: var(--dx-ground);
	}
	.ok :global(svg) {
		inline-size: 15px;
		block-size: 15px;
		stroke-width: 3;
	}
	.c-foot {
		padding: 12px 20px 40px;
	}
	.c-foot :global(.btn) {
		block-size: 54px;
		font-size: 17px;
	}
	.c-done {
		display: grid;
		place-content: center;
		justify-items: center;
		gap: 14px;
		padding: 24px 32px 80px;
		text-align: center;
	}
	.c-done p {
		margin: 0;
		font-size: 15px;
	}
	.c-done .pk-title {
		font-size: 28px;
	}
	.big-tick {
		display: grid;
		place-items: center;
		inline-size: 88px;
		block-size: 88px;
		margin-block-end: 8px;
		border-radius: 999px;
		background: var(--dx-accent);
		color: var(--dx-ground);
	}
	.big-tick :global(svg) {
		inline-size: 46px;
		block-size: 46px;
		stroke-width: 3;
	}
</style>
