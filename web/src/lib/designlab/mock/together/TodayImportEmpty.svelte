<script lang="ts">
	import { cssVars } from '#lib/dx/theme.svelte.ts';
	import FieldFill from '../FieldFill.svelte';

	/**
	 * `routes/import/+page.svelte` with no `?share=`: the only place CRAM opens someone else's course today. The pixel
	 * CRAM mark, then the calm "No share link here" state pointing at a pasted link or a `.cram` file, on the field.
	 */
</script>

<div class="dx root" style={cssVars()}>
	<FieldFill />
	<main class="import">
		<header class="top"><span class="mark dx-pixel">CRAM</span></header>
		<section class="stage">
			<div class="calm">
				<h1 class="dx-title">No share link here</h1>
				<p class="dx-soft">This page opens a course someone shared. Paste their link or pick a <code>.cram</code> file instead.</p>
				<p><span class="dx-link">Import a course…</span> · <span class="a">All courses</span></p>
			</div>
		</section>
	</main>
</div>

<style>
	.root {
		position: relative;
		overflow: hidden;
		background: var(--dx-ground);
	}
	.import {
		position: relative;
		z-index: 1;
		max-inline-size: 1200px;
		margin-inline: auto;
		padding: 18px 24px 64px;
		display: grid;
		gap: 22px;
	}
	.top {
		display: flex;
		align-items: center;
		min-block-size: 44px;
	}
	.mark {
		font-size: 30px;
		line-height: 1;
		letter-spacing: 0.02em;
		color: var(--dx-ink);
	}
	.stage {
		inline-size: 640px;
		margin-inline: auto;
		/* 6vh of the 900px stage */
		padding-block-start: 54px;
	}
	.calm {
		display: grid;
		justify-items: center;
		gap: 12px;
		text-align: center;
	}
	.calm p {
		max-inline-size: 48ch;
	}
	.a {
		color: var(--dx-accent-ink);
	}
	code {
		font-family: var(--dx-mono);
		font-size: 12.5px;
	}
</style>
