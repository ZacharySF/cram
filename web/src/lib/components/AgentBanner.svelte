<script lang="ts">
	import Plug from '@lucide/svelte/icons/plug';
	import { live } from '#lib/api/events.svelte.ts';

	/** When omp can't run: a calm line that says what still works and how to fix it. */
	const info = $derived(live.agent.value);
	let open = $state(false);
</script>

{#if info && !info.available}
	<div class="banner" role="note">
		<Plug size={14} aria-hidden="true" />
		<p>
			<strong>The agents are off.</strong> Reviews, quizzes you already have, the plan and the map all still work; you can add units and cards by hand.
			<button type="button" class="dx-link" aria-expanded={open} onclick={() => (open = !open)}>{open ? 'Hide the fix' : 'How to fix it'}</button>
		</p>
		{#if open}
			<div class="fix dx-hint">
				{#if info.error}<p>CRAM said: <code>{info.error}</code></p>{/if}
				<p>
					Install omp and make sure <code>omp</code> runs in the terminal CRAM was started from, with a model configured (try <code>omp --mode rpc --no-ui</code>). Then restart
					<code>cram</code>. Nothing you’ve done here is lost.
				</p>
			</div>
		{/if}
	</div>
{:else if live.agent.error}
	<div class="banner" role="note">
		<Plug size={14} aria-hidden="true" />
		<p>Couldn’t ask CRAM whether the agents are running. <button type="button" class="dx-link" onclick={() => live.agent.load()}>Try again</button></p>
	</div>
{/if}

<style>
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
	strong {
		color: var(--dx-ink);
		font-weight: 600;
	}
	.fix {
		grid-column: 2;
		display: grid;
		gap: 6px;
	}
	code {
		font-family: var(--dx-mono);
		font-size: 12px;
		color: var(--dx-ink);
	}
</style>
