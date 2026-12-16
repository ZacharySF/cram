<script lang="ts">
	import Emblem from './Emblem.svelte';
	import Strip from './Strip.svelte';
	import { COMFORT, RULES, recipe } from './data.ts';

	/** The "How you learn" part of You, without dials, in one of four layouts. */
	let { variant = 'recipe' }: { variant?: 'recipe' | 'card' | 'noticed' | 'courses' } = $props();
	const r = recipe('deep');
	let tweaks = $state(['No flashcards', 'Level up after fixing']);
	let rules = $state(RULES.map((text, i) => ({ text, on: true, from: ['you', 'suggested', 'you', 'from your old dials'][i] })));
	let comfort = $state<string[]>(['Short bursts']);
	let ideas = $state([
		{ text: 'Always show a picture first', why: 'Pictures helped 4 of 5 times; words alone 2 of 5.' },
		{ text: 'Short bursts of 12 min', why: 'You stopped near 12 minutes in 5 of 6 sessions.' },
		{ text: 'Switch MATH 152 to Quiz first', why: 'You skipped the notes 5 times this week.' }
	]);
	const COURSES = [
		{ code: 'MATH 151', name: 'Calculus 1', rid: 'deep', stage: [3, 4, 6] },
		{ code: 'MATH 152', name: 'Calculus II', rid: 'quiz', stage: [7, 2, 1] },
		{ code: 'CSCE', name: 'C++ & operating systems', rid: 'ladder', stage: [2, 5, 3] }
	];
	const toggle = (l: string[], x: string) => (l.includes(x) ? l.filter((y) => y !== x) : [...l, x]);
	const ICON = ['((·))', 'A+', '10m', '~', 'abc'];
	function keep(i: number, yes: boolean) {
		if (yes) rules = [{ text: ideas[i].text, on: true, from: 'new this week' }, ...rules.filter((x) => x.text !== ideas[i].text)];
		ideas = ideas.filter((_, j) => j !== i);
	}
</script>

{#snippet recipeCard(compact = false)}
	<div class="recipe">
		<div class="head"><Emblem size={compact ? 36 : 52} glyph="D" /><div><span class="k">Your recipe</span><b class="big">{r.name}</b></div></div>
		<Strip steps={r.steps} small={compact} />
		{#if !compact}
			<div class="chips">{#each ['No flashcards', 'In-depth notes', 'Level up after fixing', 'No chat'] as t (t)}<button type="button" class:on={tweaks.includes(t)} onclick={() => (tweaks = toggle(tweaks, t))}>{t}</button>{/each}</div>
			<button type="button" class="ghost">Change recipe</button>
		{/if}
	</div>
{/snippet}

{#snippet ruleList()}
	<ul class="rules">
		{#each rules as x, i (x.text)}
			<li class:off={!x.on}>
				<button type="button" class="box" aria-pressed={x.on} onclick={() => (rules[i].on = !rules[i].on)}>{x.on ? '■' : '□'}</button>
				<span>{x.text}</span><i>{x.from}</i>
			</li>
		{/each}
		<li class="add">+ Add a rule</li>
	</ul>
{/snippet}

{#snippet tiles(small = false)}
	<div class="tiles" class:small>
		{#each COMFORT as t, i (t)}<button type="button" class:on={comfort.includes(t)} onclick={() => (comfort = toggle(comfort, t))}><span>{ICON[i]}</span>{t}</button>{/each}
	</div>
{/snippet}

<div class="page">
	<nav><span class="logo">CRAM</span><span>Home</span><span>Courses</span><span class="cur">You</span></nav>
	<h1>How you learn</h1>
	{#if variant === 'recipe'}
		<div class="three">
			<section>{@render recipeCard()}</section>
			<section><h2>Your rules</h2>{@render ruleList()}</section>
			<section><h2>Comfort</h2>{@render tiles()}</section>
		</div>
	{:else if variant === 'card'}
		<div class="one">
			{@render recipeCard(true)}
			<div class="line"><span class="k">Rules</span>{#each rules.filter((x) => x.on) as x (x.text)}<span class="tag">{x.text}</span>{/each}</div>
			<div class="line"><span class="k">Comfort</span>{#each comfort as c (c)}<span class="tag">{c}</span>{/each}<span class="k">Chats</span><span class="tag">Socratic · strict</span></div>
			<button type="button" class="ghost">Edit</button>
		</div>
	{:else if variant === 'noticed'}
		<section class="noticed">
			<h2>This week CRAM noticed</h2>
			{#each ideas as x, i (x.text)}
				<div class="idea"><b>{x.text}</b><i>{x.why}</i><button type="button" class="keep" onclick={() => keep(i, true)}>Keep</button><button type="button" onclick={() => keep(i, false)}>No</button></div>
			{:else}
				<p class="dim">All caught up.</p>
			{/each}
		</section>
		<div class="two">
			<section>{@render recipeCard(true)}</section>
			<section><h2>Your rules</h2>{@render ruleList()}</section>
		</div>
	{:else}
		<div class="split">
			<section class="courses">
				{#each COURSES as c (c.code)}
					{@const cr = recipe(c.rid)}
					<div class="course">
						<div><b>{c.code}</b><i>{c.name}</i></div>
						<div class="cr"><span class="name">{cr.name}</span><Strip steps={cr.steps} small /></div>
						<div class="stage" title="new · half-known · solid">
							{#each c.stage as n, k (k)}<span style:flex={n} class={`s${k}`}></span>{/each}
						</div>
						<button type="button">Change</button>
					</div>
				{/each}
				<p class="dim">Bar: new · half-known · solid. CRAM teaches each unit by where it sits.</p>
			</section>
			<section><h2>Rules</h2>{@render ruleList()}<h2>Comfort</h2>{@render tiles(true)}</section>
		</div>
	{/if}
</div>

<style>
	.page {
		block-size: 100%;
		padding: 0 40px 30px;
		background: var(--dx-ground);
		color: var(--dx-ink);
		font: 15px/1.4 var(--dx-sans);
		overflow: hidden;
	}
	nav {
		display: flex;
		gap: 22px;
		align-items: center;
		block-size: 52px;
		margin-inline: -40px;
		padding-inline: 40px;
		border-block-end: 1px solid var(--dx-line);
		font: 13px var(--dx-mono);
		color: var(--dx-ink-3);
	}
	.logo {
		font-weight: 700;
		color: var(--dx-ink);
	}
	.cur {
		color: var(--dx-ink);
		box-shadow: inset 0 -2px var(--dx-accent);
		padding-block: 16px;
	}
	h1 {
		margin: 26px 0 20px;
		font: 400 36px var(--dx-pixel);
	}
	h2 {
		margin: 0 0 12px;
		font: 12px var(--dx-mono);
		text-transform: uppercase;
		letter-spacing: 0.1em;
		color: var(--dx-ink-3);
	}
	section {
		padding: 22px;
		border: 1px solid var(--dx-line);
		background: var(--dx-pane);
	}
	.three {
		display: grid;
		grid-template-columns: 1.15fr 1fr 1fr;
		gap: 16px;
	}
	.two,
	.split {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 16px;
		margin-block-start: 16px;
	}
	.split {
		grid-template-columns: 1.7fr 1fr;
		margin: 0;
	}
	.recipe {
		display: grid;
		gap: 16px;
		align-content: start;
	}
	.head {
		display: flex;
		gap: 14px;
		align-items: center;
	}
	.k {
		display: block;
		font: 11px var(--dx-mono);
		text-transform: uppercase;
		letter-spacing: 0.1em;
		color: var(--dx-ink-3);
	}
	.big {
		font: 400 30px var(--dx-pixel);
		color: var(--dx-accent-ink);
	}
	button {
		min-block-size: 30px;
		padding: 4px 10px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: transparent;
		color: var(--dx-ink);
		font: 12px var(--dx-mono);
		cursor: pointer;
	}
	button.on {
		border-color: var(--dx-accent);
		background: color-mix(in oklch, var(--dx-accent) 16%, transparent);
	}
	.ghost {
		justify-self: start;
	}
	.chips,
	.line {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		align-items: center;
	}
	.rules {
		display: grid;
		gap: 2px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.rules li {
		display: grid;
		grid-template-columns: auto 1fr auto;
		gap: 10px;
		align-items: center;
		padding: 7px 0;
		border-block-end: 1px solid var(--dx-line);
	}
	.rules li.off span {
		color: var(--dx-ink-3);
		text-decoration: line-through;
	}
	.rules i,
	.idea i,
	.course i {
		font: normal 11px var(--dx-mono);
		color: var(--dx-ink-3);
	}
	.box {
		min-block-size: 0;
		padding: 0 4px;
		border: 0;
		color: var(--dx-accent-ink);
	}
	.add {
		color: var(--dx-ink-3);
		font: 12px var(--dx-mono);
	}
	.tiles {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
	}
	.tiles button {
		display: grid;
		gap: 6px;
		justify-items: center;
		padding: 14px 6px;
		font: 500 13px var(--dx-sans);
	}
	.tiles span {
		font: 20px var(--dx-pixel);
		color: var(--dx-accent-ink);
	}
	.tiles.small {
		grid-template-columns: repeat(3, 1fr);
	}
	.tiles.small button {
		padding: 8px 4px;
		font-size: 12px;
	}
	.one {
		display: grid;
		gap: 18px;
		inline-size: 640px;
		margin: 40px auto 0;
		padding: 28px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-pane);
	}
	.line .k {
		margin-inline-end: 4px;
	}
	.line .k:not(:first-child) {
		margin-inline-start: 14px;
	}
	.tag {
		padding: 3px 8px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r-sm);
		font-size: 13px;
	}
	.noticed {
		border-color: var(--dx-line-3);
		background: linear-gradient(var(--dx-pane), var(--dx-pane)) padding-box, radial-gradient(circle, var(--dx-accent) 1px, transparent 1.5px) 0 0 / 6px 6px;
	}
	.idea {
		display: grid;
		grid-template-columns: 1fr auto auto;
		grid-template-areas: 'b k n' 'i k n';
		gap: 2px 8px;
		align-items: center;
		padding: 10px 0;
		border-block-end: 1px solid var(--dx-line);
	}
	.idea b {
		grid-area: b;
	}
	.idea i {
		grid-area: i;
	}
	.idea button {
		grid-row: 1 / 3;
	}
	.idea .keep {
		grid-area: k;
		background: var(--dx-ink);
		color: var(--dx-ground);
	}
	.dim {
		color: var(--dx-ink-3);
		font-size: 13px;
	}
	.courses {
		display: grid;
		gap: 10px;
		align-content: start;
	}
	.course {
		display: grid;
		grid-template-columns: 170px 1fr 140px auto;
		gap: 16px;
		align-items: center;
		padding: 14px;
		border: 1px solid var(--dx-line);
		background: var(--dx-pane-2);
	}
	.course b {
		display: block;
		font-family: var(--dx-mono);
	}
	.cr {
		display: grid;
		gap: 6px;
	}
	.name {
		font-weight: 600;
	}
	.stage {
		display: flex;
		gap: 2px;
		block-size: 8px;
	}
	.s0 {
		background: var(--dx-line-3);
	}
	.s1 {
		background: color-mix(in oklch, var(--dx-accent) 50%, transparent);
	}
	.s2 {
		background: var(--dx-accent);
	}
</style>
