<script lang="ts">
	import '@fontsource-variable/inter';
	import '@fontsource-variable/fraunces/full.css';
	import '@fontsource-variable/fredoka';
	import '@fontsource-variable/jetbrains-mono';
	import './rk.css';
	import { onMount, tick } from 'svelte';
	import Pills from './Pills.svelte';
	import { LOOKS } from './looks.ts';
	import { lab } from './lab.svelte.ts';
	import { SECTIONS } from './spec.ts';
	import BaseSection from './sections/BaseSection.svelte';
	import ShellSection from './sections/ShellSection.svelte';
	import HomeSection from './sections/HomeSection.svelte';
	import FocusSection from './sections/FocusSection.svelte';

	let look = $state(lab.lookId);
	$effect(() => lab.setLook(look));

	/** `#<section>` opens a section, `#<section>:<qid>` its card; on load and on every hash change. */
	async function route() {
		const target = decodeURIComponent(window.location.hash.slice(1));
		if (!target) return;
		await tick();
		requestAnimationFrame(() => document.getElementById(target)?.scrollIntoView({ block: 'start' }));
	}

	onMount(() => {
		void route();
		window.addEventListener('hashchange', route);
		return () => window.removeEventListener('hashchange', route);
	});
</script>

<svelte:head><title>CRAM · Rika look lab</title></svelte:head>

<div class="lab">
	<header class="head">
		<div class="title">
			<h1>Rika look lab</h1>
			<p class="sub">CRAM today against looks taken from rika!. Pick a letter per question.</p>
			<div class="theme">
				<span class="eyebrow">Rika theme in the mocks</span>
				<Pills label="Rika theme" bind:value={look} items={LOOKS.map((l) => ({ id: l.id, label: l.label }))} />
			</div>
		</div>
		<nav aria-label="Lab sections">
			{#each SECTIONS as section, index (section.id)}
				<a href={`#${section.id}`}><span class="n">{index + 1}</span>{section.title}</a>
			{/each}
		</nav>
	</header>

	<main>
		{#each SECTIONS as section, index (section.id)}
			<section class="part" id={section.id} aria-labelledby={`${section.id}-heading`}>
				<h2 id={`${section.id}-heading`}><span class="n">{index + 1}.</span> {section.title}</h2>
				{#if section.id === 'base'}<BaseSection {section} />
				{:else if section.id === 'shell'}<ShellSection {section} />
				{:else if section.id === 'home'}<HomeSection {section} />
				{:else}<FocusSection {section} />{/if}
			</section>
		{/each}
	</main>
</div>

<style>
	.lab {
		position: relative;
		z-index: 2;
		min-height: 100dvh;
		padding: 0 32px 96px;
		background: #000;
		color: #f5f5f7;
		font: 400 15px / 1.45 'TeX Gyre Heros', 'Helvetica Neue', Helvetica, Arial, sans-serif;
	}
	.head {
		position: sticky;
		top: 0;
		z-index: 30;
		display: grid;
		gap: 10px;
		margin: 0 -32px;
		padding: 14px 32px 12px;
		border-bottom: 1px solid color-mix(in srgb, #2c2c2e 62%, transparent);
		background: color-mix(in srgb, #000 78%, transparent);
		backdrop-filter: saturate(180%) blur(20px);
	}
	.title {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 20px;
	}
	h1 {
		margin: 0;
		font: 400 30px / 1.15 inherit;
		font-family: inherit;
	}
	.sub {
		margin: 0;
		color: #a1a1a6;
	}
	.theme {
		display: flex;
		align-items: center;
		gap: 10px;
		margin-inline-start: auto;
	}
	.eyebrow {
		color: #86868b;
		font-weight: 600;
		font-size: 13.5px;
	}
	nav {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 6px;
		margin-left: -12px;
	}
	nav a {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		min-height: 30px;
		padding: 0 12px;
		border-radius: 999px;
		color: #a1a1a6;
		font-size: 15px;
		text-decoration: none;
	}
	nav a:hover {
		color: #f5f5f7;
		background: color-mix(in srgb, #f5f5f7 8%, transparent);
	}
	.n {
		color: #86868b;
		font-variant-numeric: tabular-nums;
	}
	main {
		max-width: 1568px;
		margin: 0 auto;
	}
	.part {
		scroll-margin-top: 110px;
		padding-top: 36px;
	}
	.part > h2 {
		margin: 0 0 14px;
		font: 600 24px / 1.2 inherit;
		font-family: inherit;
		letter-spacing: -0.01em;
	}
	@media (max-width: 640px) {
		.lab {
			padding: 0 14px 64px;
		}
		.head {
			position: static;
			margin: 0 -14px;
			padding: 12px 14px;
		}
	}
</style>
