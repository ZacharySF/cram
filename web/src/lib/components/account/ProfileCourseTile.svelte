<script lang="ts">
	import type { Snippet } from 'svelte';
	import Plus from '@lucide/svelte/icons/plus';
	import Button from '#lib/dx/Button.svelte';
	import Meter from '#lib/dx/Meter.svelte';
	import type { ProfileCourse } from '#lib/api/bindings.ts';
	import VisibilityMark from './VisibilityMark.svelte';

	/**
	 * A course as a profile lists it, in the same pane as Home's courses: the code in pixel type, the title, the units
	 * and who sees it. On someone else's profile (`onadd`) it ends in "Add to my courses", and a course like one of
	 * yours leads with how much of it is the same, as a dithered bar. A course of yours on this computer (`href`, no unit
	 * count) opens it, and `children` (who can see it, Remove from profile) ends it.
	 */
	let {
		course,
		href,
		onadd,
		children
	}: {
		course: Pick<ProfileCourse, 'code' | 'title' | 'visibility' | 'similarTo' | 'overlap'> & { units?: number };
		href?: string;
		onadd?: () => void;
		children?: Snippet;
	} = $props();

	const overlap = $derived(course.similarTo && course.overlap != null ? course.overlap : null);
	const pct = $derived(overlap == null ? 0 : Math.round(overlap * 100));
</script>

<article class="tile dx-pane" class:like={overlap != null}>
	{#if overlap != null}
		<div class="same">
			<span class="dx-label">Like your {course.similarTo} · <span class="num">{pct}%</span> the same units</span>
			<Meter value={overlap} height={6} label={`${pct}% the same units as your ${course.similarTo}`} />
		</div>
	{/if}
	<header>
		<h3 class="code dx-pixel">{#if href}<a {href}>{course.code || course.title}</a>{:else}{course.code || course.title}{/if}</h3>
		<VisibilityMark visibility={course.visibility} />
	</header>
	{#if course.code}<p class="title dx-soft">{course.title}</p>{/if}
	{#if course.units != null}<p class="units dx-label num">{course.units} {course.units === 1 ? 'unit' : 'units'}</p>{/if}
	{#if onadd}
		<div class="act">
			<Button variant={overlap != null ? 'primary' : 'secondary'} onclick={onadd}>
				{#snippet icon()}<Plus aria-hidden="true" />{/snippet}
				Add to my courses
			</Button>
		</div>
	{:else if children}
		<div class="act">{@render children()}</div>
	{/if}
</article>

<style>
	.tile {
		display: grid;
		align-content: start;
		gap: 6px;
		padding: 18px 20px 20px;
		background-color: color-mix(in oklch, var(--dx-pane-solid) 72%, transparent);
	}
	.like {
		border-color: color-mix(in oklch, var(--dx-accent) 40%, var(--dx-line));
	}
	.same {
		display: grid;
		gap: 6px;
		margin-block-end: 10px;
	}
	.same .dx-label {
		color: var(--dx-accent-ink);
	}
	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
	}
	.code {
		margin: 0;
		font-size: 24px;
		line-height: 1.1;
		overflow-wrap: anywhere;
	}
	.code a {
		color: inherit;
		text-decoration: none;
	}
	.code a:hover {
		text-decoration: underline dotted;
		text-underline-offset: 0.2em;
	}
	p {
		margin: 0;
	}
	.title {
		font-size: 14.5px;
	}
	.act {
		display: grid;
		justify-items: start;
		gap: 10px;
		margin-block-start: 12px;
	}
</style>
