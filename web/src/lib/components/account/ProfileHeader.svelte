<script lang="ts">
	import type { Snippet } from 'svelte';
	import Face from './Face.svelte';

	/**
	 * The top of a profile: the face, the name, school · major and the friends count (a link to /friends on your own
	 * profile; none for a profile kept on this computer, `friends: null`). `children` takes the place of the words (the
	 * edit form on yours) and `face` the face (the photo slot); `actions` sits at the far end.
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
	{#if face}{@render face()}{:else}<Face {person} size={104} />{/if}
	<div class="who">
		{#if children}
			{@render children()}
		{:else}
			<h1 class="dx-title">{person.name}</h1>
			{#if where}<p class="dx-soft">{where}</p>{/if}
			{#if person.friends != null}
				<p class="dx-faint">
					{#if linkFriends}<a class="count" href="/friends">{friendsWords}</a>{:else}{friendsWords}{/if}
				</p>
			{/if}
		{/if}
	</div>
	<span class="grow"></span>
	{#if actions}<div class="acts">{@render actions()}</div>{/if}
</header>

<style>
	.head {
		display: flex;
		align-items: center;
		gap: 28px;
		padding-block: 8px;
	}
	.who {
		display: grid;
		gap: 6px;
		min-inline-size: 0;
	}
	.who h1 {
		margin: 0;
	}
	.who p {
		margin: 0;
		font-size: 15.5px;
	}
	.count {
		color: inherit;
		text-decoration: underline dotted;
		text-underline-offset: 0.25em;
	}
	.count:hover {
		color: var(--dx-ink);
	}
	.grow {
		flex: 1;
	}
	.acts {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	@media (max-width: 640px) {
		.head {
			flex-wrap: wrap;
			gap: 16px;
		}
		.grow {
			display: none;
		}
	}
</style>
