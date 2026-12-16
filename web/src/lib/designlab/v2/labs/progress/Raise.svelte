<script lang="ts">
	import { RAISE, READY } from './data.ts';

	/** Readiness as a ranked to-do: what would raise the projected score most, best first. */
	let { top = RAISE.length }: { top?: number } = $props();
	const max = Math.max(...RAISE.map((r) => r.pts));
	const gain = $derived(RAISE.slice(0, top).reduce((s, r) => s + r.pts, 0));
</script>

<div class="raise">
	<p class="head"><span class="lbl">What would raise your grade</span><span class="mono soft">{READY.now.mid}% → {READY.now.mid + gain}%</span></p>
	<ol>
		{#each RAISE.slice(0, top) as r, i (r.what)}
			<li>
				<span class="px rank">{i + 1}</span>
				<span class="what"><b>{r.what}</b><span class="soft">{r.detail}</span></span>
				<span class="meter"><span class="dz" style:inline-size={`${(r.pts / max) * 100}%`}></span></span>
				<span class="mono pts">+{r.pts}</span>
				{#if i === 0}<span class="btn">Start</span>{:else}<span class="btn ghost">Start</span>{/if}
			</li>
		{/each}
	</ol>
</div>

<style>
	.raise {
		display: grid;
		grid-template-rows: auto 1fr;
		gap: 12px;
		block-size: 100%;
	}
	.head {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
	}
	ol {
		display: grid;
		grid-auto-rows: 1fr;
		padding: 0;
		list-style: none;
	}
	li {
		display: grid;
		grid-template-columns: 30px 1fr 22% 44px auto;
		align-items: center;
		gap: 14px;
		border-block-start: 1px solid var(--dx-line);
	}
	.rank {
		font-size: 24px;
		color: var(--dx-ink-3);
	}
	.what {
		display: grid;
		min-inline-size: 0;
	}
	.what b {
		font-weight: 600;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.meter .dz {
		block-size: 10px;
	}
	.pts {
		text-align: end;
		color: var(--dx-accent);
	}
	.btn {
		padding: 4px 10px;
		font-size: 11px;
	}
</style>
