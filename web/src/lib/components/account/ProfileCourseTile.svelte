<script lang="ts">
	import type { Snippet } from 'svelte';
	import Plus from '@lucide/svelte/icons/plus';
	import Button from '#lib/dx/Button.svelte';
	import type { ProfileCourse } from '#lib/api/bindings.ts';
	import VisibilityMark from './VisibilityMark.svelte';

	/**
	 * A course as a profile lists it: code, title, units and who sees it. On someone else's profile (`onadd`) it ends
	 * in "Add to my courses", and a course like one of yours leads with its badge. Private courses read as yours alone.
	 * A course of yours on this computer (`href`, no unit count) opens it, and `children` (who can see it) ends it.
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

	const similar = $derived(course.similarTo && course.overlap != null ? `Similar to your ${course.similarTo} · ${Math.round(course.overlap * 100)}% the same units` : '');
</script>

<article class="tile dx-pane" class:private={course.visibility === 'private'}>
	{#if similar}<span class="badge">{similar}</span>{/if}
	<header>
		<h3 class="code">{#if href}<a {href}>{course.code || course.title}</a>{:else}{course.code || course.title}{/if}</h3>
		<VisibilityMark visibility={course.visibility} />
	</header>
	{#if course.code}<p class="title dx-soft">{course.title}</p>{/if}
	{#if course.units != null}<p class="units dx-faint">{course.units} {course.units === 1 ? 'unit' : 'units'}</p>{/if}
	{#if onadd}
		<div class="act">
			<Button variant={similar ? 'primary' : 'secondary'} onclick={onadd}>
				{#snippet icon()}<Plus aria-hidden="true" />{/snippet}
				Add to my courses
			</Button>
		</div>
	{:else if children}
		<div class="act">{@render children()}</div>
	{:else if course.visibility === 'private'}
		<p class="note dx-faint">Only you see this one</p>
	{/if}
</article>

<style>
	.tile {
		display: grid;
		align-content: start;
		gap: 6px;
		padding: 20px;
		min-block-size: 150px;
	}
	.private {
		background: var(--dx-sunk);
		border-style: dashed;
		border-color: var(--dx-line-2);
	}
	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
	}
	.code {
		margin: 0;
		font: 600 22px / 1.1 var(--dx-sans);
		letter-spacing: -0.01em;
		overflow-wrap: anywhere;
	}
	.code a {
		color: inherit;
		text-decoration: none;
	}
	.code a:hover {
		text-decoration: underline;
		text-underline-offset: 0.15em;
	}
	p {
		margin: 0;
	}
	.title {
		font-size: 14.5px;
	}
	.units,
	.note {
		font-size: 13px;
	}
	.note {
		margin-block-start: 8px;
	}
	.badge {
		justify-self: start;
		margin-block-end: 6px;
		padding: 4px 10px;
		border: 1px dotted var(--dx-accent);
		border-radius: var(--dx-r-sm);
		background: color-mix(in oklch, var(--dx-accent) 14%, transparent);
		color: var(--dx-ink);
		font: 500 12.5px / 1.3 var(--dx-sans);
	}
	.act {
		margin-block-start: 12px;
	}
</style>
