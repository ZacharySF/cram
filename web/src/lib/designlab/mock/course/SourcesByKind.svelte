<script lang="ts">
	import Plus from '@lucide/svelte/icons/plus';
	import X from '@lucide/svelte/icons/x';
	import PkButton from '../picked/PkButton.svelte';
	import PkCourseShell from '../people/sharing/PkCourseShell.svelte';
	import SourceThumb from './SourceThumb.svelte';
	import { SOURCES } from './data.ts';

	/** q30 B: sources grouped by kind (Documents, Photos, Links) as rows with “used in 4 units” and a quick remove. */
	const GROUPS = (['Documents', 'Photos', 'Links'] as const).map((g) => ({ name: g, list: SOURCES.filter((s) => s.group === g) }));
	const used = (n: string[]) => (n[0] === 'Every unit' ? 'Used in every unit' : `Used in ${n.length} unit${n.length === 1 ? '' : 's'}`);
</script>

<PkCourseShell active="sources">
	<section class="screen pk-pane">
		<div class="col">
			<header class="head">
				<div class="words">
					<h1 class="pk-title">Sources</h1>
					<p class="pk-soft">What omp built this course from.</p>
				</div>
				<PkButton variant="primary" icon={Plus}>Add a source</PkButton>
			</header>

			{#each GROUPS as g (g.name)}
				<section class="group">
					<h2 class="pk-label">{g.name} <span class="pk-faint">{g.list.length}</span></h2>
					<ul class="rows pk-pane">
						{#each g.list as s (s.id)}
							<li>
								<span class="icon"><SourceThumb {s} small /></span>
								<span class="main">
									<span class="name">{s.name}</span>
									<span class="pk-faint small">{s.kindLabel} · {s.size} · added {s.added}</span>
								</span>
								<span class="pk-chip"><i class="pk-dot" style:--tone="var(--dx-accent)"></i>{used(s.units)}</span>
								<span class="remove" title="Remove"><X /></span>
							</li>
						{/each}
					</ul>
				</section>
			{/each}
		</div>
	</section>
</PkCourseShell>

<style>
	.screen {
		position: absolute;
		inset: 0;
		overflow: hidden;
		padding: 34px 40px;
	}
	.col {
		display: grid;
		gap: 26px;
		max-inline-size: 860px;
		margin-inline: auto;
	}
	.head {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.words {
		flex: 1;
		display: grid;
		gap: 6px;
	}
	.group {
		display: grid;
		gap: 10px;
	}
	.group h2 {
		margin: 0;
		display: flex;
		gap: 8px;
	}
	.rows {
		list-style: none;
		margin: 0;
		padding: 0;
		background: var(--dx-pane-solid, var(--dx-pane));
	}
	.rows li {
		display: flex;
		align-items: center;
		gap: 16px;
		min-block-size: 72px;
		padding: 12px 12px 12px 14px;
	}
	.rows li + li {
		border-block-start: 1px solid var(--dx-line);
	}
	.icon {
		position: relative;
		flex: none;
		inline-size: 60px;
		block-size: 46px;
		overflow: hidden;
		border: 1px solid var(--dx-line);
	}
	.main {
		flex: 1;
		min-inline-size: 0;
		display: grid;
		gap: 3px;
	}
	.name {
		font: 500 15px / 1.3 var(--pk-ui);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.small {
		font-size: 13px;
	}
	.rows .pk-chip {
		color: var(--dx-ink-2);
	}
	.remove {
		display: inline-grid;
		place-items: center;
		inline-size: 32px;
		block-size: 32px;
		border-radius: 999px;
		color: var(--dx-ink-3);
	}
	.remove :global(svg) {
		inline-size: 16px;
		block-size: 16px;
	}
</style>
