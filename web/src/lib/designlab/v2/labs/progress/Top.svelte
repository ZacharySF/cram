<script lang="ts">
	import { COURSE, DAYS_LEFT, EXAM, dow, md } from './data.ts';

	/** The course line above every mock: which course, which exam, how many days. `title` adds the page name. */
	let { title }: { title?: string } = $props();
</script>

<header class="top">
	<span class="c">
		<span class="mono code">{COURSE.code}</span>
		{#if title}<span class="px t">{title}</span>{:else}<span class="soft">{COURSE.title}</span>{/if}
	</span>
	<span class="mono soft">{COURSE.exam} · {dow(EXAM)} {md(EXAM)} · <b>{DAYS_LEFT}</b> days</span>
</header>

<style>
	.top {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 16px;
	}
	.c {
		display: flex;
		align-items: baseline;
		gap: 14px;
	}
	.code {
		font-size: 12px;
		color: var(--dx-ink-3);
	}
	.t {
		font-size: 30px;
	}
	.soft b {
		color: var(--dx-ink);
		font-weight: 500;
	}
</style>
