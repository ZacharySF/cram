<script lang="ts">
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import Pencil from '@lucide/svelte/icons/pencil';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import FlaskConical from '@lucide/svelte/icons/flask-conical';
	import Lock from '@lucide/svelte/icons/lock';
	import Users from '@lucide/svelte/icons/users';
	import Logo from '#lib/dx/Logo.svelte';
	import DotField from '#lib/dx/DotField.svelte';
	import ProfileHeader from '#lib/components/account/ProfileHeader.svelte';
	import PkFrame from '../picked/PkFrame.svelte';
	import PkButton from '../picked/PkButton.svelte';
	import { COURSES } from '../data.ts';
	import TypeEmblem from './parts/TypeEmblem.svelte';
	import DialRow from './live/DialRow.svelte';
	import { DIALS, RESULT, type } from './learn.ts';

	/**
	 * q48 A: On You (routes/profile: the people top, ProfileHeader's dotted band, Maya's name) gains "How you learn"
	 * above her courses: her type card (emblem, The Sparring Partner, its motto, a streak of The Cartographer, what the
	 * tutor promises and where that comes from), the six dials to nudge with "How hard it pushes" mid-drag (80 → 92,
	 * its evidence shown), Retake the lab, and the hint that it applies to every course while a chat can switch it.
	 */
	const MAYA = { name: `${RESULT.name} Okafor`, school: 'Texas A&M University', major: 'Mechanical Engineering', friends: 6 };
	const primary = type(RESULT.primary);
	const secondary = type(RESULT.secondary);
	const DRAG = { id: 'push', from: RESULT.dials.push, to: 92 } as const;
	const dragged = DIALS.find((d) => d.id === DRAG.id)!;
	const SEEN = ['Friends', 'Only me', 'Only me'];
</script>

<PkFrame>
	<main class="people">
		<header class="top">
			<span class="mark"><Logo size={26} /></span>
			<nav class="tabs">
				<span class="tab on">You</span>
				<span class="tab">Friends</span>
			</nav>
			<span class="grow"></span>
			<span class="tab back"><ArrowLeft aria-hidden="true" />Courses</span>
		</header>

		<ProfileHeader person={MAYA} linkFriends>
			{#snippet actions()}<PkButton icon={Pencil}>Edit profile</PkButton>{/snippet}
		</ProfileHeader>

		<section class="learn">
			<div class="bar">
				<div class="words">
					<h2 class="h2">How you learn</h2>
					<p class="hint">Applies to every course; a chat can switch it.</p>
				</div>
				<span class="grow"></span>
				<span class="from dx-label"><FlaskConical aria-hidden="true" />From the lab · Dec 2 · {RESULT.minutes} min</span>
				<PkButton icon={RotateCcw}>Retake the lab</PkButton>
			</div>

			<div class="body">
				<article class="type pk-pane">
					<div class="band" aria-hidden="true"><DotField energy={0.3} /></div>
					<TypeEmblem id={primary.id} size={76} />
					<div class="named">
						<span class="dx-label">Your learning type</span>
						<h3 class="name">{primary.name}</h3>
						<p class="motto">“{primary.motto}”</p>
					</div>
					<div class="second">
						<TypeEmblem id={secondary.id} size={34} />
						<div>
							<span class="dx-label">With a streak of</span>
							<p><strong>{secondary.name}</strong> <span class="pk-faint">· {secondary.motto}</span></p>
						</div>
					</div>
					<div class="promises">
						<span class="dx-label">Your tutor will</span>
						<ol>
							{#each primary.promises as p, i (i)}<li><span class="n">{i + 1}</span>{p}</li>{/each}
						</ol>
					</div>
					<p class="lineage dx-label">{primary.lineage}</p>
				</article>

				<section class="dials pk-pane">
					<header class="dhead">
						<h3 class="pk-h3">Your six dials</h3>
						<span class="pk-faint">Nudge any. We measure what sticks, not just what you like.</span>
					</header>
					<div class="grid">
						{#each DIALS as d (d.id)}
							{@const moving = d.id === DRAG.id}
							<div class="cell" class:drag={moving}>
								<DialRow dial={d} value={moving ? DRAG.to : RESULT.dials[d.id]} from={moving ? DRAG.from : undefined} state={moving ? 'drag' : 'rest'} does />
							</div>
						{/each}
					</div>
					<footer class="why">
						<p><span class="dx-label">Why “{dragged.name}”</span>{dragged.evidence}</p>
					</footer>
				</section>
			</div>
		</section>

		<section class="courses">
			<div class="cbar">
				<h2 class="h2">Your courses</h2>
			</div>
			<ul class="rows pk-pane">
				{#each COURSES as c, i (c.id)}
					<li>
						<span class="code dx-pixel">{c.code}</span>
						<span class="pk-soft">{c.title}</span>
						<span class="grow"></span>
						<span class="seen pk-faint">{#if SEEN[i] === 'Friends'}<Users aria-hidden="true" />{:else}<Lock aria-hidden="true" />{/if}{SEEN[i]}</span>
					</li>
				{/each}
			</ul>
		</section>
	</main>
</PkFrame>

<style>
	/* account/AccountPage.svelte */
	.people {
		max-inline-size: 1180px;
		margin-inline: auto;
		padding: 16px 40px 0;
		display: grid;
		align-content: start;
		gap: 22px;
	}
	.top {
		display: flex;
		align-items: center;
		gap: 22px;
		min-block-size: 48px;
	}
	.mark {
		display: inline-flex;
		line-height: 1;
	}
	.tabs {
		display: flex;
		gap: 2px;
	}
	.tab {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		block-size: 32px;
		padding: 0 12px;
		border: 1px solid transparent;
		border-radius: var(--dx-r);
		color: var(--dx-ink-3);
		font: 400 12px / 1 var(--dx-mono);
	}
	.tab.on {
		color: var(--dx-ink);
		border-color: var(--dx-line-2);
	}
	.back :global(svg) {
		inline-size: 14px;
		block-size: 14px;
	}
	.grow {
		flex: 1;
	}

	/* routes/profile: section bars */
	.h2 {
		margin: 0;
		font: 400 20px / 1.2 var(--dx-pixel);
	}
	.hint {
		margin: 0;
		color: var(--dx-ink-3);
		font-size: 13.5px;
	}

	.learn {
		display: grid;
		gap: 14px;
	}
	.bar {
		display: flex;
		align-items: flex-end;
		gap: 16px;
	}
	.words {
		display: grid;
		gap: 4px;
	}
	.from {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding-block-end: 8px;
	}
	.from :global(svg) {
		inline-size: 13px;
		block-size: 13px;
	}
	.body {
		display: grid;
		grid-template-columns: 372px minmax(0, 1fr);
		gap: var(--dx-gap);
	}

	/* the type card */
	.type {
		overflow: hidden;
		display: flex;
		flex-direction: column;
		gap: 16px;
		padding: 24px 24px 20px;
	}
	.band {
		position: absolute;
		inset: 0 0 auto;
		block-size: 130px;
		opacity: 0.7;
		pointer-events: none;
		mask-image: linear-gradient(to bottom, black, transparent);
	}
	.type > :not(.band) {
		position: relative;
	}
	.named {
		display: grid;
		gap: 4px;
	}
	.name {
		margin: 2px 0 0;
		font: 600 30px / 1.1 var(--pk-ui);
		letter-spacing: -0.02em;
	}
	.motto {
		margin: 0;
		color: var(--dx-ink-2);
		font-size: 17px;
		font-style: italic;
	}
	.second {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 10px 12px;
		border: 1px solid var(--dx-line);
		background: var(--dx-sunk);
	}
	.second p {
		margin: 0;
		font-size: 13.5px;
		line-height: 1.4;
	}
	.second strong {
		font-weight: 600;
	}
	.promises {
		display: grid;
		gap: 8px;
	}
	.promises ol {
		display: grid;
		gap: 8px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.promises li {
		display: flex;
		gap: 10px;
		font-size: 14px;
		line-height: 1.45;
	}
	.n {
		flex: none;
		display: inline-grid;
		place-items: center;
		inline-size: 20px;
		block-size: 20px;
		border: 1px solid var(--dx-line-2);
		border-radius: 4px;
		color: var(--dx-ink-3);
		font: 400 11px / 1 var(--dx-mono);
	}
	.lineage {
		margin: auto 0 0;
		padding-block-start: 12px;
		border-block-start: 1px solid var(--dx-line);
	}

	/* the dials */
	.dials {
		display: grid;
		grid-template-rows: auto 1fr auto;
		gap: 18px;
		padding: 22px 24px 18px;
	}
	.dhead {
		display: flex;
		align-items: baseline;
		gap: 14px;
	}
	.dhead .pk-faint {
		font-size: 13.5px;
	}
	.grid {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 4px 20px;
		align-content: start;
	}
	.cell {
		padding: 10px 14px 12px;
		border: 1px solid transparent;
	}
	.cell.drag {
		border-color: var(--dx-line-2);
		background: var(--dx-sunk);
	}
	.why {
		display: grid;
		gap: 4px;
		padding-block-start: 14px;
		border-block-start: 1px solid var(--dx-line);
	}
	.why p {
		margin: 0;
		font-size: 13.5px;
		line-height: 1.45;
	}
	.why .dx-label {
		margin-inline-end: 10px;
	}

	/* your courses, running on under the fold */
	.courses {
		display: grid;
		gap: 14px;
	}
	.cbar {
		display: grid;
		gap: 4px;
	}
	.rows {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.rows li {
		display: flex;
		align-items: center;
		gap: 18px;
		padding: 14px 16px;
	}
	.rows li + li {
		border-block-start: 1px solid var(--dx-line);
	}
	.code {
		min-inline-size: 96px;
		font-size: 16px;
	}
	.seen {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font-size: 13px;
	}
	.seen :global(svg) {
		inline-size: 14px;
		block-size: 14px;
	}
</style>
