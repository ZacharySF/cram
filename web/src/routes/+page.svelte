<script lang="ts">
	import Plus from '@lucide/svelte/icons/plus';
	import Command from '@lucide/svelte/icons/command';
	import Import from '@lucide/svelte/icons/import';
	import { dissolve } from '#lib/dx/dither.ts';
	import { dragsFiles, isCram } from '#lib/share.ts';
	import Button from '#lib/dx/Button.svelte';
	import DotField from '#lib/dx/DotField.svelte';
	import Loader from '#lib/dx/Loader.svelte';
	import AgentBanner from '#lib/components/AgentBanner.svelte';
	import CoursePane from '#lib/components/CoursePane.svelte';
	import NewCourse from '#lib/components/NewCourse.svelte';
	import { live } from '#lib/api/events.svelte.ts';
	import { ui } from '#lib/ui.svelte.ts';

	const courses = $derived(
		[...(live.courses.value ?? [])].sort((a, b) => (a.examAt ?? Infinity) - (b.examAt ?? Infinity) || a.title.localeCompare(b.title))
	);

	// a .cram dropped anywhere on Home opens the import preview; drops a zone already took (sources) are left alone
	let dragging = $state(false);
	let depth = 0;
	const sheetOpen = () => ui.importing !== null || ui.newCourse;
	function enter(e: DragEvent) {
		if (!dragsFiles(e) || sheetOpen()) return;
		depth++;
		dragging = courses.length > 0;
	}
	function over(e: DragEvent) {
		if (!dragsFiles(e)) return;
		// without this the browser opens the file in place of CRAM
		e.preventDefault();
	}
	function leave(e: DragEvent) {
		if (!dragsFiles(e)) return;
		depth = Math.max(0, depth - 1);
		if (!depth) dragging = false;
	}
	function drop(e: DragEvent) {
		if (!dragsFiles(e)) return;
		depth = 0;
		dragging = false;
		if (e.defaultPrevented || sheetOpen()) {
			e.preventDefault();
			return;
		}
		e.preventDefault();
		const files = [...(e.dataTransfer?.files ?? [])];
		const cram = files.find(isCram);
		if (cram) ui.openImport(cram);
		else if (files.length) ui.say(`${files[0].name} isn’t a .cram file. Drop a .cram to add a course someone shared.`);
	}
</script>

<svelte:head><title>CRAM</title></svelte:head>

<svelte:window ondragenter={enter} ondragover={over} ondragleave={leave} ondrop={drop} />

<main class="home">
	<header class="top">
		<h1 class="mark dx-pixel">CRAM</h1>
		<span class="grow"></span>
		<button type="button" class="dx-icon" title="Go to or do (Ctrl K)" aria-label="Open the command palette" onclick={() => (ui.palette = true)}><Command /></button>
		<Button variant={courses.length ? 'quiet' : 'secondary'} onclick={() => ui.openImport()} title="Add a course someone shared: a .cram file or a link">
			{#snippet icon()}<Import />{/snippet}
			Import
		</Button>
		{#if courses.length}
			<Button variant="secondary" onclick={() => (ui.newCourse = true)}>
				{#snippet icon()}<Plus />{/snippet}
				New course
			</Button>
		{/if}
	</header>

	<AgentBanner />

	{#if live.courses.value === undefined && !live.courses.error}
		<div class="wait"><Loader kind="breathe" size={20} label="Loading your courses" /><span class="dx-label">Loading your courses</span></div>
	{:else if live.courses.error && !live.courses.value}
		<div class="dx-error" role="alert">
			<span>Couldn’t load your courses: {live.courses.error}</span>
			<button type="button" class="dx-link" onclick={() => live.courses.load()}>Try again</button>
		</div>
	{:else if !courses.length}
		<section class="first">
			<div class="intro">
				<div class="band" aria-hidden="true"><DotField energy={0.2} /></div>
				<h2 class="dx-title">What are you studying for?</h2>
				<p class="dx-soft">
					Drop in the syllabus and the textbook, set the exam date, and CRAM builds a map of units, teaches each one, and only asks about something when you’re about to forget it.
				</p>
			</div>
			<div class="dx-pane form"><NewCourse embedded /></div>
		</section>
	{:else}
		<section class="grid" aria-label="Your courses">
			{#each courses as c (c.id)}
				<CoursePane course={c} />
			{/each}
		</section>
	{/if}
</main>

{#if dragging}
	<div class="drop" aria-hidden="true" transition:dissolve={{ duration: 140 }}>
		<p class="dx-pane dx-raised">Drop the <code>.cram</code> file to see what’s inside</p>
	</div>
{/if}

<style>
	.drop {
		position: fixed;
		inset: 0;
		z-index: 55;
		display: grid;
		place-items: center;
		background: color-mix(in oklch, var(--dx-ground) 70%, transparent);
		outline: 1px dashed var(--dx-accent);
		outline-offset: -12px;
		pointer-events: none;
	}
	.drop p {
		padding: 14px 18px;
		font-size: 14px;
	}
	.drop code {
		font-family: var(--dx-mono);
		font-size: 13px;
	}
	.home {
		max-inline-size: 1200px;
		margin-inline: auto;
		padding: 18px 24px 64px;
		display: grid;
		gap: 22px;
	}
	.top {
		display: flex;
		align-items: center;
		gap: 10px;
		min-block-size: 44px;
	}
	.mark {
		font-size: 30px;
		line-height: 1;
		letter-spacing: 0.02em;
	}
	.grow {
		flex: 1;
	}
	.wait {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 40px 0;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
		gap: var(--dx-gap);
	}
	.first {
		display: grid;
		grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr);
		gap: 32px;
		align-items: start;
		padding-block-start: 4vh;
	}
	.intro {
		position: relative;
		display: grid;
		gap: 14px;
		padding-block-start: 40px;
	}
	.intro .dx-title {
		font-size: 34px;
	}
	.intro p {
		max-inline-size: 44ch;
		font-size: 15px;
	}
	.band {
		position: absolute;
		inset: -30px -20px auto;
		block-size: 70px;
		pointer-events: none;
	}
	.form {
		padding: 22px;
	}
	@media (max-width: 860px) {
		.first {
			grid-template-columns: 1fr;
			gap: 18px;
			padding-block-start: 0;
		}
		.intro .dx-title {
			font-size: 26px;
		}
	}
	@media (max-width: 600px) {
		.home {
			padding: 10px 12px 48px;
		}
		.grid {
			grid-template-columns: 1fr;
		}
		.form {
			padding: 16px;
		}
	}
</style>
