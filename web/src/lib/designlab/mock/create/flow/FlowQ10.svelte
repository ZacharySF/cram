<script lang="ts">
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Link from '@lucide/svelte/icons/link';
	import Smartphone from '@lucide/svelte/icons/smartphone';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import PkButton from '../../picked/PkButton.svelte';
	import Qr from '../build/Qr.svelte';
	import DropZone from './DropZone.svelte';
	import FlowPage from './FlowPage.svelte';
	import MaterialRow from './MaterialRow.svelte';
	import Thumb from './Thumb.svelte';
	import { MATERIAL, NEW_COURSE } from './material.ts';

	/**
	 * q10, adding material. A: one drop zone with Documents / Photos / Links doors and the list with a status each.
	 * B: tabs, Links open, the URL previewing its page title over what is added so far. C: A beside an
	 * "Add from your phone" QR panel.
	 */
	let { k }: { k: 'A' | 'B' | 'C' } = $props();
	const TABS = [
		{ label: 'Files', n: 2 },
		{ label: 'Photos', n: 1 },
		{ label: 'Links', n: 0 },
		{ label: 'Paste text', n: 0 }
	];
	const SO_FAR = MATERIAL.filter((m) => m.kind !== 'link');
</script>

{#snippet back()}
	<PkButton variant="quiet" size="lg" icon={ArrowLeft}>Back</PkButton>
	<span class="grow"></span>
{/snippet}

{#if k === 'A'}
	<FlowPage title="Add your material" hint="Anything omp should read: documents, photos of your notes, links." width={820} top={40}>
		<DropZone doors height={170} />
		<ul class="list pk-pane">
			{#each MATERIAL as m (m.name)}<MaterialRow {m} />{/each}
		</ul>
		{#snippet foot()}
			{@render back()}
			<span class="pk-faint">2 of 4 ready</span>
			<PkButton variant="primary" size="lg">Next <ArrowRight /></PkButton>
		{/snippet}
	</FlowPage>
{:else if k === 'B'}
	<FlowPage title="Add your material" hint="Anything omp should read: documents, photos of your notes, links." width={820} top={40}>
		<div class="tabs" role="tablist">
			{#each TABS as t (t.label)}
				<span class="tab" class:on={t.label === 'Links'} role="tab" aria-selected={t.label === 'Links'}>
					{t.label}{#if t.n}<span class="n">{t.n}</span>{/if}
				</span>
			{/each}
		</div>
		<section class="panel pk-pane">
			<div class="url-field">
				<span class="pk-label">Paste a link</span>
				<span class="pk-input filled focus url"><Link /><span class="url-text">https://www.khanacademy.org/math/multivariable-calculus/multivariable-derivatives/…/multivariable-chain-rule</span></span>
			</div>
			<div class="preview">
				<span class="fav"><DitherFill ramp="center" from={0} to={0.8} cell={2} colors={[ink.a3]} /><span>k</span></span>
				<span class="pv-text">
					<span class="pv-title">Multivariable chain rule</span>
					<span class="pk-faint">khanacademy.org · an article and a 9 minute video</span>
				</span>
				<PkButton variant="primary" size="lg">Add link</PkButton>
			</div>
		</section>
		<section class="so-far">
			<span class="pk-label">Added so far</span>
			<ul class="list pk-pane">
				{#each SO_FAR as m (m.name)}<MaterialRow m={{ ...m, status: 'ready' }} status={false} />{/each}
			</ul>
		</section>
		{#snippet foot()}
			{@render back()}
			<PkButton variant="secondary" size="lg">Next <ArrowRight /></PkButton>
		{/snippet}
	</FlowPage>
{:else}
	<FlowPage title="Add your material" hint="Anything omp should read: documents, photos of your notes, links." width={1180} top={40}>
		<div class="c">
			<div class="left">
				<DropZone doors height={150} />
				<ul class="list pk-pane">
					{#each MATERIAL as m (m.name)}<MaterialRow {m} />{/each}
				</ul>
			</div>
			<aside class="phone pk-pane">
				<header class="ph-head">
					<span class="ph-ic"><Smartphone /></span>
					<h2 class="pk-h2">Add from your phone</h2>
				</header>
				<p class="pk-soft ph-hint">Point your phone’s camera here. Photos you take go straight into {NEW_COURSE.code}.</p>
				<div class="qr"><Qr size={196} /></div>
				<div class="live">
					<span class="pk-dot on"></span>
					<span>Phone connected</span>
					<span class="grow"></span>
					<span class="pk-faint">2 photos</span>
				</div>
				<div class="shots">
					<Thumb w={86} h={112} ramp="down" />
					<Thumb w={86} h={112} ramp="left" />
					<span class="slot pk-faint">Next one lands here</span>
				</div>
			</aside>
		</div>
		{#snippet foot()}
			{@render back()}
			<span class="pk-faint">2 of 4 ready</span>
			<PkButton variant="primary" size="lg">Next <ArrowRight /></PkButton>
		{/snippet}
	</FlowPage>
{/if}

<style>
	.grow {
		flex: 1;
	}
	.list {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	/* B */
	.tabs {
		display: flex;
		align-self: flex-start;
		gap: 4px;
		padding: 4px;
		border: 1px solid var(--dx-line-2);
		border-radius: 999px;
		background: var(--dx-sunk);
	}
	.tab {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		block-size: 38px;
		padding: 0 20px;
		border-radius: 999px;
		color: var(--dx-ink-2);
		font: 500 15px / 1 var(--pk-ui);
	}
	.tab.on {
		background: var(--dx-ink);
		color: var(--dx-ground);
		font-weight: 600;
	}
	.n {
		display: inline-grid;
		place-items: center;
		min-inline-size: 20px;
		block-size: 20px;
		padding: 0 6px;
		border-radius: 999px;
		background: var(--dx-line-2);
		color: var(--dx-ink);
		font-size: 12px;
	}
	.panel {
		display: grid;
		gap: 16px;
		padding: 22px 24px 24px;
		margin-block-start: -12px;
	}
	.url-field {
		display: grid;
		gap: 8px;
	}
	.url {
		min-block-size: 48px;
		font-size: 15px;
	}
	.url-text {
		min-inline-size: 0;
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
	}
	.preview {
		display: flex;
		align-items: center;
		gap: 16px;
		padding: 14px 14px 14px 14px;
		border: 1px solid var(--dx-line-2);
		border-radius: 12px;
		background: var(--dx-pane-2);
	}
	.fav {
		position: relative;
		isolation: isolate;
		overflow: hidden;
		display: grid;
		place-items: center;
		inline-size: 52px;
		block-size: 52px;
		flex: none;
		border-radius: 10px;
		background: var(--dx-sunk);
	}
	.fav span {
		position: relative;
		font: 700 22px / 1 var(--pk-ui);
	}
	.pv-text {
		flex: 1;
		display: grid;
		gap: 3px;
		font-size: 13.5px;
	}
	.pv-title {
		font-size: 17px;
		font-weight: 600;
	}
	.so-far {
		display: grid;
		gap: 8px;
	}
	/* C */
	.c {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 340px;
		gap: 20px;
		align-items: start;
	}
	.left {
		display: grid;
		gap: 16px;
	}
	.phone {
		display: grid;
		gap: 14px;
		padding: 22px 24px 24px;
	}
	.ph-head {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	.ph-ic {
		display: grid;
		place-items: center;
		inline-size: 34px;
		block-size: 34px;
		border-radius: 999px;
		background: var(--dx-line);
	}
	.ph-ic :global(svg) {
		inline-size: 17px;
		block-size: 17px;
	}
	.ph-hint {
		margin: 0;
		font-size: 14px;
	}
	.qr {
		justify-self: center;
		padding: 6px 0;
	}
	.qr :global(svg) {
		display: block;
		border-radius: 10px;
	}
	.live {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 10px 14px;
		border-radius: 999px;
		background: color-mix(in oklch, var(--dx-accent) 12%, transparent);
		font-size: 14px;
	}
	.live .pk-dot {
		--tone: var(--dx-accent);
		box-shadow: 0 0 0 3px color-mix(in oklch, var(--dx-accent) 25%, transparent);
	}
	.shots {
		display: flex;
		gap: 8px;
	}
	.slot {
		flex: 1;
		display: grid;
		place-items: center;
		padding: 0 8px;
		border: 1px dashed var(--dx-line-3);
		border-radius: 6px;
		font-size: 12px;
		text-align: center;
	}
</style>
