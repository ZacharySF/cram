<script lang="ts">
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import Search from '@lucide/svelte/icons/search';
	import MessagesSquare from '@lucide/svelte/icons/messages-square';
	import PkFrame from '../picked/PkFrame.svelte';
	import PkButton from '../picked/PkButton.svelte';
	import { COURSE } from '../data.ts';
	import Logo from './Logo.svelte';

	/** One q43 mark four ways: large, in the course top bar, on the sign-in page, and as an app icon. */
	let { k }: { k: string } = $props();
</script>

<PkFrame>
	<div class="board">
		<section class="hero pk-pane">
			<span class="pk-label tag">The mark</span>
			<Logo {k} size={96} />
		</section>

		<section class="bar-wrap">
			<span class="pk-label">In the course top bar</span>
			<header class="bar pk-pane">
				<Logo {k} size={22} />
				<span class="course">{COURSE.code}<ChevronDown /></span>
				<span class="meta"><span class="pk-label">Exam</span><span>{COURSE.exam} · {COURSE.daysLeft} days</span></span>
				<span class="grow"></span>
				<span class="icon"><Search /></span>
				<span class="icon"><MessagesSquare /></span>
				<PkButton variant="primary">Begin review · {COURSE.due} due</PkButton>
			</header>
		</section>

		<section class="signin pk-pane">
			<span class="pk-label tag">On the sign-in page</span>
			<div class="card">
				<Logo {k} size={40} />
				<p class="pk-soft">Sign in to keep learning.</p>
				<span class="pk-input filled">you@tamu.edu</span>
				<PkButton variant="primary" wide>Continue</PkButton>
			</div>
		</section>

		<section class="app pk-pane">
			<span class="pk-label tag">As an app icon</span>
			<div class="icons">
				{#each [168, 96, 56] as s (s)}
					<div class="tile" style="--t: {s}px">
						{#if k === 'C'}
							<Logo {k} size={s / 1.5} />
						{:else}
							<Logo {k} size={s * (k === 'B' ? 0.17 : 0.24)} />
						{/if}
					</div>
				{/each}
			</div>
		</section>
	</div>
</PkFrame>

<style>
	.board {
		block-size: 100%;
		display: grid;
		grid-template-columns: 1fr 1fr;
		grid-template-rows: 1fr auto 1.1fr;
		gap: 24px;
		padding: 40px 56px;
	}
	.tag {
		position: absolute;
		inset-block-start: 18px;
		inset-inline-start: 22px;
	}
	.hero {
		grid-column: 1 / -1;
		display: grid;
		place-items: center;
	}
	.bar-wrap {
		grid-column: 1 / -1;
		display: grid;
		gap: 10px;
	}
	.bar {
		display: flex;
		align-items: center;
		gap: 20px;
		block-size: 56px;
		padding: 0 10px 0 16px;
	}
	.course {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding-inline-start: 18px;
		border-inline-start: 1px solid var(--dx-line);
		font: 600 17px / 1 var(--pk-ui);
	}
	.course :global(svg) {
		inline-size: 15px;
		color: var(--dx-ink-3);
	}
	.meta {
		display: grid;
		font-size: 13.5px;
		line-height: 1.25;
	}
	.grow {
		flex: 1;
	}
	.icon {
		display: inline-grid;
		place-items: center;
		inline-size: 32px;
		color: var(--dx-ink-2);
	}
	.icon :global(svg) {
		inline-size: 17px;
	}
	.signin,
	.app {
		display: grid;
		place-items: center;
	}
	.card {
		display: grid;
		justify-items: center;
		gap: 14px;
		inline-size: 320px;
	}
	.card p {
		margin: 0 0 6px;
	}
	.card .pk-input {
		inline-size: 100%;
	}
	.card :global(button),
	.card > :global(*:last-child) {
		inline-size: 100%;
	}
	.icons {
		display: flex;
		align-items: end;
		gap: 36px;
	}
	.tile {
		display: grid;
		place-items: center;
		inline-size: var(--t);
		block-size: var(--t);
		border-radius: 22%;
		overflow: hidden;
		background: var(--dx-pane-solid);
		border: 1px solid var(--dx-line-2);
		box-shadow: 0 10px 30px rgb(0 0 0 / 0.35);
	}
	.tile :global(.mono) {
		border-radius: 0;
	}
</style>
