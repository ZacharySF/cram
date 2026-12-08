<script lang="ts">
	import Plus from '@lucide/svelte/icons/plus';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import PkFrame from '../picked/PkFrame.svelte';
	import PkButton from '../picked/PkButton.svelte';
	import { COURSES } from '../data.ts';

	/** q44 C: Home where each course carries its own accent and dither (coral, teal, amber). */
	const TINT: Record<string, { accent: string; ink: string; sweep: string[] }> = {
		m251: { accent: 'oklch(0.72 0.15 32)', ink: 'oklch(0.85 0.09 45)', sweep: ['oklch(0.72 0.15 32)', 'oklch(0.83 0.11 68)'] },
		e214: { accent: 'oklch(0.78 0.1 185)', ink: 'oklch(0.87 0.08 185)', sweep: ['oklch(0.64 0.11 215)', 'oklch(0.8 0.1 178)'] },
		c107: { accent: 'oklch(0.8 0.14 85)', ink: 'oklch(0.88 0.1 88)', sweep: ['oklch(0.72 0.16 60)', 'oklch(0.9 0.11 98)'] }
	};
</script>

<PkFrame>
	<div class="page">
		<header class="head">
			<span class="pk-word">cram<span class="bang">!</span></span>
			<span class="grow"></span>
			<PkButton variant="secondary" icon={Plus}>New course</PkButton>
		</header>
		<h1 class="pk-title">Your courses</h1>
		<div class="grid">
			{#each COURSES as c (c.id)}
				{@const t = TINT[c.id]}
				<article class="card pk-pane" style="--dx-accent: {t.accent}; --dx-accent-ink: {t.ink}">
					<div class="band"><DitherFill ramp="up" colors={t.sweep} cell={3} /></div>
					<div class="body">
						<span class="code">{c.code}</span>
						<h2 class="pk-h2">{c.title}</h2>
						<span class="pk-faint">{c.daysLeft === null ? c.exam : `${c.exam} · ${c.daysLeft} days`}</span>
						<div class="meter"><i style="inline-size: {Math.round((c.mastered / c.units) * 100)}%"></i></div>
						<div class="foot">
							<span class="pk-soft">{c.mastered} of {c.units} units · {Math.round(c.recall * 100)}% recall</span>
							<span class="go">Review {c.due}</span>
						</div>
					</div>
				</article>
			{/each}
		</div>
	</div>
</PkFrame>

<style>
	.page {
		max-inline-size: 1200px;
		margin-inline: auto;
		block-size: 100%;
		display: grid;
		align-content: start;
		gap: 28px;
		padding: 24px;
	}
	.head {
		display: flex;
		align-items: center;
	}
	.grow {
		flex: 1;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 16px;
	}
	.card {
		overflow: hidden;
	}
	.band {
		position: relative;
		block-size: 140px;
		border-block-end: 1px solid var(--dx-line);
		background: color-mix(in oklch, var(--dx-accent) 10%, transparent);
	}
	.body {
		display: grid;
		gap: 10px;
		padding: 20px 22px 22px;
	}
	.code {
		color: var(--dx-accent-ink);
		font: 600 13px / 1 var(--pk-ui);
	}
	.meter {
		block-size: 6px;
		margin-block: 10px 4px;
		border-radius: 999px;
		background: var(--dx-line);
		overflow: hidden;
	}
	.meter i {
		display: block;
		block-size: 100%;
		border-radius: 999px;
		background: var(--dx-accent);
	}
	.foot {
		display: flex;
		align-items: center;
		justify-content: space-between;
		font-size: 13.5px;
	}
	.go {
		padding: 7px 14px;
		border-radius: 999px;
		background: var(--dx-accent);
		color: oklch(0.15 0.02 var(--dx-h));
		font-weight: 600;
	}
</style>
