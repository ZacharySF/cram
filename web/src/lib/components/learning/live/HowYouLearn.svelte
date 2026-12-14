<script lang="ts">
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import FlaskConical from '@lucide/svelte/icons/flask-conical';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Button from '#lib/dx/Button.svelte';
	import DotField from '#lib/dx/DotField.svelte';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import Loader from '#lib/dx/Loader.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import TypeEmblem from '#lib/components/learning/TypeEmblem.svelte';
	import LearningDials from './LearningDials.svelte';
	import { learning } from '#lib/learning.svelte.ts';
	import { message } from '#lib/api/events.svelte.ts';
	import { goto } from '$app/navigation';
	import { shortDate } from '#lib/format.ts';
	import { labMinutes, shortName } from './mode.ts';

	/**
	 * You › How you learn: the learner's type card (nearest type, a streak of the second, what the tutor promises, where
	 * it comes from, when the lab was), the six dials always adjustable, and Retake the lab. With no profile yet, an
	 * invitation to the lab with Skip.
	 */
	$effect(() => {
		void learning.load();
	});
	/** the lab, coming back here when it's done */
	const LAB = '/learn?back=/profile';

	const catalog = $derived(learning.catalog);
	const profile = $derived(learning.profile);
	const tookLab = $derived(!!profile && profile.answers.length > 0);
	/** a type means something once the lab was taken or a dial was moved; a skipped lab sits at neutral */
	const measured = $derived(tookLab || !!profile?.moves.length);
	const primary = $derived(measured && profile?.mix[0] ? catalog?.types.find((t) => t.id === profile.mix[0].typeId) : undefined);
	const second = $derived(measured && profile?.mix[1] ? catalog?.types.find((t) => t.id === profile.mix[1].typeId) : undefined);
	const promises = $derived(profile?.promises.filter((p) => !p.struck) ?? []);

	let skipping = $state(false);
	let error = $state<string | null>(null);

	async function skip() {
		skipping = true;
		error = null;
		try {
			await learning.patch({ skipped: true, why: 'Skipped the lab' });
		} catch (e) {
			error = `Couldn’t skip: ${message(e)}`;
		} finally {
			skipping = false;
		}
	}
</script>

<section class="learn" aria-labelledby="learn-title">
	<div class="bar">
		<div class="words">
			<h2 class="h2" id="learn-title">How you learn</h2>
			<p class="dx-hint">Applies to every course; a chat can switch it.</p>
		</div>
		<span class="grow"></span>
		{#if tookLab && profile}
			<span class="from dx-label"
				><FlaskConical aria-hidden="true" />From the lab{#if profile.labAt}&nbsp;· {shortDate(profile.labAt)}{/if}{#if labMinutes(profile.answers)}&nbsp;· {labMinutes(profile.answers)} min{/if}</span
			>
			<Button onclick={() => goto(LAB)}>{#snippet icon()}<RotateCcw aria-hidden="true" />{/snippet}Retake the lab</Button>
		{:else if profile?.skipped}
			<span class="from dx-label"><FlaskConical aria-hidden="true" />You skipped the lab</span>
			<Button onclick={() => goto(LAB)}>{#snippet icon()}<ArrowRight aria-hidden="true" />{/snippet}Find how you learn · 3 min</Button>
		{/if}
	</div>

	{#if learning.error && !catalog}
		<p class="dx-error" role="alert">Couldn’t load how you learn: {learning.error} <button type="button" class="dx-link" onclick={() => learning.load()}>Try again</button></p>
	{:else if !catalog || !learning.loaded}
		<div class="wait"><Loader kind="breathe" size={16} label="Loading how you learn" /></div>
	{:else if !profile || (!tookLab && !profile.skipped)}
		<article class="invite dx-pane">
			<div class="sweep" aria-hidden="true"><DitherFill ramp="right" from={0.1} to={1} fill={0.8} cell={3} colors={ink.sweep} /></div>
			<div class="emblems" aria-hidden="true">
				{#each catalog.types.slice(0, 3) as t (t.id)}<TypeEmblem id={t.id} size={44} />{/each}
			</div>
			<div class="ask">
				<span class="dx-label">From the lab · 3 min</span>
				<h3 class="name">Find how you learn</h3>
				<p class="dx-soft">Eight quick would-you-rathers built from your own course. Your tutor then teaches the way that sticks for you, and you can turn every dial after.</p>
			</div>
			<div class="go">
				<Button variant="primary" onclick={() => goto(LAB)}>{#snippet icon()}<ArrowRight aria-hidden="true" />{/snippet}Find how you learn · 3 min</Button>
				<Button variant="quiet" onclick={skip} busy={skipping}>Skip</Button>
			</div>
			{#if error}<p class="dx-error" role="alert">{error}</p>{/if}
		</article>
	{:else}
		<div class="body">
			<article class="type dx-pane">
				<div class="band" aria-hidden="true"><DotField energy={0.3} /></div>
				{#if primary}
					<TypeEmblem id={primary.id} size={76} />
					<div class="named">
						<span class="dx-label">Your learning type{#if profile.mix[0]}&nbsp;· {profile.mix[0].share}%{/if}</span>
						<h3 class="name">{primary.name}</h3>
						<p class="motto">“{primary.motto}”</p>
					</div>
				{:else}
					<div class="named">
						<span class="dx-label">Your learning type</span>
						<h3 class="name">Not measured yet</h3>
						<p class="dx-soft">You skipped the lab. <a class="dx-link" href={LAB}>Find how you learn · 3 min</a></p>
					</div>
				{/if}
				{#if second && profile.mix[1]}
					<div class="second">
						<TypeEmblem id={second.id} size={34} />
						<div>
							<span class="dx-label">With a streak of · {profile.mix[1].share}%</span>
							<p><strong>{shortName(second.name)}</strong> <span class="faint">· {second.motto}</span></p>
						</div>
					</div>
				{/if}
				{#if promises.length}
					<div class="promises">
						<span class="dx-label">Your tutor will</span>
						<ol>
							{#each promises as p, i (p.id)}<li><span class="n">{i + 1}</span>{p.text}</li>{/each}
						</ol>
					</div>
				{/if}
				{#if primary}<p class="lineage dx-label">{primary.lineage}</p>{/if}
			</article>

			<section class="dials dx-pane" aria-labelledby="dials-title">
				<header class="dhead">
					<h3 class="h3" id="dials-title">Your six dials</h3>
					<span class="faint">Nudge any. We measure what sticks, not just what you like.</span>
				</header>
				<LearningDials {catalog} {profile} />
			</section>
		</div>
	{/if}
</section>

<style>
	.learn {
		display: grid;
		gap: 14px;
	}
	.bar {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		gap: 12px 16px;
	}
	.words {
		display: grid;
		gap: 4px;
	}
	.words .dx-hint {
		margin: 0;
	}
	.h2 {
		margin: 0;
		font: 400 20px / 1.2 var(--dx-pixel);
	}
	.h3 {
		margin: 0;
		font-size: 15px;
		font-weight: 600;
	}
	.grow {
		flex: 1;
	}
	.faint {
		color: var(--dx-ink-3);
	}
	.from {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding-block-end: 8px;
	}
	.from :global(svg) {
		inline-size: 13px;
		block-size: 13px;
	}
	.wait {
		padding: 20px;
	}

	.invite {
		position: relative;
		overflow: hidden;
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		align-items: center;
		gap: 20px 28px;
		padding: 24px;
	}
	.sweep {
		position: absolute;
		inset: 0 0 0 auto;
		inline-size: 45%;
		opacity: 0.35;
		pointer-events: none;
		mask-image: linear-gradient(to right, transparent, black);
	}
	.invite > :not(.sweep) {
		position: relative;
	}
	.emblems {
		display: flex;
	}
	.emblems :global(.emblem + .emblem) {
		margin-inline-start: -10px;
	}
	.ask {
		display: grid;
		gap: 4px;
	}
	.ask p {
		margin: 0;
		max-inline-size: 60ch;
		font-size: 14px;
		line-height: 1.5;
	}
	.go {
		display: flex;
		gap: 8px;
		align-items: center;
	}
	@media (max-width: 860px) {
		.invite {
			grid-template-columns: 1fr;
		}
	}

	.body {
		display: grid;
		grid-template-columns: minmax(300px, 372px) minmax(0, 1fr);
		gap: var(--dx-gap);
	}
	@media (max-width: 900px) {
		.body {
			grid-template-columns: 1fr;
		}
	}
	.type {
		position: relative;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		gap: 16px;
		padding: 24px 24px 20px;
	}
	.band {
		position: absolute;
		inset: 0 0 auto;
		block-size: 130px;
		opacity: 0.7;
		pointer-events: none;
		mask-image: linear-gradient(to bottom, black, transparent);
	}
	.type > :not(.band) {
		position: relative;
	}
	.named {
		display: grid;
		gap: 4px;
	}
	.named p {
		margin: 0;
	}
	.name {
		margin: 2px 0 0;
		font-size: 30px;
		font-weight: 600;
		line-height: 1.1;
		letter-spacing: -0.02em;
	}
	.motto {
		color: var(--dx-ink-2);
		font-size: 17px;
		font-style: italic;
	}
	.second {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 10px 12px;
		border: 1px solid var(--dx-line);
		background: var(--dx-sunk);
	}
	.second p {
		margin: 0;
		font-size: 13.5px;
		line-height: 1.4;
	}
	.second strong {
		font-weight: 600;
	}
	.promises {
		display: grid;
		gap: 8px;
	}
	.promises ol {
		display: grid;
		gap: 8px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.promises li {
		display: flex;
		gap: 10px;
		font-size: 14px;
		line-height: 1.45;
	}
	.n {
		flex: none;
		display: inline-grid;
		place-items: center;
		inline-size: 20px;
		block-size: 20px;
		border: 1px solid var(--dx-line-2);
		border-radius: 4px;
		color: var(--dx-ink-3);
		font: 400 11px / 1 var(--dx-mono);
	}
	.lineage {
		margin: auto 0 0;
		padding-block-start: 12px;
		border-block-start: 1px solid var(--dx-line);
	}
	.dials {
		display: grid;
		align-content: start;
		gap: 18px;
		padding: 22px 24px 18px;
	}
	.dhead {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 4px 14px;
	}
	.dhead .faint {
		font-size: 13.5px;
	}
</style>
