<script lang="ts">
	import Play from '@lucide/svelte/icons/play';
	import { goto } from '$app/navigation';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import { live } from '#lib/api/events.svelte.ts';
	import type { Course } from '#lib/api/bindings.ts';
	import { resumeStep, withResumeSources } from '#lib/actions.ts';
	import { lastSeen } from '#lib/last.svelte.ts';

	/**
	 * Home's one Continue: the last thing you were on, in whichever course, while it is unfinished. It looks like the
	 * course's Begin and does what its Continue does, after opening the course. Nothing shows once it's finished; the
	 * course panes open each course, where Begin says what's next.
	 */
	let { courses }: { courses: Course[] } = $props();

	// each course's store with what its Continue reads, made here and not in `latest`: state a derived creates is not
	// tracked by that derived, so `latest` would never see the course or its quiz load
	const stores = $derived(new Map(courses.map((c) => [c.id, withResumeSources(live.course(c.id))])));
	const latest = $derived.by(() => {
		const seen = courses
			.map((c) => ({ c, at: lastSeen.of(c.id)?.at ?? 0 }))
			.filter((x) => x.at > 0)
			.sort((a, b) => b.at - a.at);
		for (const { c } of seen) {
			const store = stores.get(c.id);
			const step = store ? resumeStep(store) : null;
			if (step) return { course: c, step };
		}
		return null;
	});

	let hot = $state(false);

	async function go() {
		if (!latest) return;
		const { course, step } = latest;
		await goto(`/c/${course.id}`);
		step.run();
	}
</script>

{#if latest}
	<button
		type="button"
		class="continue"
		title={`Continue where you left off in ${latest.course.title}: ${latest.step.label} · ${latest.step.detail}`}
		onclick={go}
		onpointerenter={() => (hot = true)}
		onpointerleave={() => (hot = false)}
		onfocus={() => (hot = true)}
		onblur={() => (hot = false)}
	>
		<DitherFill ramp="up" from={-0.85} to={0.34} lift={hot ? 0.5 : 0} cell={3} colors={[ink.accent]} />
		<span class="play" aria-hidden="true"><Play /></span>
		<span class="text">
			<span class="line"><b>Continue</b> · {latest.step.label}</span>
			<span class="detail">{latest.course.title} · {latest.step.detail}</span>
		</span>
	</button>
{/if}

<style>
	/* the course's Begin, on Home: square, a thin accent outline that thickens while the dither rises */
	.continue {
		position: relative;
		isolation: isolate;
		overflow: hidden;
		justify-self: start;
		display: flex;
		align-items: center;
		gap: 12px;
		inline-size: min(100%, 460px);
		min-block-size: 54px;
		padding: 8px 16px 8px 10px;
		background: color-mix(in oklch, var(--dx-sunk) 88%, transparent);
		border: 0;
		border-radius: var(--dx-r);
		outline: 1px solid color-mix(in oklch, var(--dx-accent) 70%, transparent);
		outline-offset: -1px;
		color: var(--dx-ink);
		font: inherit;
		text-align: start;
		cursor: pointer;
		transition:
			outline-width 160ms var(--dx-ease),
			outline-color 160ms var(--dx-ease);
	}
	.continue:hover,
	.continue:focus-visible {
		outline: 2px solid var(--dx-accent);
		outline-offset: -2px;
	}
	.continue > :not(:global(canvas)) {
		position: relative;
	}
	.play {
		display: grid;
		place-items: center;
		flex: none;
		inline-size: 30px;
		block-size: 30px;
		border: 1px solid color-mix(in oklch, var(--dx-accent) 60%, transparent);
		border-radius: var(--dx-r-sm);
		background: var(--dx-ground);
		color: var(--dx-accent-ink);
	}
	.play :global(svg) {
		inline-size: 13px;
		block-size: 13px;
		fill: currentColor;
	}
	.text {
		display: grid;
		min-inline-size: 0;
		line-height: 1.3;
	}
	.line {
		font-size: 14px;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.line b {
		font-weight: 700;
	}
	.detail {
		font-family: var(--dx-mono);
		font-size: 11px;
		color: var(--dx-ink-2);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
</style>
