<script lang="ts">
	import type { Snippet } from 'svelte';
	import { COURSE } from '../../data.ts';

	/** The probe's own top pane in the picked look: the cram! wordmark, the course, a plain title, `end` on the right. */
	let { title, end }: { title: string; end?: Snippet } = $props();
</script>

<header class="bar pk-pane">
	<span class="pk-word">cram<span class="bang">!</span></span>
	<span class="course"><b>{COURSE.code}</b><span class="pk-faint">{COURSE.title}</span></span>
	<span class="title pk-h3">{title}</span>
	<span class="end">{#if end}{@render end()}{/if}</span>
</header>

<style>
	.bar {
		display: grid;
		grid-template-columns: auto auto 1fr auto;
		align-items: center;
		gap: 22px;
		block-size: 60px;
		padding: 0 14px 0 20px;
	}
	.course {
		display: inline-flex;
		align-items: baseline;
		gap: 10px;
		padding-inline-start: 22px;
		border-inline-start: 1px solid var(--dx-line);
		font-size: 14px;
		white-space: nowrap;
	}
	.course b {
		font-weight: 600;
	}
	.title {
		justify-self: center;
		color: var(--dx-ink-2);
		font-weight: 500;
	}
	.end {
		display: inline-flex;
		align-items: center;
		gap: 10px;
		justify-self: end;
		min-inline-size: 220px;
		justify-content: flex-end;
	}
</style>
