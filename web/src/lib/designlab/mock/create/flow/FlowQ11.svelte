<script lang="ts">
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import Check from '@lucide/svelte/icons/check';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import Flame from '@lucide/svelte/icons/flame';
	import Sprout from '@lucide/svelte/icons/sprout';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import PkButton from '../../picked/PkButton.svelte';
	import FlowPage from './FlowPage.svelte';
	import SettingsList from './SettingsList.svelte';
	import Thumb from './Thumb.svelte';
	import { VIDEOS } from './material.ts';

	/**
	 * q11, videos and settings. A: the short settings list. B: three preset cards, Cram for an exam picked, with
	 * "Change details" for A's list. C: plain sentences with tappable blanks, the videos blank open.
	 */
	let { k }: { k: 'A' | 'B' | 'C' } = $props();
	const PRESETS = [
		{ icon: Flame, title: 'Cram for an exam', about: 'Everything aimed at Dec 20. More practice, less reading.', fills: ['90 minutes a day', 'Short videos', 'Quiz every day', 'A mock exam on Dec 18'], on: true },
		{ icon: Sprout, title: 'Steady learning', about: 'Learn each unit properly, a little every day.', fills: ['45 minutes a day', 'Short videos', 'Quiz every other day', 'No rush'], on: false },
		{ icon: RotateCcw, title: 'Just review', about: 'You know it already. Keep it fresh.', fills: ['15 minutes a day', 'No videos', 'Quick questions only', 'Before you forget'], on: false }
	];
	const VIDEO_CHOICES = ['short videos', 'longer videos', 'no videos'];
</script>

{#snippet back()}
	<PkButton variant="quiet" size="lg" icon={ArrowLeft}>Back</PkButton>
	<span class="grow"></span>
{/snippet}

{#if k === 'A'}
	<FlowPage title="How do you want to study?" hint="Pick what suits you. You can change all of it later." width={820} top={40}>
		<SettingsList />
		{#snippet foot()}
			{@render back()}
			<PkButton variant="primary" size="lg">Build with omp</PkButton>
		{/snippet}
	</FlowPage>
{:else if k === 'B'}
	<FlowPage title="How do you want to study?" hint="Pick one and omp sets everything up. You can change it later." width={1080} top={48}>
		<div class="presets">
			{#each PRESETS as p (p.title)}
				<section class="preset pk-pane" class:on={p.on}>
					{#if p.on}<span class="glow"><DitherFill ramp="down" from={-0.5} to={0.3} cell={3} colors={[ink.accent]} opacity={0.5} /></span>{/if}
					<header>
						<span class="p-ic"><p.icon /></span>
						{#if p.on}<span class="picked"><Check /></span>{/if}
					</header>
					<h2 class="p-title">{p.title}</h2>
					<p class="pk-soft p-about">{p.about}</p>
					<ul class="fills">
						{#each p.fills as f (f)}<li>{f}</li>{/each}
					</ul>
				</section>
			{/each}
		</div>
		<div class="details">
			<PkButton variant="secondary" size="lg">Change details <ChevronDown /></PkButton>
			<span class="pk-faint">Videos, minutes a day, exam date and quiz mix, one by one.</span>
		</div>
		{#snippet foot()}
			{@render back()}
			<PkButton variant="primary" size="lg">Build with omp</PkButton>
		{/snippet}
	</FlowPage>
{:else}
	<FlowPage title="How do you want to study?" hint="Tap any blank to change it." width={940} top={56}>
		<p class="sentences">
			I have <span class="blank">45 minutes</span> a day. My exam is <span class="blank">Dec 20</span>. Show me
			<span class="blank open"
				>short videos
				<span class="pop pk-raised">
					{#each VIDEO_CHOICES as c (c)}
						<span class="choice" class:on={c === 'short videos'}>{c}{#if c === 'short videos'}<Check />{/if}</span>
					{/each}
					<span class="pop-vids">
						<span class="pk-label">Short videos from YouTube, like</span>
						<span class="pop-thumbs">
							{#each VIDEOS as v (v.title)}<Thumb kind="video" w={112} h={63} ramp={v.ramp} length={v.length} />{/each}
						</span>
					</span>
				</span></span
			>
			and quiz me <span class="blank">every day</span>.
		</p>
		{#snippet foot()}
			{@render back()}
			<PkButton variant="primary" size="lg">Build with omp</PkButton>
		{/snippet}
	</FlowPage>
{/if}

<style>
	.grow {
		flex: 1;
	}
	/* B */
	.presets {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 16px;
	}
	.preset {
		isolation: isolate;
		overflow: hidden;
		display: grid;
		align-content: start;
		gap: 10px;
		padding: 24px 26px 26px;
	}
	.preset.on {
		border-color: var(--dx-accent);
		box-shadow: 0 0 0 1px var(--dx-accent);
	}
	.glow {
		position: absolute;
		inset: 0 0 auto;
		block-size: 110px;
		z-index: -1;
	}
	.preset header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-block-end: 8px;
	}
	.p-ic {
		display: grid;
		place-items: center;
		inline-size: 44px;
		block-size: 44px;
		border-radius: 999px;
		background: var(--dx-line);
	}
	.on .p-ic {
		background: var(--dx-ink);
		color: var(--dx-ground);
	}
	.p-ic :global(svg) {
		inline-size: 20px;
		block-size: 20px;
	}
	.picked {
		display: grid;
		place-items: center;
		inline-size: 26px;
		block-size: 26px;
		border-radius: 999px;
		background: var(--dx-accent);
		color: var(--dx-ground);
	}
	.picked :global(svg) {
		inline-size: 15px;
		block-size: 15px;
	}
	.p-title {
		margin: 0;
		font: 600 24px / 1.2 var(--pk-ui);
		letter-spacing: -0.015em;
	}
	.p-about {
		margin: 0;
		min-block-size: 3em;
		font-size: 15px;
	}
	.fills {
		list-style: none;
		margin: 6px 0 0;
		padding: 0;
		display: grid;
	}
	.fills li {
		padding: 9px 0;
		border-block-start: 1px solid var(--dx-line);
		color: var(--dx-ink-2);
		font-size: 14px;
	}
	.on .fills li {
		color: var(--dx-ink);
	}
	.details {
		display: flex;
		align-items: center;
		gap: 16px;
	}
	/* C */
	.sentences {
		margin: 0;
		font: 400 44px / 1.75 var(--pk-ui);
		letter-spacing: -0.02em;
		color: var(--dx-ink-2);
	}
	.blank {
		position: relative;
		display: inline-block;
		padding: 0 14px;
		border-radius: 999px;
		border: 1.5px dashed var(--dx-line-3);
		background: var(--dx-sunk);
		color: var(--dx-ink);
		font-weight: 500;
		line-height: 1.35;
	}
	.blank.open {
		border-style: solid;
		border-color: var(--dx-accent);
		background: color-mix(in oklch, var(--dx-accent) 14%, var(--dx-sunk));
	}
	.pop {
		position: absolute;
		z-index: 2;
		inset-block-start: calc(100% + 10px);
		inset-inline-start: 0;
		inline-size: 400px;
		display: grid;
		gap: 2px;
		padding: 8px;
		border-radius: 14px;
		letter-spacing: 0;
		line-height: 1.4;
	}
	.choice {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 10px 14px;
		border-radius: 10px;
		color: var(--dx-ink-2);
		font-size: 17px;
		font-weight: 400;
	}
	.choice.on {
		background: var(--dx-line);
		color: var(--dx-ink);
		font-weight: 500;
	}
	.choice :global(svg) {
		inline-size: 17px;
		block-size: 17px;
	}
	.pop-vids {
		display: grid;
		gap: 8px;
		margin-block-start: 6px;
		padding: 12px 14px 8px;
		border-block-start: 1px solid var(--dx-line);
	}
	.pop-thumbs {
		display: flex;
		gap: 8px;
	}
</style>
