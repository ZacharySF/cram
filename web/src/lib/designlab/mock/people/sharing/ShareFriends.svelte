<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import Check from '@lucide/svelte/icons/check';
	import Copy from '@lucide/svelte/icons/copy';
	import Download from '@lucide/svelte/icons/download';
	import Send from '@lucide/svelte/icons/send';
	import PackageCheck from '@lucide/svelte/icons/package-check';
	import PkButton from '../../picked/PkButton.svelte';
	import { COURSE } from '../../data.ts';
	import { SHARE_COUNTS } from './data.ts';
	import { FRIENDS } from '../people.ts';
	import PkCourseShell from './PkCourseShell.svelte';
	import Scrim from './Scrim.svelte';

	/**
	 * q17 A: the Share sheet in the round-1 picks with your friends on top, each a face in a pill you tick (Priya and
	 * Marcus ticked), an optional note and “Send to 2 friends”; today's link and .cram file stay below.
	 * q17 D (`prebake`): the same sheet opening on a “Pre-bake for no AI” switch, on and done.
	 */
	let { prebake = false }: { prebake?: boolean } = $props();
	const TICKED = new Set(['priya', 'marcus']);
</script>

<PkCourseShell>
	{#snippet overlay()}
		<Scrim />
		<div class="sheet pk-raised" class:tall={prebake}>
			<header>
				<div class="words">
					<h2 class="pk-h2">Share {COURSE.code}</h2>
					<p class="pk-soft">They get the map and the cards and start fresh. Your progress stays yours.</p>
				</div>
				<span class="close"><X /></span>
			</header>

			{#if prebake}
				<section class="bake">
					<div class="switch-row">
						<div class="words">
							<span class="pk-h3">Pre-bake for no AI</span>
							<span class="pk-soft hint">omp writes the probe questions, answers and checks into the course, so whoever gets it needs no omp or Claude.</span>
						</div>
						<span class="pk-toggle on"></span>
					</div>
					<div class="baked">
						<PackageCheck />
						<span class="what">Pre-baked: 26 probe questions · {SHARE_COUNTS.cards} cards checked</span>
						<span class="pk-faint">Just now</span>
					</div>
				</section>
			{/if}

			<section class="friends">
				<span class="pk-label">Send to friends</span>
				<div class="faces">
					{#each FRIENDS as f (f.id)}
						{@const on = TICKED.has(f.id)}
						<span class="face" class:on>
							<span class="pk-avatar" style:--tone={f.tone}>{f.initials}</span>
							<span class="who">
								<span class="name">{f.name.split(' ')[0]}</span>
								<span class="pk-faint what">{f.studying === COURSE.code ? `Also in ${COURSE.code}` : f.major}</span>
							</span>
							<span class="tick">{#if on}<Check />{/if}</span>
						</span>
					{/each}
				</div>
				<div class="pk-input note">Add a note, if you like</div>
				<div class="send"><PkButton variant="primary" size="lg" icon={Send}>Send to 2 friends</PkButton></div>
			</section>

			<section class="other">
				<span class="pk-label">Or share another way</span>
				<div class="row">
					<div class="pk-input filled link">cram.study/s/k7p2-math-251</div>
					<PkButton icon={Copy}>Copy link</PkButton>
				</div>
				<div class="row">
					<span class="pk-soft file">Send a file any way you like; opening it in cram shows what’s inside first.</span>
					<PkButton icon={Download}>Download .cram</PkButton>
				</div>
			</section>
		</div>
	{/snippet}
</PkCourseShell>

<style>
	.sheet {
		position: absolute;
		z-index: 6;
		inset-block-start: 96px;
		inset-inline: 0;
		margin-inline: auto;
		inline-size: 620px;
		display: grid;
	}
	.sheet.tall {
		inset-block-start: 40px;
	}
	.bake {
		display: grid;
		gap: 12px;
		margin: 22px 28px 0;
		padding: 16px 18px;
		border: 1px solid color-mix(in oklch, var(--dx-accent) 55%, transparent);
		border-radius: 14px;
		background: color-mix(in oklch, var(--dx-accent) 8%, var(--dx-sunk));
	}
	.switch-row {
		display: flex;
		align-items: center;
		gap: 20px;
	}
	.switch-row .words {
		flex: 1;
		gap: 4px;
	}
	.hint {
		font-size: 13.5px;
	}
	.switch-row .pk-toggle {
		inline-size: 44px;
		block-size: 24px;
	}
	.switch-row .pk-toggle::after {
		inline-size: 20px;
		block-size: 20px;
	}
	.switch-row .pk-toggle.on::after {
		transform: translateX(20px);
	}
	.baked {
		display: flex;
		align-items: center;
		gap: 10px;
		padding-block-start: 12px;
		border-block-start: 1px solid var(--dx-line);
		font-size: 14px;
	}
	.baked :global(svg) {
		inline-size: 18px;
		block-size: 18px;
		color: var(--dx-accent);
	}
	.baked .what {
		flex: 1;
		font-weight: 600;
	}
	.baked .pk-faint {
		font-size: 13px;
	}
	header {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 16px;
		padding: 24px 22px 0 28px;
	}
	.words {
		display: grid;
		gap: 6px;
	}
	.words p {
		margin: 0;
		font-size: 14px;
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
	.friends {
		display: grid;
		gap: 14px;
		padding: 24px 28px 28px;
	}
	.faces {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 10px;
	}
	.face {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 8px 12px 8px 8px;
		border: 1px solid var(--dx-line-2);
		border-radius: 999px;
		background: var(--dx-sunk);
	}
	.face.on {
		border-color: var(--dx-accent);
		background: color-mix(in oklch, var(--dx-accent) 14%, var(--dx-sunk));
	}
	.face .pk-avatar {
		inline-size: 40px;
		block-size: 40px;
		font-size: 14px;
	}
	.who {
		flex: 1;
		display: grid;
		min-inline-size: 0;
	}
	.name {
		font: 600 15px / 1.25 var(--pk-ui);
	}
	.what {
		font-size: 12.5px;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.tick {
		display: inline-grid;
		place-items: center;
		inline-size: 24px;
		block-size: 24px;
		flex: none;
		border: 1.5px solid var(--dx-line-3);
		border-radius: 999px;
	}
	.on .tick {
		border-color: var(--dx-accent);
		background: var(--dx-accent);
		color: var(--dx-ground);
	}
	.tick :global(svg) {
		inline-size: 14px;
		block-size: 14px;
		stroke-width: 3;
	}
	.note {
		min-block-size: 44px;
	}
	.send {
		display: flex;
		justify-content: flex-end;
	}
	.other {
		display: grid;
		gap: 12px;
		padding: 20px 28px 26px;
		border-block-start: 1px solid var(--dx-line);
		background: color-mix(in oklch, var(--dx-sunk) 60%, transparent);
	}
	.row {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	.link {
		flex: 1;
	}
	.file {
		flex: 1;
		font-size: 13.5px;
	}
</style>
