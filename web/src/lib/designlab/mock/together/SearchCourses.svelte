<script lang="ts">
	import Search from '@lucide/svelte/icons/search';
	import X from '@lucide/svelte/icons/x';
	import PkFrame from '../picked/PkFrame.svelte';
	import PkButton from '../picked/PkButton.svelte';
	import PkTop from '../people/accounts/PkTop.svelte';
	import Face from '../people/accounts/Face.svelte';
	import { LIBRARY } from './data.ts';

	/**
	 * q39 B: search first. One field ("calc iii"), then the public courses it finds as rows: title, class and maker,
	 * how much each overlaps one of your courses, and Preview.
	 */
	const QUERY = 'calc iii';
	const found = LIBRARY.filter((c) => c.code === 'MATH 251').sort((a, b) => (b.like?.overlap ?? 0) - (a.like?.overlap ?? 0));
</script>

<PkFrame>
	<div class="page">
		<PkTop />

		<section class="col">
			<h1 class="pk-title">Find a course</h1>
			<span class="pk-input filled focus field"><Search aria-hidden="true" />{QUERY}<span class="caret"></span><span class="grow"></span><X /></span>

			<div class="results">
				<span class="pk-label">{found.length} courses from your school</span>
				<ul class="rows pk-pane">
					{#each found as c (c.id)}
						<li class="row">
							<Face p={c.maker} size={40} />
							<div class="what">
								<span class="title">{c.title}</span>
								<span class="pk-faint">{c.code} · {c.maker.name} · {c.units} units · taken by {c.takers}</span>
							</div>
							{#if c.like}
								<div class="like">
									<span class="meter"><i style:inline-size={`${c.like.overlap * 100}%`}></i></span>
									<span class="pk-soft">{Math.round(c.like.overlap * 100)}% like your {c.like.to}</span>
								</div>
							{/if}
							<PkButton>Preview</PkButton>
						</li>
					{/each}
				</ul>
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
	.col {
		inline-size: 860px;
		justify-self: center;
		display: grid;
		gap: 22px;
		padding-block-start: 48px;
	}
	.col > .pk-title {
		text-align: center;
	}
	.field {
		min-block-size: 52px;
		padding-inline: 18px;
		border-radius: 999px;
		font-size: 17px;
	}
	.field :global(svg) {
		inline-size: 19px;
		block-size: 19px;
		color: var(--dx-ink-3);
	}
	.caret {
		inline-size: 1.5px;
		block-size: 22px;
		margin-inline-start: -6px;
		background: var(--dx-accent-ink);
	}
	.grow {
		flex: 1;
	}
	.results {
		display: grid;
		gap: 10px;
		padding-block-start: 10px;
	}
	.results > .pk-label {
		font-size: 13.5px;
		padding-inline-start: 4px;
	}
	.rows {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.row {
		display: grid;
		grid-template-columns: 40px minmax(0, 1fr) 210px auto;
		align-items: center;
		gap: 18px;
		padding: 14px 16px 14px 20px;
	}
	.row + .row {
		border-block-start: 1px solid var(--dx-line);
	}
	.what {
		display: grid;
		gap: 2px;
		font-size: 13.5px;
	}
	.title {
		font: 600 15.5px / 1.3 var(--pk-ui);
	}
	.like {
		display: grid;
		gap: 6px;
		font-size: 13px;
	}
	.meter {
		block-size: 5px;
		border-radius: 999px;
		background: var(--dx-line);
		overflow: hidden;
	}
	.meter i {
		display: block;
		block-size: 100%;
		border-radius: 999px;
		background: var(--dx-accent);
	}
</style>
