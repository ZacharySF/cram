<script lang="ts">
	import Plus from '@lucide/svelte/icons/plus';
	import RefreshCw from '@lucide/svelte/icons/refresh-cw';
	import PkButton from '../picked/PkButton.svelte';
	import PkCourseShell from '../people/sharing/PkCourseShell.svelte';
	import SourceThumb from './SourceThumb.svelte';
	import { SOURCES, feeds } from './data.ts';

	/** q30 A: sources as a grid of cards: a thumbnail (page, photo, site), the kind and how many units it feeds. */
</script>

<PkCourseShell active="sources">
	<section class="screen pk-pane">
		<header class="head">
			<div class="words">
				<h1 class="pk-title">Sources</h1>
				<p class="pk-soft">What omp built this course from. Every unit points back to where it’s taught.</p>
			</div>
			<PkButton variant="quiet" icon={RefreshCw}>Rebuild the map</PkButton>
			<PkButton variant="primary" icon={Plus}>Add a source</PkButton>
		</header>

		<div class="grid">
			{#each SOURCES as s (s.id)}
				<article class="card pk-pane">
					<div class="look"><SourceThumb {s} /></div>
					<div class="body">
						<span class="name pk-h3">{s.name}</span>
						<span class="meta">
							<span class="pk-chip">{s.kindLabel}</span>
							<span class="feeds"><i class="pk-dot" style:--tone="var(--dx-accent)"></i>Feeds {feeds(s)}</span>
						</span>
					</div>
				</article>
			{/each}
			<article class="card add">
				<span class="plus"><Plus /></span>
				<span class="pk-h3">Add a file, a photo or a link</span>
				<span class="pk-faint">omp reads it and adds what’s new to the map.</span>
			</article>
		</div>
	</section>
</PkCourseShell>

<style>
	.screen {
		position: absolute;
		inset: 0;
		overflow: hidden;
		display: grid;
		grid-template-rows: auto 1fr;
		gap: 28px;
		padding: 34px 40px;
	}
	.head {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	.words {
		flex: 1;
		display: grid;
		gap: 6px;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		grid-auto-rows: 300px;
		gap: 18px;
		align-content: start;
	}
	.card {
		display: grid;
		grid-template-rows: 1fr auto;
		overflow: hidden;
		background: var(--dx-pane-solid, var(--dx-pane));
	}
	.look {
		position: relative;
		border-block-end: 1px solid var(--dx-line);
	}
	.body {
		display: grid;
		gap: 10px;
		padding: 14px 16px 16px;
	}
	.name {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.meta {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.feeds {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		color: var(--dx-ink-2);
		font-size: 13.5px;
	}
	.add {
		display: grid;
		grid-template-rows: none;
		place-content: center;
		justify-items: center;
		gap: 8px;
		text-align: center;
		border: 1px dashed var(--dx-line-3);
		background: color-mix(in oklch, var(--dx-sunk) 70%, transparent);
		font-size: 13.5px;
	}
	.plus {
		display: grid;
		place-items: center;
		inline-size: 44px;
		block-size: 44px;
		margin-block-end: 4px;
		border: 1px solid var(--dx-line-2);
		border-radius: 999px;
		color: var(--dx-ink-2);
	}
	.plus :global(svg) {
		inline-size: 20px;
		block-size: 20px;
	}
</style>
