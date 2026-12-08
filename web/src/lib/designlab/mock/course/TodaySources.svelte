<script lang="ts">
	import Upload from '@lucide/svelte/icons/upload';
	import FileText from '@lucide/svelte/icons/file-text';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import Button from '#lib/dx/Button.svelte';
	import TodayShell from '../TodayShell.svelte';
	import { SOURCES } from './data.ts';

	/** `routes/c/[id]/(shell)/sources/+page.svelte`, static: the list, the drop zone and the rebuild section. */
</script>

<TodayShell active="sources">
	<section class="page dx-pane">
		<header>
			<h1 class="dx-title">Sources</h1>
			<p class="dx-soft">What the agents read. Each unit points back to where it’s taught.</p>
		</header>

		<ul class="list">
			{#each SOURCES as s (s.id)}
				<li>
					<FileText size={16} aria-hidden="true" />
					<span class="main">
						<span class="name">{s.name} <ExternalLink size={11} aria-hidden="true" /></span>
						<span class="dx-label">{s.size} · added {s.added}</span>
					</span>
					<span class="dx-chip">{s.kindLabel}</span>
					<span class="dx-link">Remove</span>
				</li>
			{/each}
		</ul>

		<div class="drop">
			<Upload size={18} aria-hidden="true" />
			<p>Drop more files here</p>
			<span class="dx-link">or choose files</span>
		</div>

		<section class="rebuild">
			<h2 class="dx-label">Rebuild the map from sources</h2>
			<p class="dx-hint">The builder re-reads everything and adds or adjusts units and links. Your progress stays.</p>
			<textarea class="dx-textarea" rows="2" placeholder="Anything it should know (optional)" tabindex="-1"></textarea>
			<div><Button variant="secondary">Rebuild the map</Button></div>
		</section>
	</section>
</TodayShell>

<style>
	.page {
		position: absolute;
		inset: 0;
		overflow: hidden;
		padding: 22px 24px 40px;
		display: grid;
		align-content: start;
		gap: 18px;
	}
	header p {
		margin-block-start: 6px;
	}
	.list {
		list-style: none;
		margin: 0;
		padding: 0;
		border: 1px solid var(--dx-line);
		max-inline-size: 900px;
	}
	.list li {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 10px 14px;
		min-block-size: 52px;
	}
	.list li + li {
		border-block-start: 1px solid var(--dx-line);
	}
	.list :global(svg) {
		flex: none;
		color: var(--dx-ink-3);
	}
	.main {
		flex: 1;
		min-inline-size: 0;
		display: grid;
		gap: 2px;
	}
	.name {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--dx-ink);
	}
	.drop {
		display: grid;
		justify-items: center;
		gap: 6px;
		padding: 22px;
		border: 1px dashed var(--dx-line-3);
		background: var(--dx-sunk);
		color: var(--dx-ink-2);
		max-inline-size: 900px;
	}
	.rebuild {
		display: grid;
		gap: 8px;
		max-inline-size: 900px;
		padding-block-start: 14px;
		border-block-start: 1px solid var(--dx-line);
	}
</style>
