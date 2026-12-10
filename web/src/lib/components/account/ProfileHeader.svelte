<script lang="ts">
	import type { Snippet } from 'svelte';
	import DotField from '#lib/dx/DotField.svelte';
	import Face from './Face.svelte';

	/**
	 * The top of a profile: the face, the name in pixel type, school · major and the friends count (a link to /friends on
	 * your own profile; none for a profile kept on this computer, `friends: null`), over a faint dotted band. `children`
	 * takes the place of the words (the edit form on yours) and `face` the face (the photo slot); `actions` sits at the
	 * far end, under the words on a phone.
	 */
	let {
		person,
		linkFriends = false,
		children,
		face,
		actions
	}: {
		person: { name: string; picture?: string | null; school?: string | null; major?: string | null; friends?: number | null };
		linkFriends?: boolean;
		children?: Snippet;
		face?: Snippet;
		actions?: Snippet;
	} = $props();

	const where = $derived([person.school, person.major].filter(Boolean).join(' · '));
	const count = $derived(person.friends ?? 0);
	const friendsWords = $derived(`${count} ${count === 1 ? 'friend' : 'friends'}`);
</script>

<header class="head">
	<div class="band" aria-hidden="true"><DotField energy={0.12} /></div>
	{#if face}{@render face()}{:else}<Face {person} size={96} />{/if}
	<div class="who">
		{#if children}
			{@render children()}
		{:else}
			<h1 class="dx-title name">{person.name}</h1>
			{#if where}<p class="dx-soft where">{where}</p>{/if}
			{#if person.friends != null}
				<p class="count">
					{#if linkFriends}<a href="/friends">{friendsWords}</a>{:else}{friendsWords}{/if}
				</p>
			{/if}
		{/if}
	</div>
	{#if actions}<div class="acts">{@render actions()}</div>{/if}
</header>

<style>
	.head {
		position: relative;
		display: flex;
		align-items: center;
		gap: 26px;
		padding-block: 10px;
	}
	.band {
		position: absolute;
		inset: -24px -40px auto;
		block-size: 150px;
		opacity: 0.6;
		pointer-events: none;
		mask-image: linear-gradient(to right, black, transparent 70%);
	}
	.who {
		position: relative;
		flex: 1;
		display: grid;
		gap: 8px;
		min-inline-size: 0;
	}
	.name {
		margin: 0;
		font-size: 34px;
		overflow-wrap: anywhere;
	}
	.where {
		margin: 0;
		font-size: 15.5px;
	}
	.count {
		margin: 0;
		font: 400 12px / 1.4 var(--dx-mono);
		color: var(--dx-ink-3);
	}
	.count a {
		color: inherit;
		text-decoration: underline dotted;
		text-underline-offset: 0.3em;
	}
	.count a:hover {
		color: var(--dx-ink);
	}
	.acts {
		position: relative;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
	}
	@media (max-width: 640px) {
		.head {
			flex-wrap: wrap;
			gap: 16px;
		}
		.name {
			font-size: 28px;
		}
		.acts {
			flex-basis: 100%;
		}
	}
</style>
