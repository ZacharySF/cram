<script lang="ts" module>
	export type SettingsLayout = 'cards' | 'index' | 'sticky' | 'tabs' | 'accordion';
</script>

<script lang="ts">
	import Mark from './Mark.svelte';
	import { THEMES, themeStyle } from './themes.svelte.ts';

	/**
	 * MATH 151's settings page in one of five layouts, with the app's sidebar beside it. Everything works as a mock:
	 * toggles, choices, the index, tabs and folds; nothing is saved. Same content in every layout: what the page has
	 * today minus "Time each day" and the "How you learn" line.
	 */
	let { layout }: { layout: SettingsLayout } = $props();

	const t = THEMES[0];
	const mark = { stops: [t.p.a1, t.p.a2, t.p.a3] as [string, string, string], dot: 'oklch(0.95 0.008 255)' };
	const SECTIONS = [
		{ id: 'general', name: 'General' },
		{ id: 'exam', name: 'Exam' },
		{ id: 'study', name: 'How you study' },
		{ id: 'sharing', name: 'Sharing' },
		{ id: 'delete', name: 'Delete course' }
	] as const;
	type SectionId = (typeof SECTIONS)[number]['id'];

	let noExam = $state(false);
	let cards = $state(true);
	let pretest = $state(true);
	let types = $state('Multiple choice');
	let who = $state('Only me');
	let checked = $state(false);
	let current = $state<SectionId>('general');
	let open = $state<SectionId | null>('exam');
	let scroller = $state<HTMLElement>();

	const summary: Record<SectionId, () => string> = {
		general: () => 'MATH 151 · Calculus 1',
		exam: () => (noExam ? 'No exam, keeping it fresh' : 'Final exam · Dec 11, 2026 · 8:00 AM'),
		study: () => `Flashcards ${cards ? 'on' : 'off'} · Pretest ${pretest ? 'on' : 'off'} · ${types}`,
		sharing: () => `${who} · from a share link · up to date`,
		delete: () => 'Removes the course and its progress'
	};

	function jump(id: SectionId) {
		current = id;
		scroller?.querySelector(`[data-s="${id}"]`)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
	}
	function onscroll() {
		const box = scroller;
		if (!box) return;
		const top = box.getBoundingClientRect().top;
		let at: SectionId = 'general';
		for (const s of SECTIONS) {
			const el = box.querySelector(`[data-s="${s.id}"]`);
			if (el && el.getBoundingClientRect().top - top < 80) at = s.id;
		}
		if (box.scrollTop + box.clientHeight >= box.scrollHeight - 4) at = 'delete';
		current = at;
	}
</script>

{#snippet seg(options: string[], value: string, set: (v: string) => void)}
	<div class="seg" role="group">
		{#each options as o (o)}<button type="button" aria-pressed={value === o} onclick={() => set(o)}>{o}</button>{/each}
	</div>
{/snippet}

{#snippet toggle(label: string, on: boolean, set: (v: boolean) => void)}
	<button type="button" class="tog" role="switch" aria-checked={on} onclick={() => set(!on)}><span class="sw"></span>{label}</button>
{/snippet}

{#snippet body(id: SectionId)}
	{#if id === 'general'}
		<div class="row">
			<label class="f"><span class="dx-label">Name</span><input value="MATH 151" /></label>
			<label class="f"><span class="dx-label">Subject</span><input value="Calculus 1" /></label>
		</div>
	{:else if id === 'exam'}
		{#if !noExam}
			<div class="row three">
				<label class="f"><span class="dx-label">Called</span><input value="Final exam" /></label>
				<label class="f"><span class="dx-label">Day</span><input value="12 / 11 / 2026" /></label>
				<label class="f"><span class="dx-label">Time</span><input value="08:00 AM" /></label>
			</div>
		{/if}
		{@render toggle('No exam, keep it fresh', noExam, (v) => (noExam = v))}
	{:else if id === 'study'}
		<div class="list">
			{@render toggle('Flashcards', cards, (v) => (cards = v))}
			{@render toggle('Pretest', pretest, (v) => (pretest = v))}
			<div class="line"><span>Question types</span>{@render seg(['Multiple choice', 'Mixed'], types, (v) => (types = v))}</div>
		</div>
	{:else if id === 'sharing'}
		<div class="list">
			<div class="line"><span>Who can see it</span>{@render seg(['Only me', 'Friends', 'Everyone'], who, (v) => (who = v))}</div>
			<div class="line">
				<span>Came from <a href="#share" onclick={(e) => e.preventDefault()}>a share link</a> · revision 2</span>
				<span class="act">
					<small class="dx-mono">{checked ? 'Up to date' : 'Updates itself'}</small>
					<button type="button" class="btn" onclick={() => (checked = true)}>Check now</button>
				</span>
			</div>
			<div class="line">
				<span>Your link · revision 2 · changed since</span>
				<button type="button" class="btn">Link and updates…</button>
			</div>
		</div>
	{:else}
		<div class="line"><span class="soft">Removes MATH 151 and its progress.</span><button type="button" class="btn danger">Delete course…</button></div>
	{/if}
{/snippet}

<div class="dx app" style={themeStyle(t)}>
	<nav class="side dx-mono">
		<span class="logo"><Mark size={18} colours={mark} />CRAM</span>
		<p class="dx-label">Study</p>
		{#each ['Map', 'Plan', 'Tutor', 'Cram', 'Review', 'Quizzes'] as n (n)}<span>{n}</span>{/each}
		<p class="dx-label">Course</p>
		{#each ['Insights', 'Sources'] as n (n)}<span>{n}</span>{/each}
		<span class="here">Settings</span>
	</nav>

	<main class="page {layout}">
		<h1>Settings</h1>

		{#if layout === 'cards'}
			<div class="grid">
				{#each SECTIONS as s (s.id)}
					<section class="card" class:wide={s.id === 'delete'}>
						<h2>{s.name}</h2>
						{@render body(s.id)}
					</section>
				{/each}
			</div>
		{:else if layout === 'index'}
			<div class="split">
				<div class="idx" role="tablist" aria-orientation="vertical">
					{#each SECTIONS as s (s.id)}
						<button type="button" role="tab" aria-selected={current === s.id} onclick={() => (current = s.id)}>{s.name}</button>
					{/each}
				</div>
				<section class="panel" role="tabpanel">
					<h2>{SECTIONS.find((s) => s.id === current)?.name}</h2>
					{@render body(current)}
				</section>
			</div>
		{:else if layout === 'sticky'}
			<div class="split rev">
				<div class="scroll" bind:this={scroller} {onscroll}>
					{#each SECTIONS as s (s.id)}
						<section class="block" data-s={s.id}>
							<h2>{s.name}</h2>
							{@render body(s.id)}
						</section>
					{/each}
				</div>
				<div class="idx sticky">
					<p class="dx-label">On this page</p>
					{#each SECTIONS as s (s.id)}
						<button type="button" aria-current={current === s.id} onclick={() => jump(s.id)}>{s.name}</button>
					{/each}
				</div>
			</div>
		{:else if layout === 'tabs'}
			<div class="tabs" role="tablist">
				{#each SECTIONS as s (s.id)}
					<button type="button" role="tab" aria-selected={current === s.id} onclick={() => (current = s.id)}>{s.name}</button>
				{/each}
			</div>
			<section class="panel" role="tabpanel">{@render body(current)}</section>
		{:else}
			<div class="folds">
				{#each SECTIONS as s (s.id)}
					<section class="fold" class:open={open === s.id}>
						<button type="button" class="head" aria-expanded={open === s.id} onclick={() => (open = open === s.id ? null : s.id)}>
							<span class="name">{s.name}</span>
							<span class="sum">{summary[s.id]()}</span>
							<span class="chev" aria-hidden="true">{open === s.id ? '−' : '+'}</span>
						</button>
						{#if open === s.id}<div class="inner">{@render body(s.id)}</div>{/if}
					</section>
				{/each}
			</div>
		{/if}

		<div class="save"><button type="button" class="btn">Save</button></div>
	</main>
</div>

<style>
	.app {
		display: grid;
		grid-template-columns: 190px 1fr;
		block-size: 100%;
		background: var(--dx-ground);
		color: var(--dx-ink);
		font-family: var(--dx-sans);
		font-size: 14px;
	}
	.side {
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: 14px 10px;
		font-size: 12px;
		color: var(--dx-ink-2);
		border-inline-end: 1px solid var(--dx-line);
	}
	.side span {
		padding: 6px 8px;
	}
	.side .here {
		color: var(--dx-ink);
		background: var(--dx-pane-solid);
		border-radius: var(--dx-r);
	}
	.side .logo {
		display: flex;
		align-items: center;
		gap: 6px;
		margin-block-end: 14px;
		font-family: var(--dx-word);
		font-weight: 700;
		font-size: 15px;
		color: var(--dx-ink);
	}
	.side .dx-label {
		margin: 12px 8px 4px;
	}
	.page {
		display: flex;
		flex-direction: column;
		gap: 16px;
		min-block-size: 0;
		padding: 26px 34px 20px;
		overflow: auto;
	}
	h1 {
		font-size: 26px;
		font-weight: 500;
	}
	h2 {
		margin-block-end: 12px;
		font-size: 16px;
		font-weight: 500;
	}
	.row {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 10px;
		margin-block-end: 12px;
	}
	.row.three {
		grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr) minmax(0, 0.8fr);
	}
	.f {
		display: grid;
		gap: 5px;
	}
	input {
		inline-size: 100%;
		min-inline-size: 0;
		padding: 8px 10px;
		color: var(--dx-ink);
		background: var(--dx-sunk);
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		font: inherit;
	}
	.list {
		display: grid;
		gap: 10px;
	}
	.line {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		min-block-size: 32px;
	}
	.act {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	small,
	.soft {
		color: var(--dx-ink-3);
	}
	a {
		color: var(--dx-accent-ink);
	}
	button {
		font: inherit;
		color: inherit;
		background: none;
		border: 0;
		cursor: pointer;
	}
	.btn {
		padding: 7px 12px;
		font-family: var(--dx-mono);
		font-size: 12px;
		border: 1px solid var(--dx-line-3);
		border-radius: var(--dx-r);
	}
	.btn:hover {
		background: var(--dx-pane-solid);
	}
	.danger {
		color: oklch(0.8 0.1 var(--dx-wrong-h));
	}
	.seg {
		display: inline-flex;
		padding: 2px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
	}
	.seg button {
		padding: 5px 12px;
		font-family: var(--dx-mono);
		font-size: 12px;
		color: var(--dx-ink-2);
		border-radius: var(--dx-r-sm);
	}
	.seg button[aria-pressed='true'] {
		color: var(--dx-ink);
		background: var(--dx-pane-solid);
		box-shadow: inset 0 -2px 0 var(--dx-accent);
	}
	.tog {
		display: inline-flex;
		align-items: center;
		gap: 10px;
		padding: 4px 0;
	}
	.sw {
		position: relative;
		inline-size: 30px;
		block-size: 16px;
		border: 1px solid var(--dx-line-3);
		border-radius: var(--dx-r-sm);
	}
	.sw::after {
		content: '';
		position: absolute;
		inset: 2px auto 2px 2px;
		inline-size: 10px;
		background: var(--dx-ink-3);
		border-radius: 2px;
		transition: translate 0.15s var(--dx-ease);
	}
	.tog[aria-checked='true'] .sw {
		background: color-mix(in oklch, var(--dx-accent) 30%, transparent);
		border-color: var(--dx-accent);
	}
	.tog[aria-checked='true'] .sw::after {
		translate: 14px 0;
		background: var(--dx-accent);
	}
	.save {
		margin-block-start: auto;
		padding-block-start: 12px;
		border-block-start: 1px solid var(--dx-line);
	}

	/* A: cards */
	.grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 10px;
		align-items: start;
	}
	.card {
		padding: 16px 18px;
		background: var(--dx-pane-solid);
		border: 1px solid var(--dx-line);
	}
	.card.wide {
		grid-column: 1 / -1;
	}

	/* B and C: an index beside the content */
	.split {
		display: grid;
		grid-template-columns: 200px 1fr;
		gap: 28px;
		min-block-size: 0;
		flex: 1;
	}
	.split.rev {
		grid-template-columns: 1fr 180px;
	}
	.idx {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.idx button {
		padding: 8px 10px;
		text-align: start;
		color: var(--dx-ink-2);
		border-radius: var(--dx-r);
	}
	.idx button[aria-selected='true'],
	.idx button[aria-current='true'] {
		color: var(--dx-ink);
		background: var(--dx-pane-solid);
		box-shadow: inset 2px 0 0 var(--dx-accent);
	}
	.idx .dx-label {
		margin: 0 10px 6px;
	}
	.panel {
		max-inline-size: 640px;
	}
	.scroll {
		max-inline-size: 640px;
		max-block-size: 600px;
		overflow: auto;
		padding-inline-end: 8px;
	}
	.block {
		padding-block: 6px 26px;
		border-block-end: 1px solid var(--dx-line);
		margin-block-end: 20px;
	}

	/* D: tabs */
	.tabs {
		display: flex;
		gap: 4px;
		border-block-end: 1px solid var(--dx-line);
	}
	.tabs button {
		padding: 8px 14px;
		color: var(--dx-ink-2);
	}
	.tabs button[aria-selected='true'] {
		color: var(--dx-ink);
		box-shadow: inset 0 -2px 0 var(--dx-accent);
	}

	/* E: folds with a summary line each */
	.folds {
		display: grid;
		max-inline-size: 760px;
		border-block-start: 1px solid var(--dx-line);
	}
	.fold {
		border-block-end: 1px solid var(--dx-line);
	}
	.head {
		display: grid;
		grid-template-columns: 150px 1fr 20px;
		align-items: center;
		inline-size: 100%;
		padding: 14px 4px;
		text-align: start;
	}
	.head:hover {
		background: var(--dx-pane);
	}
	.name {
		font-weight: 500;
	}
	.sum {
		color: var(--dx-ink-3);
		font-size: 13px;
	}
	.chev {
		font-family: var(--dx-mono);
		color: var(--dx-ink-3);
	}
	.inner {
		padding: 4px 4px 18px 154px;
	}
</style>
