<script lang="ts">
	import { bayer } from './dither.ts';

	/** Q4 diagram: a week before and after one adaptive rule, each day a box of step letters; `k` marks done, missed, moved, or a flag. */
	type Cell = { d: string; s: string; k?: 'done' | 'miss' | 'moved' | 'flag' };
	let { rows }: { rows: { label: string; cells: Cell[] }[] } = $props();
</script>

<div class="shift" style:--b={bayer(4)}>
	{#each rows as r (r.label)}
		<span class="lbl">{r.label}</span>
		<div class="days">
			{#each r.cells as c, i (i)}
				<span class="day {c.k ?? ''}"><span class="d">{c.d}</span><b>{c.s}</b></span>
			{/each}
		</div>
	{/each}
</div>

<style>
	.shift {
		display: grid;
		grid-template-columns: auto 1fr;
		align-items: center;
		gap: 8px 14px;
		font-family: var(--dx-mono);
	}
	.lbl {
		font-size: 11px;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--dx-ink-3);
	}
	.days {
		display: flex;
		gap: 6px;
	}
	.day {
		position: relative;
		display: grid;
		justify-items: center;
		min-inline-size: 52px;
		padding: 4px 6px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r-sm);
		isolation: isolate;
	}
	.d {
		font-size: 10px;
		color: var(--dx-ink-3);
	}
	b {
		font-size: 13px;
		font-weight: 500;
		color: var(--dx-ink);
		white-space: nowrap;
	}
	.done b {
		color: var(--dx-ink-3);
	}
	.miss {
		border-style: dashed;
	}
	.miss b {
		color: var(--dx-ink-3);
	}
	.moved {
		border-color: var(--dx-chat);
	}
	.moved::before {
		content: '';
		position: absolute;
		inset: 0;
		z-index: -1;
		background: var(--dx-chat);
		mask: var(--b) 0 0 / 6px 6px repeat;
	}
	.flag {
		border-color: var(--dx-accent);
	}
	.flag b {
		color: var(--dx-accent);
	}
</style>
