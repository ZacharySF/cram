<script lang="ts">
	import Plug from '@lucide/svelte/icons/plug';
	import TodayShell from '../TodayShell.svelte';
	import TodayMap from '../TodayMap.svelte';

	/**
	 * q36 Today: the course shell with `AgentBanner` (closed, "How to fix it" not yet opened) above the Map, as
	 * routes/c/[id]/(shell)/+layout.svelte stacks it in `.main`. Redrawn: the real banner reads the live store.
	 */
</script>

<TodayShell>
	<div class="col">
		<div class="banner" role="note">
			<Plug size={14} aria-hidden="true" />
			<p>
				<strong>The agents are off.</strong> Reviews, quizzes you already have, the plan and the map all still work; you can add units and cards by hand.
				<span class="dx-link">How to fix it</span>
			</p>
		</div>
		<div class="screen"><TodayMap /></div>
	</div>
</TodayShell>

<style>
	.col {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		gap: var(--dx-gap);
	}
	.screen {
		position: relative;
		flex: 1;
		min-block-size: 0;
	}
	/* components/AgentBanner.svelte */
	.banner {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		gap: 4px 10px;
		align-items: baseline;
		padding: 10px 14px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-pane-solid);
		font-size: 13px;
		color: var(--dx-ink-2);
	}
	.banner :global(svg) {
		color: var(--dx-a3);
		align-self: center;
	}
	.banner p {
		margin: 0;
	}
	strong {
		color: var(--dx-ink);
		font-weight: 600;
	}
</style>
