<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import Lock from '@lucide/svelte/icons/lock';
	import Send from '@lucide/svelte/icons/send';
	import UserCheck from '@lucide/svelte/icons/user-check';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import PkFrame from '../../picked/PkFrame.svelte';
	import PkButton from '../../picked/PkButton.svelte';
	import { FRIENDS, MARCUS_COURSES, ME, MY_COURSES } from '../people.ts';

	/**
	 * q17 B: sharing from a friend's profile. Marcus's profile (header, his courses) with “Send a course” pressed: it
	 * opens your courses to pick from (MATH 251 picked, the one he studies too), an optional note, then Send.
	 */
	const marcus = FRIENDS.find((f) => f.id === 'marcus')!;
	const PICKED = 'MATH 251';
	const TONES = ['var(--dx-a1)', 'var(--dx-a2)', 'var(--dx-a3)', 'var(--dx-accent)'];
</script>

<PkFrame>
	<div class="page">
		<header class="bar pk-pane">
			<span class="pk-word">cram<span class="bang">!</span></span>
			<nav class="places">
				<span>Courses</span>
				<span class="on">Friends</span>
			</nav>
			<span class="grow"></span>
			<span class="pk-avatar" style:--tone={ME.tone}>{ME.initials}</span>
		</header>

		<main class="body">
			<span class="back pk-soft"><ChevronLeft />Friends</span>
			<section class="profile">
				<span class="pk-avatar big" style:--tone={marcus.tone}>{marcus.initials}</span>
				<div class="who">
					<h1 class="pk-title">{marcus.name}</h1>
					<p class="pk-soft">{marcus.major} · {marcus.school}</p>
					<p class="pk-faint">9 friends · studying {marcus.studying} · {marcus.streak}-day streak</p>
				</div>
				<div class="actions">
					<PkButton icon={UserCheck}>Friends</PkButton>
					<span class="anchor">
						<PkButton variant="primary" state="pressed" icon={Send}>Send a course</PkButton>
						<div class="picker pk-raised">
							<div class="ph">
								<h2 class="pk-h3">Send Marcus one of your courses</h2>
								<p class="pk-faint">He gets his own copy and starts fresh.</p>
							</div>
							<ul>
								{#each MY_COURSES as c (c.code)}
									{@const on = c.code === PICKED}
									<li class:on>
										<span class="radio">{#if on}<Check />{/if}</span>
										<span class="course">
											<span class="code">{c.code}{#if c.visibility === 'private'}<Lock />{/if}</span>
											<span class="pk-faint">{c.title} · {c.units} units</span>
										</span>
										{#if c.code === marcus.studying}<span class="pk-chip" style:--tone="var(--dx-accent)">He studies this too</span>{/if}
									</li>
								{/each}
							</ul>
							<div class="pk-input note">Add a note, if you like</div>
							<div class="go">
								<PkButton variant="quiet">Cancel</PkButton>
								<PkButton variant="primary" icon={Send}>Send {PICKED}</PkButton>
							</div>
						</div>
					</span>
				</div>
			</section>

			<section class="courses">
				<h2 class="pk-h2">His courses</h2>
				<div class="grid">
					{#each MARCUS_COURSES as c, i (c.code)}
						<article class="card pk-pane" style:--tone={TONES[i % TONES.length]}>
							<span class="pk-dot"></span>
							<h3 class="pk-h3">{c.code}</h3>
							<p class="pk-soft">{c.title}</p>
							<p class="pk-faint">{c.units} units</p>
						</article>
					{/each}
				</div>
			</section>
		</main>
	</div>
</PkFrame>

<style>
	.page {
		block-size: 100%;
		display: grid;
		grid-template-rows: 56px minmax(0, 1fr);
		gap: 6px;
		padding: 6px;
	}
	.bar {
		display: flex;
		align-items: center;
		gap: 28px;
		padding: 0 14px 0 16px;
	}
	.places {
		display: flex;
		gap: 4px;
	}
	.places span {
		padding: 6px 14px;
		border-radius: 999px;
		color: var(--dx-ink-2);
		font-size: 14px;
	}
	.places .on {
		background: color-mix(in oklch, var(--dx-accent) 16%, transparent);
		color: var(--dx-ink);
		font-weight: 600;
	}
	.grow {
		flex: 1;
	}
	.body {
		inline-size: 1080px;
		margin-inline: auto;
		padding-block-start: 28px;
		display: grid;
		align-content: start;
		gap: 40px;
	}
	.back {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		font-size: 14px;
		margin-block-end: -24px;
	}
	.back :global(svg) {
		inline-size: 16px;
		block-size: 16px;
	}
	.profile {
		display: flex;
		align-items: center;
		gap: 24px;
	}
	.big {
		inline-size: 96px;
		block-size: 96px;
		font-size: 32px;
	}
	.who {
		flex: 1;
		display: grid;
		gap: 4px;
	}
	.who p {
		margin: 0;
	}
	.actions {
		display: flex;
		align-items: center;
		gap: 10px;
		align-self: start;
		padding-block-start: 14px;
	}
	.anchor {
		position: relative;
	}
	.picker {
		position: absolute;
		z-index: 4;
		inset-block-start: calc(100% + 10px);
		inset-inline-end: 0;
		inline-size: 440px;
		display: grid;
		gap: 14px;
		padding: 20px;
	}
	.ph {
		display: grid;
		gap: 2px;
	}
	.ph p {
		margin: 0;
		font-size: 13.5px;
	}
	ul {
		display: grid;
		gap: 6px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 10px 14px 10px 10px;
		border: 1px solid var(--dx-line);
		border-radius: 12px;
	}
	li.on {
		border-color: var(--dx-accent);
		background: color-mix(in oklch, var(--dx-accent) 12%, transparent);
	}
	.radio {
		display: inline-grid;
		place-items: center;
		inline-size: 22px;
		block-size: 22px;
		flex: none;
		border: 1.5px solid var(--dx-line-3);
		border-radius: 999px;
	}
	.on .radio {
		border-color: var(--dx-accent);
		background: var(--dx-accent);
		color: var(--dx-ground);
	}
	.radio :global(svg) {
		inline-size: 13px;
		block-size: 13px;
		stroke-width: 3;
	}
	.course {
		flex: 1;
		display: grid;
		min-inline-size: 0;
		font-size: 13px;
	}
	.code {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font: 600 15px / 1.3 var(--pk-ui);
		color: var(--dx-ink);
	}
	.code :global(svg) {
		inline-size: 13px;
		block-size: 13px;
		color: var(--dx-ink-3);
	}
	.note {
		min-block-size: 40px;
	}
	.go {
		display: flex;
		justify-content: flex-end;
		gap: 8px;
	}
	.courses {
		display: grid;
		gap: 16px;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 12px;
		max-inline-size: 600px;
	}
	.card {
		display: grid;
		gap: 4px;
		padding: 18px;
	}
	.card p {
		margin: 0;
		font-size: 13.5px;
	}
	.card .pk-dot {
		margin-block-end: 8px;
	}
</style>
