<script lang="ts">
	import Bell from '@lucide/svelte/icons/bell';
	import Layers from '@lucide/svelte/icons/layers';
	import CalendarClock from '@lucide/svelte/icons/calendar-clock';
	import PkButton from '../picked/PkButton.svelte';
	import Face from '../people/accounts/Face.svelte';
	import { FRIENDS, SHARED } from '../people/people.ts';
	import { COURSES } from '../data.ts';
	import PkHome from './PkHome.svelte';

	/**
	 * q34 A: a bell in Home's top row with a dot, open on a short inbox of three: cards due, a friend shared a course,
	 * an exam in 2 days. MATH 251's exam is moved to Dec 10 here so the panes agree with the inbox.
	 */
	const courses = COURSES.map((c) => (c.id === 'm251' ? { ...c, exam: 'Exam 2 · Dec 10', daysLeft: 2 } : c));
	const priya = FRIENDS.find((f) => f.id === SHARED.from)!;
</script>

<PkHome {courses}>
	{#snippet top()}
		<span class="bell">
			<span class="icon"><Bell /><i></i></span>
			<div class="inbox pk-raised" role="dialog" aria-label="Inbox">
				<header>
					<h2 class="pk-h3">Inbox</h2>
					<span class="pk-faint">3 new</span>
				</header>
				<ul>
					<li>
						<span class="glyph"><Layers /></span>
						<span class="what">
							<strong>38 cards due in MATH 251</strong>
							<span class="pk-soft">About 20 minutes</span>
						</span>
						<PkButton variant="primary" size="sm">Begin</PkButton>
					</li>
					<li>
						<Face p={priya} size={34} />
						<span class="what">
							<strong>Priya shared {SHARED.code} with you</strong>
							<span class="pk-soft">{SHARED.title} · 2 hours ago</span>
						</span>
						<PkButton size="sm">Open</PkButton>
					</li>
					<li>
						<span class="glyph warm"><CalendarClock /></span>
						<span class="what">
							<strong>MATH 251 exam in 2 days</strong>
							<span class="pk-soft">Exam 2 · Thursday, Dec 10</span>
						</span>
						<PkButton size="sm">Plan</PkButton>
					</li>
				</ul>
			</div>
		</span>
	{/snippet}
</PkHome>

<style>
	.bell {
		position: relative;
		display: inline-flex;
	}
	.icon {
		position: relative;
		display: inline-grid;
		place-items: center;
		inline-size: 34px;
		block-size: 34px;
		border-radius: 999px;
		background: var(--dx-line);
		color: var(--dx-ink);
	}
	.icon :global(svg) {
		inline-size: 18px;
		block-size: 18px;
	}
	.icon i {
		position: absolute;
		inset-block-start: 6px;
		inset-inline-end: 7px;
		inline-size: 8px;
		block-size: 8px;
		border-radius: 999px;
		background: var(--dx-accent);
		box-shadow: 0 0 0 2px var(--dx-ground);
	}
	.inbox {
		position: absolute;
		z-index: 3;
		inset-block-start: 44px;
		inset-inline-end: -12px;
		inline-size: 400px;
		display: grid;
	}
	header {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		padding: 16px 18px 12px;
		border-block-end: 1px solid var(--dx-line);
		font-size: 13px;
	}
	ul {
		list-style: none;
		margin: 0;
		padding: 4px 0;
	}
	li {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 12px 18px;
	}
	li + li {
		border-block-start: 1px solid var(--dx-line);
	}
	.glyph {
		display: inline-grid;
		place-items: center;
		inline-size: 34px;
		block-size: 34px;
		flex: none;
		border-radius: 999px;
		background: color-mix(in oklch, var(--dx-accent) 18%, transparent);
		color: var(--dx-accent-ink);
	}
	.glyph.warm {
		background: color-mix(in oklch, var(--dx-a2) 18%, transparent);
		color: var(--dx-a2);
	}
	.glyph :global(svg) {
		inline-size: 16px;
		block-size: 16px;
	}
	.what {
		flex: 1;
		min-inline-size: 0;
		display: grid;
		gap: 1px;
		font-size: 13px;
		line-height: 1.35;
	}
	strong {
		font-size: 14px;
		font-weight: 600;
	}
</style>
