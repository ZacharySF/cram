<script lang="ts">
	import Plug from '@lucide/svelte/icons/plug';
	import Button from '#lib/dx/Button.svelte';
	import { live } from '#lib/api/events.svelte.ts';
	import { ui } from '#lib/ui.svelte.ts';

	/**
	 * While the agents can't run: a calm line that says what still works, and the one thing to do about it. That is
	 * connecting an AI; only a CRAM built by hand can be missing the program the agents run on.
	 */
	const info = $derived(live.agent.value);
</script>

{#if info && !info.available}
	<div class="banner" role="note">
		<Plug size={16} aria-hidden="true" />
		{#if info.installed}
			<p><strong>Connect your AI to turn on the tutor.</strong> Reviews, quizzes you already have, the plan and the map all work without it.</p>
			<Button variant="primary" onclick={() => (ui.connect = true)}>Connect your AI</Button>
		{:else}
			<p>
				<strong>The tutor is off.</strong> Reviews, quizzes you already have, the plan and the map all still work. {info.error}
				<a href="https://omp.sh" target="_blank" rel="noopener">Install it</a>, then start CRAM again.
			</p>
		{/if}
	</div>
{:else if live.agent.error}
	<div class="banner" role="note">
		<Plug size={16} aria-hidden="true" />
		<p>Couldn’t ask CRAM whether the tutor is running. <button type="button" class="dx-link" onclick={() => live.agent.load()}>Try again</button></p>
	</div>
{/if}

<style>
	.banner {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px 14px;
		padding: 10px 14px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-pane-solid);
		font-size: 14px;
		line-height: 1.45;
		color: var(--dx-ink-2);
	}
	.banner > :global(svg) {
		flex: none;
		color: var(--dx-a3);
	}
	p {
		flex: 1 1 320px;
		margin: 0;
	}
	strong {
		color: var(--dx-ink);
		font-weight: 600;
	}
	a {
		color: var(--dx-accent-ink);
	}
</style>
