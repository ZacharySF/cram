<script lang="ts">
	import Backdrop from './Backdrop.svelte';
	import Mark, { type MarkColours } from './Mark.svelte';
	import Strip from './Strip.svelte';
	import ThemeBar from './ThemeBar.svelte';
	import type { BackdropKind } from './paint.ts';
	import { look, paintColours, themeOf, themeStyle } from './themes.svelte.ts';

	/** CRAM's home drawn over background `kind`, in the theme picked on the question. `switcher` lifts the theme bar. */
	let { kind, switcher = false }: { kind: BackdropKind; switcher?: boolean } = $props();

	const t = $derived(themeOf(look.theme));
	const colours = $derived(paintColours(t));
	/** the mark as it ships (Q3 asks about theme colours) */
	const dusk: MarkColours = { stops: ['oklch(0.72 0.15 32)', 'oklch(0.83 0.11 68)', 'oklch(0.78 0.09 228)'], dot: 'oklch(0.95 0.008 255)' };

	const courses = [
		{ name: 'MATH 151', sub: 'Calculus 1', when: 'Final exam · was Dec 11', recall: 0.88 },
		{ name: 'MATH 152', sub: 'Calculus II', when: 'Final exam · Feb 1', recall: 0.12 },
		{ name: 'C++', sub: 'C++ and operating systems', when: 'No exam date', recall: 0.3 }
	];
</script>

<div class="dx home" style={themeStyle(t)}>
	<Backdrop {kind} {colours} />
	<ThemeBar lift={switcher} />
	<div class="page">
		<header>
			<span class="logo"><Mark size={22} colours={dusk} />CRAM</span>
			<nav class="dx-mono">
				<span>Import</span><span>Quick cram</span><span class="primary">+ New course</span><span class="me">ZS</span>
			</nav>
		</header>
		<h1>What are we studying today?</h1>
		<div class="ask">
			<span>Ask the tutor, or pick a course…</span>
			<span class="go dx-mono">Ask</span>
		</div>
		<p class="dx-label">Your courses</p>
		<div class="courses">
			{#each courses as c (c.name)}
				<article>
					<div class="banner"><Strip colors={[t.p.a1, t.p.a2, t.p.a3]} /></div>
					<div class="body">
						<h2>{c.name}</h2>
						<p>{c.sub}</p>
						<p class="dx-mono when">{c.when}</p>
						<div class="meter"><span style:inline-size={`${c.recall * 100}%`}></span></div>
					</div>
				</article>
			{/each}
		</div>
	</div>
</div>

<style>
	.home {
		position: relative;
		block-size: 100%;
		min-block-size: 420px;
		overflow: hidden;
		background: var(--dx-ground);
		color: var(--dx-ink);
		font-family: var(--dx-sans);
	}
	.page {
		position: relative;
		z-index: 1;
		display: flex;
		flex-direction: column;
		inline-size: min(880px, 100% - 48px);
		margin-inline: auto;
		padding-block: 14px;
	}
	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
	.logo {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		font-family: var(--dx-word);
		font-weight: 700;
		font-size: 17px;
	}
	nav {
		display: flex;
		align-items: center;
		gap: 14px;
		font-size: 11px;
		color: var(--dx-ink-2);
	}
	.primary {
		padding: 5px 10px;
		color: var(--dx-ground);
		background: var(--dx-ink);
		border-radius: var(--dx-r);
	}
	.me {
		display: grid;
		place-items: center;
		inline-size: 24px;
		block-size: 24px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		color: var(--dx-chat-ink);
	}
	h1 {
		margin: clamp(18px, 7cqh, 64px) 0 16px;
		text-align: center;
		font-size: 28px;
		font-weight: 500;
	}
	.ask {
		display: flex;
		align-items: center;
		justify-content: space-between;
		inline-size: min(560px, 100%);
		margin-inline: auto;
		padding: 6px 6px 6px 14px;
		background: var(--dx-pane);
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		font-size: 13px;
		color: var(--dx-ink-3);
	}
	.go {
		padding: 6px 12px;
		font-size: 11px;
		color: var(--dx-ink);
		background: color-mix(in oklch, var(--dx-chat) 30%, transparent);
		border: 1px solid color-mix(in oklch, var(--dx-chat) 60%, transparent);
		border-radius: var(--dx-r);
	}
	.dx-label {
		margin: clamp(16px, 6cqh, 48px) 0 6px;
	}
	.courses {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 6px;
	}
	article {
		background: var(--dx-pane);
		border: 1px solid var(--dx-line);
	}
	.banner {
		block-size: 40px;
	}
	.body {
		display: grid;
		gap: 3px;
		padding: 10px 12px 12px;
	}
	h2 {
		font-family: var(--dx-pixel);
		font-size: 18px;
		font-weight: 400;
	}
	.body p {
		font-size: 12px;
		color: var(--dx-ink-2);
	}
	.body .when {
		margin-block-start: 6px;
		font-size: 10px;
		color: var(--dx-ink-3);
	}
	.meter {
		block-size: 3px;
		margin-block-start: 6px;
		background: var(--dx-line);
	}
	.meter span {
		display: block;
		block-size: 100%;
		background: var(--dx-accent);
	}
</style>
