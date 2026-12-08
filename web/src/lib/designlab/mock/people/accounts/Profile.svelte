<script lang="ts">
	import Pencil from '@lucide/svelte/icons/pencil';
	import Check from '@lucide/svelte/icons/check';
	import Flame from '@lucide/svelte/icons/flame';
	import PkFrame from '../../picked/PkFrame.svelte';
	import PkButton from '../../picked/PkButton.svelte';
	import { FRIENDS, MARCUS_COURSES, ME, MY_COURSES, type Person } from '../people.ts';
	import { MARCUS, STUDIED, WEEK } from './accounts.ts';
	import Face from './Face.svelte';
	import ProfileTile from './ProfileTile.svelte';
	import Seen from './Seen.svelte';
	import PkTop from './PkTop.svelte';

	/**
	 * q15, a profile. A: yours, a header (face, name, school, friends count, Edit) over your courses with who sees
	 * each. B: a profile card left, tabs right (Courses open, with an Activity peek: the 7-day streak row and what was
	 * studied). C: Marcus's profile, the courses similar to yours first, each with "Add to my courses".
	 */
	let { k }: { k: string } = $props();

	const similar = MARCUS_COURSES.filter((c) => c.similarTo);
	const rest = MARCUS_COURSES.filter((c) => !c.similarTo);
	const studiedDays = WEEK.filter((d) => d.mins > 0).length;
</script>

{#snippet head(p: Person, mine: boolean)}
	<header class="head">
		<Face {p} size={104} />
		<div class="who">
			<h1 class="pk-title">{p.name}</h1>
			<p class="pk-soft">{p.school} · {p.major}</p>
			<p class="facts pk-faint">
				<span>{mine ? FRIENDS.length : 7} friends</span>
				<span class="sep">·</span>
				<span class="streak"><Flame aria-hidden="true" />{p.streak}-day streak</span>
			</p>
		</div>
		<span class="grow"></span>
		{#if mine}
			<PkButton icon={Pencil}>Edit profile</PkButton>
		{:else}
			<span class="pk-chip on friends"><Check aria-hidden="true" />Friends</span>
		{/if}
	</header>
{/snippet}

<PkFrame>
	<div class="page">
		<PkTop on={k === 'C' ? 'friends' : 'profile'} />

		{#if k === 'A'}
			{@render head(ME, true)}
			<section class="block">
				<div class="bar">
					<h2 class="pk-h2">Your courses</h2>
					<span class="pk-faint hint">Courses with a lock are private: only you see them.</span>
				</div>
				<div class="grid">
					{#each MY_COURSES as c (c.code)}<ProfileTile {c} />{/each}
				</div>
			</section>
		{:else if k === 'B'}
			<div class="two">
				<aside class="card pk-pane">
					<Face p={ME} size={96} />
					<h1 class="name">{ME.name}</h1>
					<p class="pk-soft school">{ME.school}<br />{ME.major}</p>
					<dl class="stats">
						<div><dt class="pk-label">Friends</dt><dd>{FRIENDS.length}</dd></div>
						<div><dt class="pk-label">Courses</dt><dd>{MY_COURSES.length}</dd></div>
						<div><dt class="pk-label">Streak</dt><dd>{ME.streak} days</dd></div>
					</dl>
					<PkButton icon={Pencil} wide>Edit profile</PkButton>
				</aside>

				<section class="tabbed">
					<nav class="tabs">
						<span class="tab on">Courses</span>
						<span class="tab">Friends <span class="pk-faint">{FRIENDS.length}</span></span>
						<span class="tab">Activity</span>
					</nav>
					<div class="rows pk-pane">
						{#each MY_COURSES as c (c.code)}
							<div class="row">
								<span class="code">{c.code}</span>
								<span class="pk-soft title">{c.title}</span>
								<span class="pk-faint">{c.units} units</span>
								<Seen v={c.visibility} />
							</div>
						{/each}
					</div>
					<section class="peek pk-pane">
						<header class="peek-head">
							<h3 class="pk-h3">This week</h3>
							<span class="pk-faint">from Activity</span>
							<span class="grow"></span>
							<span class="streak big"><Flame aria-hidden="true" />{ME.streak}-day streak</span>
						</header>
						<div class="week">
							{#each WEEK as d (d.day)}
								<div class="day" class:on={d.mins > 0} class:today={d.day === 'Today'}>
									<span class="sq">{#if d.mins > 0}<Check aria-hidden="true" />{/if}</span>
									<span class="pk-label">{d.day}</span>
									<span class="pk-faint mins">{d.mins ? `${d.mins} min` : '—'}</span>
								</div>
							{/each}
						</div>
						<p class="studied pk-soft">Studied {studiedDays} of 7 days: {STUDIED.join(' and ')}</p>
					</section>
				</section>
			</div>
		{:else}
			{@render head(MARCUS, false)}
			<section class="block">
				<div class="bar">
					<h2 class="pk-h2">Like your courses</h2>
					<span class="pk-faint hint">Made from the same classes you take</span>
				</div>
				<div class="grid two-up">
					{#each similar as c (c.code)}<ProfileTile {c} add />{/each}
				</div>
			</section>
			<section class="block">
				<div class="bar"><h2 class="pk-h2">More from Marcus</h2></div>
				<div class="grid two-up">
					{#each rest as c (c.code)}<ProfileTile {c} add />{/each}
				</div>
			</section>
		{/if}
	</div>
</PkFrame>

<style>
	.page {
		max-inline-size: 1200px;
		margin-inline: auto;
		padding: 18px 24px 48px;
		display: grid;
		align-content: start;
		gap: 36px;
	}
	.head {
		display: flex;
		align-items: center;
		gap: 28px;
		padding-block: 8px;
	}
	.who {
		display: grid;
		gap: 6px;
	}
	.who p {
		margin: 0;
		font-size: 15.5px;
	}
	.facts {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.sep {
		color: var(--dx-line-3);
	}
	.streak {
		display: inline-flex;
		align-items: center;
		gap: 5px;
	}
	.streak :global(svg) {
		inline-size: 15px;
		block-size: 15px;
		color: oklch(0.78 0.15 55);
	}
	.grow {
		flex: 1;
	}
	.friends {
		padding: 6px 14px;
		font-size: 13.5px;
	}
	.friends :global(svg) {
		inline-size: 14px;
		block-size: 14px;
	}
	.block {
		display: grid;
		gap: 16px;
	}
	.bar {
		display: flex;
		align-items: baseline;
		gap: 14px;
	}
	.hint {
		font-size: 14px;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: var(--dx-gap);
	}
	.two-up {
		grid-template-columns: repeat(2, 1fr);
	}

	/* B */
	.two {
		display: grid;
		grid-template-columns: 320px 1fr;
		gap: 28px;
		align-items: start;
	}
	.card {
		display: grid;
		justify-items: center;
		gap: 10px;
		padding: 36px 28px 28px;
		text-align: center;
	}
	.name {
		margin: 10px 0 0;
		font: 600 24px / 1.2 var(--pk-ui);
		letter-spacing: -0.015em;
	}
	.school {
		margin: 0;
		font-size: 14.5px;
	}
	.stats {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		inline-size: 100%;
		margin: 14px 0 12px;
		padding-block: 16px;
		border-block: 1px solid var(--dx-line);
	}
	.stats div {
		display: grid;
		gap: 4px;
	}
	.stats dd {
		margin: 0;
		font: 300 22px / 1 var(--pk-ui);
	}
	.tabbed {
		display: grid;
		gap: 16px;
	}
	.tabs {
		display: flex;
		gap: 4px;
		padding: 4px;
		justify-self: start;
		border: 1px solid var(--dx-line-2);
		border-radius: 999px;
		background: var(--dx-sunk);
	}
	.tab {
		display: inline-flex;
		gap: 6px;
		align-items: center;
		block-size: 32px;
		padding: 0 18px;
		border-radius: 999px;
		color: var(--dx-ink-2);
		font: 500 14px / 1 var(--pk-ui);
	}
	.tab.on {
		background: var(--dx-ink);
		color: var(--dx-ground);
		font-weight: 600;
	}
	.rows {
		display: grid;
	}
	.row {
		display: grid;
		grid-template-columns: 120px 1fr 90px 100px;
		align-items: center;
		gap: 16px;
		padding: 18px 22px;
	}
	.row + .row {
		border-block-start: 1px solid var(--dx-line);
	}
	.code {
		font: 600 17px / 1 var(--pk-ui);
	}
	.title {
		font-size: 14.5px;
	}
	.peek {
		display: grid;
		gap: 18px;
		padding: 20px 22px 18px;
	}
	.peek-head {
		display: flex;
		align-items: baseline;
		gap: 10px;
	}
	.peek-head .pk-faint {
		font-size: 13px;
	}
	.streak.big {
		font: 500 14px / 1 var(--pk-ui);
	}
	.week {
		display: grid;
		grid-template-columns: repeat(7, 1fr);
		gap: 10px;
	}
	.day {
		display: grid;
		justify-items: center;
		gap: 6px;
	}
	.sq {
		display: grid;
		place-items: center;
		inline-size: 100%;
		block-size: 44px;
		border: 1px dashed var(--dx-line-2);
		color: var(--dx-ground);
	}
	.day.on .sq {
		border: 1px solid var(--dx-accent);
		background: color-mix(in oklch, var(--dx-accent) 60%, transparent);
	}
	.day.today .sq {
		background: var(--dx-accent);
	}
	.sq :global(svg) {
		inline-size: 16px;
		block-size: 16px;
	}
	.mins {
		font-size: 12px;
	}
	.studied {
		margin: 0;
		font-size: 14px;
	}
</style>
