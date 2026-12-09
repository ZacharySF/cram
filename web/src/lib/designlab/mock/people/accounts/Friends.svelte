<script lang="ts">
	import Flame from '@lucide/svelte/icons/flame';
	import Link from '@lucide/svelte/icons/link';
	import Mail from '@lucide/svelte/icons/mail';
	import Plus from '@lucide/svelte/icons/plus';
	import Import from '@lucide/svelte/icons/import';
	import UserPlus from '@lucide/svelte/icons/user-plus';
	import PkFrame from '../../picked/PkFrame.svelte';
	import PkButton from '../../picked/PkButton.svelte';
	import { COURSES } from '../../data.ts';
	import { FRIENDS, REQUESTS } from '../people.ts';
	import { MARCUS, firstName } from './accounts.ts';
	import Face from './Face.svelte';
	import PkHomePane from './PkHomePane.svelte';
	import PkTop from './PkTop.svelte';

	/**
	 * q16 A and B. A: a Friends page, adding by email or invite link on top, the waiting request, then each friend
	 * with what they study now and their streak. B: home with a row of friends' faces above the courses (Marcus's
	 * face as it is pointed at, opening his profile) and "Add friend" ending the row.
	 */
	let { k }: { k: 'A' | 'B' } = $props();
	const MARKS: Record<string, string[]> = { m251: ['shared'], e214: ['from Priya'] };
</script>

<PkFrame>
	<div class="page">
		{#if k === 'A'}
			<PkTop on="friends" />
			<h1 class="pk-title">Friends</h1>

			<section class="add pk-pane">
				<h2 class="pk-h3">Add a friend</h2>
				<div class="add-row">
					<span class="pk-input grow"><Mail aria-hidden="true" />Their email</span>
					<PkButton>Send invite</PkButton>
					<span class="or pk-faint">or</span>
					<PkButton icon={Link}>Copy invite link</PkButton>
				</div>
			</section>

			<section class="block">
				<h2 class="pk-label">Waiting for you · {REQUESTS.length}</h2>
				<div class="list pk-pane">
					{#each REQUESTS as p (p.id)}
						<div class="row">
							<Face {p} size={44} />
							<div class="who">
								<span class="name">{p.name}</span>
								<span class="pk-faint">{p.school} · {p.major}</span>
							</div>
							<span class="pk-soft ask">wants to be friends</span>
							<span class="acts">
								<PkButton variant="primary">Accept</PkButton>
								<PkButton variant="quiet">Ignore</PkButton>
							</span>
						</div>
					{/each}
				</div>
			</section>

			<section class="block">
				<h2 class="pk-label">Your friends · {FRIENDS.length}</h2>
				<div class="list pk-pane">
					{#each FRIENDS as p (p.id)}
						<div class="row">
							<Face {p} size={44} />
							<div class="who">
								<span class="name">{p.name}</span>
								<span class="pk-faint">{p.school} · {p.major}</span>
							</div>
							<span class="now pk-soft">Studying <b>{p.studying}</b></span>
							<span class="streak" class:none={!p.streak}>
								{#if p.streak}<Flame aria-hidden="true" />{p.streak} days{:else}No streak{/if}
							</span>
						</div>
					{/each}
				</div>
			</section>
		{:else}
			<PkTop nav={false}>
				<PkButton variant="quiet" icon={Import}>Import</PkButton>
				<PkButton icon={Plus}>New course</PkButton>
			</PkTop>

			<section class="faces" aria-label="Friends">
				{#each FRIENDS as p (p.id)}
					<div class="person">
						<span class="tap">
							<Face {p} size={60} ring={p.id === MARCUS.id} />
							{#if p.id === MARCUS.id}<span class="tip pk-raised">Open {firstName(p)}’s profile</span>{/if}
						</span>
						<span class="first">{firstName(p)}</span>
						<span class="pk-faint sub">{p.studying}</span>
					</div>
				{/each}
				<div class="person">
					<span class="add-face"><UserPlus aria-hidden="true" /></span>
					<span class="first pk-soft">Add friend</span>
				</div>
			</section>

			<section class="courses">
				{#each COURSES as c (c.id)}<PkHomePane course={c} marks={MARKS[c.id]} />{/each}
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
		gap: 28px;
	}

	/* A */
	.add {
		display: grid;
		gap: 14px;
		padding: 22px 24px;
	}
	.add-row {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	.grow {
		flex: 1;
	}
	.add-row .pk-input {
		min-block-size: 40px;
	}
	.or {
		padding-inline: 6px;
		font-size: 13.5px;
	}
	.block {
		display: grid;
		gap: 10px;
	}
	.block .pk-label {
		margin: 0;
		font-size: 13.5px;
	}
	.list {
		display: grid;
	}
	.row {
		display: grid;
		grid-template-columns: 44px 1fr 260px 170px;
		align-items: center;
		gap: 18px;
		padding: 14px 22px;
	}
	.row + .row {
		border-block-start: 1px solid var(--dx-line);
	}
	.who {
		display: grid;
		gap: 2px;
		font-size: 13.5px;
	}
	.name {
		font: 600 15.5px / 1.3 var(--pk-ui);
	}
	.ask {
		font-size: 14px;
	}
	.acts {
		display: flex;
		gap: 6px;
		justify-content: end;
	}
	.now {
		font-size: 14px;
	}
	.now b {
		color: var(--dx-ink);
		font-weight: 600;
	}
	.streak {
		display: inline-flex;
		align-items: center;
		justify-content: end;
		gap: 6px;
		font: 500 14px / 1 var(--pk-ui);
	}
	.streak :global(svg) {
		inline-size: 16px;
		block-size: 16px;
		color: oklch(0.78 0.15 55);
	}
	.streak.none {
		color: var(--dx-ink-3);
		font-weight: 400;
	}

	/* B */
	.faces {
		display: flex;
		gap: 28px;
		padding-block: 30px 6px;
	}
	.person {
		display: grid;
		justify-items: center;
		gap: 4px;
		min-inline-size: 76px;
	}
	.tap {
		position: relative;
		display: inline-flex;
		margin-block-end: 6px;
	}
	.tip {
		position: absolute;
		inset-block-end: calc(100% + 12px);
		inset-inline-start: 50%;
		transform: translateX(-50%);
		z-index: 2;
		padding: 8px 12px;
		border-radius: 8px;
		font: 500 13px / 1 var(--pk-ui);
		white-space: nowrap;
	}
	.first {
		font: 600 14px / 1.2 var(--pk-ui);
	}
	.sub {
		font-size: 12.5px;
	}
	.add-face {
		display: grid;
		place-items: center;
		inline-size: 60px;
		block-size: 60px;
		margin-block-end: 6px;
		border: 1px dashed var(--dx-line-3);
		border-radius: 999px;
		color: var(--dx-ink-2);
	}
	.add-face :global(svg) {
		inline-size: 22px;
		block-size: 22px;
	}
	.courses {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
		gap: var(--dx-gap);
	}
</style>
