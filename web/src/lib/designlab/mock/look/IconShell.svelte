<script lang="ts">
	import PkFrame from '../picked/PkFrame.svelte';
	import PkButton from '../picked/PkButton.svelte';
	import { COURSE } from '../data.ts';
	import Icon, { ICONS, type IconName } from './Icon.svelte';

	/** The course top bar and nav in the picked look, then the 12 common icons, all in one q45 icon style. */
	let { look }: { look: 'line' | 'soft' | 'pixel' } = $props();

	const NAV: { id: IconName; label: string }[] = [
		{ id: 'map', label: 'Map' },
		{ id: 'plan', label: 'Plan' },
		{ id: 'review', label: 'Review' },
		{ id: 'quiz', label: 'Quizzes' },
		{ id: 'insights', label: 'Insights' },
		{ id: 'sources', label: 'Sources' },
		{ id: 'settings', label: 'Settings' }
	];
	const NAMES: Record<IconName, string> = { map: 'Map', plan: 'Plan', review: 'Review', quiz: 'Quiz', insights: 'Insights', sources: 'Sources', settings: 'Settings', search: 'Search', share: 'Share', chat: 'Chat', flag: 'Flag', mic: 'Mic' };
	const TITLE = { line: 'Line icons, square caps, 1.6 stroke', soft: 'Rounded line icons, 1.75 stroke, filled when active', pixel: 'Pixel icons on a 16-pixel grid' };
</script>

<PkFrame>
	<div class="shell">
		<header class="top pk-pane">
			<span class="pk-word">cram<span class="bang">!</span></span>
			<span class="course">{COURSE.code}</span>
			<span class="grow"></span>
			{#each ['search', 'share', 'chat'] as const as n (n)}<span class="btn"><Icon name={n} {look} size={18} /></span>{/each}
			<PkButton variant="primary">Begin review · {COURSE.due} due</PkButton>
		</header>
		<nav class="nav pk-pane">
			{#each NAV as n (n.id)}
				<span class="link" class:on={n.id === 'map'}><Icon name={n.id} {look} active={n.id === 'map'} size={18} />{n.label}</span>
			{/each}
		</nav>
		<main class="screen pk-pane">
			<div class="head">
				<span class="pk-label">Icon style</span>
				<h2 class="pk-h2">{TITLE[look]}</h2>
			</div>
			<div class="row">
				{#each ICONS as n (n)}
					<figure>
						<span class="cell"><Icon name={n} {look} size={44} /></span>
						<figcaption class="pk-faint">{NAMES[n]}</figcaption>
					</figure>
				{/each}
			</div>
			<div class="row small">
				{#each ICONS as n (n)}
					<span class="cell s"><Icon name={n} {look} size={16} /></span>
				{/each}
			</div>
			<div class="row small">
				{#each ICONS as n (n)}
					<span class="cell s on"><Icon name={n} {look} active size={20} /></span>
				{/each}
			</div>
			<p class="pk-faint note">44, 16, and active at 20 px.</p>
		</main>
	</div>
</PkFrame>

<style>
	.shell {
		block-size: 100%;
		display: grid;
		grid-template-columns: 168px minmax(0, 1fr);
		grid-template-rows: 56px minmax(0, 1fr);
		gap: 6px;
		padding: 6px;
	}
	.top {
		grid-column: 1 / -1;
		display: flex;
		align-items: center;
		gap: 18px;
		padding: 0 10px 0 16px;
	}
	.course {
		padding-inline-start: 18px;
		border-inline-start: 1px solid var(--dx-line);
		font: 600 17px / 1 var(--pk-ui);
	}
	.grow {
		flex: 1;
	}
	.btn {
		display: inline-grid;
		place-items: center;
		inline-size: 32px;
		block-size: 32px;
		color: var(--dx-ink-2);
	}
	.nav {
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: 8px;
	}
	.link {
		display: flex;
		align-items: center;
		gap: 10px;
		min-block-size: 36px;
		padding: 0 12px;
		border-radius: 999px;
		color: var(--dx-ink-2);
		font-size: 14px;
	}
	.link.on {
		background: color-mix(in oklch, var(--dx-accent) 16%, transparent);
		color: var(--dx-ink);
		font-weight: 600;
	}
	.link.on :global(.ic) {
		color: var(--dx-accent-ink);
	}
	.screen {
		display: grid;
		align-content: center;
		justify-items: center;
		gap: 40px;
		padding: 48px;
	}
	.head {
		display: grid;
		justify-items: center;
		gap: 6px;
	}
	.row {
		display: grid;
		grid-template-columns: repeat(12, 92px);
		gap: 8px;
	}
	.row.small {
		grid-template-columns: repeat(12, 40px);
		gap: 52px;
	}
	figure {
		margin: 0;
		display: grid;
		justify-items: center;
		gap: 12px;
	}
	figcaption {
		font-size: 13px;
	}
	.cell {
		display: grid;
		place-items: center;
		inline-size: 88px;
		block-size: 88px;
		border: 1px solid var(--dx-line);
		border-radius: 14px;
		background: var(--dx-sunk);
	}
	.cell.s {
		inline-size: 40px;
		block-size: 40px;
		border-radius: 999px;
		color: var(--dx-ink-2);
	}
	.cell.on {
		background: color-mix(in oklch, var(--dx-accent) 16%, transparent);
		border-color: transparent;
		color: var(--dx-accent-ink);
	}
	.note {
		margin: 0;
		font-size: 13px;
	}
</style>
