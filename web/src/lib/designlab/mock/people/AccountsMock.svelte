<script lang="ts">
	import TodayHome from '../home/TodayHome.svelte';
	import SignIn from './accounts/SignIn.svelte';
	import Profile from './accounts/Profile.svelte';
	import Friends from './accounts/Friends.svelte';
	import CourseFriends from './accounts/CourseFriends.svelte';

	/**
	 * q14 sign in, q15 profile, q16 friends. CRAM has no accounts, profiles or friends, so every "today" is the
	 * place they would go: Home, opening straight on your courses.
	 */
	let { q, k }: { q: string; k: string } = $props();
</script>

{#if k === 'today'}
	<TodayHome />
{:else if q === 'q14'}
	<SignIn {k} />
{:else if q === 'q15'}
	<Profile {k} />
{:else if k === 'C'}
	<CourseFriends />
{:else}
	<Friends k={k === 'B' ? 'B' : 'A'} />
{/if}
