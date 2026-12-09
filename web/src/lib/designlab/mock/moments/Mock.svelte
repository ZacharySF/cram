<script lang="ts">
	import TodayHome from '../home/TodayHome.svelte';
	import TodayCreate from '../create/flow/TodayCreate.svelte';
	import BellInbox from './BellInbox.svelte';
	import LockDigest from './LockDigest.svelte';
	import PkHome from './PkHome.svelte';
	import TodayEmpty from './TodayEmpty.svelte';
	import EmptyTrio from './EmptyTrio.svelte';
	import TodayOmpOff from './TodayOmpOff.svelte';
	import OmpOff from './OmpOff.svelte';
	import CoachMarks from './CoachMarks.svelte';
	import Slides from './Slides.svelte';
	import NoTour from './NoTour.svelte';

	/** Moments (q34 reminders, q35 empty states, q36 omp not connected, q37 first-run tour): one screen per letter. */
	let { q, k }: { q: string; k: string } = $props();
</script>

{#if q === 'q34'}
	{#if k === 'A'}<BellInbox />{:else if k === 'B'}<LockDigest />{:else if k === 'C'}<PkHome today />{:else}<TodayHome />{/if}
{:else if q === 'q35'}
	{#if k === 'A' || k === 'B' || k === 'C'}<EmptyTrio {k} />{:else}<TodayEmpty />{/if}
{:else if q === 'q36'}
	{#if k === 'A' || k === 'B' || k === 'C'}<OmpOff {k} />{:else}<TodayOmpOff />{/if}
{:else if q === 'q37'}
	{#if k === 'A'}<CoachMarks />{:else if k === 'B'}<Slides />{:else if k === 'C'}<NoTour />{:else}<TodayCreate where="first" />{/if}
{/if}
