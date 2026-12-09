<script lang="ts">
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import School from '@lucide/svelte/icons/school';
	import BookOpen from '@lucide/svelte/icons/book-open';
	import PkFrame from '../picked/PkFrame.svelte';
	import PkTop from '../people/accounts/PkTop.svelte';
	import { CLASSES, LIBRARY, SCHOOL } from './data.ts';
	import MadeCard from './MadeCard.svelte';

	/**
	 * q39 A: the library, filtered by school and class. Two filter fields, the "MATH 251 at TAMUG" heading, the grid of
	 * public MATH 251 courses (maker, units, how many took it), then the school's other classes as chips.
	 */
	const CLASS = 'MATH 251';
	const shown = LIBRARY.filter((c) => c.code === CLASS).sort((a, b) => b.takers - a.takers);
	const others = CLASSES.filter((c) => c !== CLASS).map((code) => ({ code, n: LIBRARY.filter((c) => c.code === code).length }));
</script>

<PkFrame>
	<div class="page">
		<PkTop />

		<header class="head">
			<h1 class="pk-title">Library</h1>
			<p class="pk-soft">Courses people at your school made and shared with everyone.</p>
		</header>

		<div class="filters">
			<span class="pk-input filled pick"><School aria-hidden="true" />{SCHOOL}<span class="grow"></span><ChevronDown /></span>
			<span class="pk-input filled pick"><BookOpen aria-hidden="true" />{CLASS}<span class="grow"></span><ChevronDown /></span>
		</div>

		<section class="block">
			<div class="line">
				<h2 class="pk-h2">{CLASS} at TAMUG</h2>
				<span class="pk-faint">{shown.length} courses · most taken first</span>
			</div>
			<div class="grid">
				{#each shown as c (c.id)}<MadeCard {c} />{/each}
			</div>
		</section>

		<section class="more">
			<span class="pk-label">Other classes at TAMUG</span>
			<div class="chips">
				{#each others as o (o.code)}<span class="pk-chip">{o.code} · {o.n}</span>{/each}
			</div>
		</section>
	</div>
</PkFrame>

<style>
	.page {
		max-inline-size: 1200px;
		margin-inline: auto;
		padding: 18px 24px 48px;
		display: grid;
		align-content: start;
		gap: 28px;
	}
	.head {
		display: grid;
		gap: 6px;
		padding-block-start: 20px;
	}
	.head p {
		margin: 0;
		font-size: 15.5px;
	}
	.filters {
		display: flex;
		gap: 10px;
	}
	.pick {
		inline-size: 280px;
		min-block-size: 40px;
	}
	.pick :global(svg:last-child) {
		color: var(--dx-ink-3);
	}
	.grow {
		flex: 1;
	}
	.block {
		display: grid;
		gap: 14px;
	}
	.line {
		display: flex;
		align-items: baseline;
		gap: 14px;
	}
	.line .pk-faint {
		font-size: 14px;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: var(--dx-gap);
	}
	.more {
		display: flex;
		align-items: center;
		gap: 14px;
	}
	.more .pk-label {
		font-size: 13.5px;
	}
	.chips {
		display: flex;
		gap: 8px;
	}
	.chips .pk-chip {
		font-size: 13px;
		padding: 4px 12px;
	}
</style>
