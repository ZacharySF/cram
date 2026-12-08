<script lang="ts">
	import TodayShareSheet from './sharing/TodayShareSheet.svelte';
	import ShareFriends from './sharing/ShareFriends.svelte';
	import SendFromProfile from './sharing/SendFromProfile.svelte';
	import InPerson from './sharing/InPerson.svelte';
	import TodayImport from './sharing/TodayImport.svelte';
	import MakeItYours from './sharing/MakeItYours.svelte';
	import ProbeOverMap from './sharing/ProbeOverMap.svelte';
	import ProbeChat from './sharing/ProbeChat.svelte';
	import TakeOrTailor from './sharing/TakeOrTailor.svelte';
	import TodaySettings from './sharing/TodaySettings.svelte';
	import PrivacyToggle from './sharing/PrivacyToggle.svelte';
	import PrivacyThree from './sharing/PrivacyThree.svelte';
	import PublishButton from './sharing/PublishButton.svelte';

	/** q17 (sharing a course), q18 (a course shared with you) and q19 (keeping a course private), per letter. */
	let { q, k }: { q: string; k: string } = $props();
</script>

{#if q === 'q17'}
	{#if k === 'A'}<ShareFriends />{:else if k === 'B'}<SendFromProfile />{:else if k === 'C'}<InPerson />{:else if k === 'D'}<ShareFriends prebake />{:else}<TodayShareSheet />{/if}
{:else if q === 'q18'}
	{#if k === 'A'}<MakeItYours />{:else if k === 'B'}<ProbeOverMap />{:else if k === 'C'}<ProbeChat />{:else if k === 'D'}<TakeOrTailor />{:else}<TodayImport />{/if}
{:else if q === 'q19'}
	{#if k === 'A'}<PrivacyToggle />{:else if k === 'B'}<PrivacyThree />{:else if k === 'C'}<PublishButton />{:else}<TodaySettings />{/if}
{/if}
