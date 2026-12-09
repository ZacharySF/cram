<script lang="ts">
	import Button from '#lib/dx/Button.svelte';
	import DotField from '#lib/dx/DotField.svelte';
	import { cssVars } from '#lib/dx/theme.svelte.ts';
	import FieldFill from '../../FieldFill.svelte';
	import { MODULES, PREVIEW } from './data.ts';

	/**
	 * `routes/import/+page.svelte` with `share/ImportPreviewCard.svelte` loaded, static, for the course Priya shared:
	 * the pixel CRAM mark, then the card (from, title, subject, note, exam, contents, size, modules, the fresh-progress
	 * line) and Not now / Add to my CRAM, on the field.
	 */
	const p = PREVIEW;
	const contents = `${p.units} units · ${p.cards} cards · ${p.quizzes} quizzes · ${p.sources} sources, page references only`;
</script>

<div class="dx root" style={cssVars()}>
	<FieldFill />
	<main class="import">
		<header class="top"><span class="mark dx-pixel">CRAM</span></header>
		<section class="stage">
			<article class="card dx-pane">
				<div class="band" aria-hidden="true"><DotField energy={0.15} /></div>
				<header class="head">
					<span class="dx-label">From {p.author} · revision {p.revision}</span>
					<h2 class="title dx-pixel">{p.code}</h2>
					<p class="dx-soft subject">{p.title}</p>
				</header>
				<blockquote class="note">{p.note}</blockquote>
				<dl>
					<div>
						<dt class="dx-label">Exam</dt>
						<dd>{p.exam}</dd>
					</div>
					<div>
						<dt class="dx-label">Contents</dt>
						<dd class="num">{contents}</dd>
					</div>
					<div>
						<dt class="dx-label">Size</dt>
						<dd class="num">{p.size}</dd>
					</div>
				</dl>
				<div class="dx-field">
					<span class="dx-label">Modules</span>
					<ul class="modules">
						{#each MODULES as m (m)}<li class="dx-chip">{m}</li>{/each}
					</ul>
				</div>
				<p class="fresh">Your progress starts fresh. Updates from {p.author} can be applied later without losing it.</p>
				<footer>
					<Button variant="quiet">Not now</Button>
					<Button variant="primary">Add to my CRAM</Button>
				</footer>
			</article>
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
		padding-block-start: 54px;
	}

	/* share/ImportPreviewCard.svelte */
	.card {
		display: grid;
		gap: 16px;
		padding: 22px 22px 18px;
		overflow: hidden;
		background: var(--dx-pane-solid);
	}
	.band {
		position: absolute;
		inset: 0 0 auto;
		block-size: 56px;
		opacity: 0.7;
	}
	.head {
		position: relative;
		display: grid;
		gap: 6px;
		padding-block-start: 18px;
	}
	.title {
		font-size: 30px;
		line-height: 1.1;
		color: var(--dx-ink);
	}
	.subject {
		font-size: 14px;
	}
	.note {
		margin: 0;
		padding: 2px 0 2px 12px;
		border-inline-start: 2px solid var(--dx-accent);
		color: var(--dx-ink-2);
		font-size: 14px;
		line-height: 1.5;
	}
	dl {
		margin: 0;
		display: grid;
		grid-template-columns: minmax(0, 1.2fr) minmax(0, 1.4fr) minmax(0, 0.5fr);
		gap: 12px;
	}
	dl div {
		display: grid;
		gap: 2px;
		align-content: start;
	}
	dd {
		margin: 0;
		font-size: 13.5px;
		color: var(--dx-ink);
	}
	.modules {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.fresh {
		font-size: 13.5px;
		color: var(--dx-ink-2);
		padding-block-start: 12px;
		border-block-start: 1px solid var(--dx-line);
	}
	footer {
		display: flex;
		justify-content: flex-end;
		gap: 8px;
	}
</style>
