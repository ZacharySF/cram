<script lang="ts">
	import Button from '#lib/dx/Button.svelte';
	import { api } from '#lib/api/client.ts';
	import { message } from '#lib/api/events.svelte.ts';
	import type { SchedulerInfo } from '#lib/api/bindings.ts';
	import { pct, shortDate } from '#lib/format.ts';

	/** The spaced-repetition scheduler: the learner's, shared by every course, so not saved with the course settings. */
	let scheduler = $state<SchedulerInfo | null>(null);
	let error = $state<string | null>(null);
	let fitting = $state(false);
	// a fit that ran but didn't predict better than the defaults
	let kept = $state(false);
	api.scheduler().then(
		(info) => (scheduler = info),
		(err) => (error = message(err))
	);
	async function fit() {
		fitting = true;
		error = null;
		kept = false;
		try {
			scheduler = await api.fitScheduler();
			kept = !scheduler.fitted;
		} catch (err) {
			error = message(err);
		} finally {
			fitting = false;
		}
	}
</script>

<div class="dx-field">
	<span class="dx-label">When cards come back</span>
	{#if scheduler}
		{@const sc = scheduler}
		<span class="dx-hint">
			{#if sc.fitted && sc.fittedAt !== null}
				{sc.model}, fitted to your reviews {shortDate(sc.fittedAt)}{sc.improvement === null ? '' : ` (${sc.improvement >= 0.005 ? `${pct(sc.improvement)} better` : 'a little better'})`}.
			{:else}
				{sc.model}, default parameters.
			{/if}
			Shared by all your courses.
			{#if sc.reviews < sc.needed}{sc.reviews} of {sc.needed} reviews before it can fit to you.{/if}
		</span>
		{#if sc.reviews >= sc.needed}
			<div class="row">
				<Button variant="secondary" busy={fitting || sc.fitting} disabled={fitting || sc.fitting} onclick={fit}>Fit now</Button>
				{#if error}
					<span class="dx-hint" role="status">Couldn’t fit it: {error}</span>
				{:else if kept}
					<span class="dx-hint" role="status">Your reviews don’t beat the defaults yet, so it keeps them.</span>
				{:else if sc.error}
					<span class="dx-hint" role="status">The last fit didn’t finish: {sc.error}</span>
				{/if}
			</div>
		{/if}
	{:else if error}
		<span class="dx-hint">Couldn’t load it: {error}</span>
	{/if}
</div>

<style>
	.row {
		display: flex;
		align-items: center;
		gap: 12px;
		flex-wrap: wrap;
	}
</style>
