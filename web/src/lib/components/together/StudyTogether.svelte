<script lang="ts">
	import Users from '@lucide/svelte/icons/users';
	import Button from '#lib/dx/Button.svelte';
	import Sheet from '#lib/dx/Sheet.svelte';
	import Invite from './Invite.svelte';
	import StartRoom from './StartRoom.svelte';
	import { together } from './room.svelte.ts';

	/**
	 * "Study together" on the review screen: starts a room on this course and shows the invite. Hidden while in a room
	 * (the room bar takes over).
	 */
	let { courseId }: { courseId: string } = $props();

	$effect(() => together.ensure());
	let open = $state(false);
	const invite = $derived(together.host ? together.state?.invite : null);
	// Start the room swaps the sheet's contents: focus moves to its button, so Esc still closes the sheet only
	let done = $state<HTMLElement>();
	$effect(() => done?.querySelector('button')?.focus());
</script>

{#if !together.active}
	<span class="together"><Button variant="quiet" onclick={() => (open = true)}>{#snippet icon()}<Users />{/snippet}Study together</Button></span>
{/if}
{#if open}
	<Sheet
		title={invite ? 'Your room is open' : 'Study together'}
		about={invite ? 'Send your friend one of these. You both review your own cards, with one timer.' : 'A room on this computer: one timer for both of you, each other’s progress, and a chat strip. Your friend joins from their own CRAM.'}
		onclose={() => (open = false)}
		width={560}
	>
		{#if invite && together.active}
			<Invite {invite} />
			<p class="done" bind:this={done}><Button variant="primary" onclick={() => (open = false)}>Back to the cards</Button></p>
		{:else}
			<StartRoom {courseId} />
			<p class="dx-hint">Got an invite instead? <a class="dx-link" href="/together?join=1">Join a friend</a>.</p>
		{/if}
	</Sheet>
{/if}

<style>
	.together {
		margin-inline-start: auto;
	}
	.done {
		margin: 16px 0 0;
	}
</style>
