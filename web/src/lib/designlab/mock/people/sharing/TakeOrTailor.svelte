<script lang="ts">
	import PackageCheck from '@lucide/svelte/icons/package-check';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import PkFrame from '../../picked/PkFrame.svelte';
	import PkButton from '../../picked/PkButton.svelte';
	import PkPreviewCard from './PkPreviewCard.svelte';

	/**
	 * q18 D: the preview from Priya with two equally clear choices side by side. “Take the whole course” adds it as
	 * sent with no AI, using the probe Priya pre-baked into it (badged), so it works without omp or Claude; “Edit it for
	 * me” has omp probe you and tailor units, pace and first review. Drawn with omp connected.
	 */
	const CHOICES: { icon: typeof Sparkles; title: string; badge?: string; says: string; needs: string; button: string }[] = [
		{
			icon: PackageCheck,
			title: 'Take the whole course',
			badge: 'Includes ready-made probe (no AI)',
			says: 'Adds it exactly as Priya sent it, every unit, card and quiz, and sorts you with the probe she pre-baked into it.',
			needs: 'No AI needed — works without omp or Claude',
			button: 'Take it as it is'
		},
		{
			icon: Sparkles,
			title: 'Edit it for me',
			says: 'omp asks a few quick questions, then tailors the units, your pace and your first review to you.',
			needs: 'Needs omp · connected',
			button: 'Edit it for me'
		}
	];
</script>

<PkFrame>
	<div class="page">
		<header class="bar"><span class="pk-word">cram<span class="bang">!</span></span></header>
		<div class="stage">
			<PkPreviewCard>
				{#snippet below()}
					<div class="choices">
						{#each CHOICES as c, i (c.title)}
							<section class="choice">
								<span class="lead">
									<span class="icon"><c.icon /></span>
									{#if c.badge}<span class="pk-chip on badge">{c.badge}</span>{/if}
								</span>
								<h3 class="pk-h2">{c.title}</h3>
								<p class="pk-soft says">{c.says}</p>
								<p class="needs pk-faint"><i class="pk-dot" class:live={i === 1}></i>{c.needs}</p>
								<PkButton variant="primary" size="lg" wide>{c.button}</PkButton>
							</section>
						{/each}
					</div>
				{/snippet}
				{#snippet actions()}
					<PkButton variant="quiet">Not now</PkButton>
				{/snippet}
			</PkPreviewCard>
		</div>
	</div>
</PkFrame>

<style>
	.page {
		block-size: 100%;
		display: grid;
		grid-template-rows: 64px minmax(0, 1fr);
		padding: 0 48px;
	}
	.bar {
		display: flex;
		align-items: center;
	}
	.stage {
		inline-size: 820px;
		margin-inline: auto;
		padding-block-start: 12px;
	}
	.choices {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 14px;
		padding-block-start: 22px;
		border-block-start: 1px solid var(--dx-line);
	}
	.choice {
		display: grid;
		grid-template-rows: auto auto 1fr auto auto;
		justify-items: start;
		gap: 10px;
		padding: 22px 22px 20px;
		border: 1px solid var(--dx-line-2);
		border-radius: 16px;
		background: var(--dx-sunk);
	}
	.lead {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		inline-size: 100%;
	}
	.badge {
		font-size: 11.5px;
	}
	.icon {
		display: inline-grid;
		place-items: center;
		inline-size: 40px;
		block-size: 40px;
		border-radius: 999px;
		background: color-mix(in oklch, var(--dx-accent) 16%, transparent);
		color: var(--dx-accent);
	}
	.icon :global(svg) {
		inline-size: 20px;
		block-size: 20px;
	}
	.says {
		margin: 0;
		font-size: 14.5px;
	}
	.needs {
		display: flex;
		align-items: center;
		gap: 8px;
		margin: 0;
		font-size: 13px;
	}
	.pk-dot.live {
		background: var(--dx-a3);
	}
</style>
