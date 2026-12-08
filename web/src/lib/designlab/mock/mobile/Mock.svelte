<script lang="ts">
	import Phone from '../picked/Phone.svelte';
	import CourseA from './CourseA.svelte';
	import CourseB from './CourseB.svelte';
	import CourseC from './CourseC.svelte';
	import ReviewA from './ReviewA.svelte';
	import ReviewB from './ReviewB.svelte';
	import ReviewC from './ReviewC.svelte';
	import Stage from './Stage.svelte';
	import TodayCourse from './TodayCourse.svelte';
	import TodayDock from './TodayDock.svelte';
	import TodayReviewPhone from './TodayReviewPhone.svelte';
	import TutorA from './TutorA.svelte';
	import TutorB from './TutorB.svelte';
	import TutorC from './TutorC.svelte';

	/** The 'On the phone' section (q40–q42): 1–3 phones per screen, today's at 390px or the option's steps. */
	let { q = '', k = '' }: { q?: string; k?: string } = $props();
</script>

<Stage today={k === 'today'}>
	{#if q === 'q40'}
		{#if k === 'today'}
			<Phone label="The Map, nav as a bottom tab bar"><TodayCourse /></Phone>
		{:else if k === 'A'}
			<Phone label="Just today and Begin"><CourseA /></Phone>
			<Phone label="More, pulled up"><CourseA more /></Phone>
		{:else if k === 'B'}
			<Phone label="The Today tab"><CourseB /></Phone>
		{:else if k === 'C'}
			<Phone label="The map as a list"><CourseC /></Phone>
		{/if}
	{:else if q === 'q41'}
		{#if k === 'today'}
			<Phone label="Before the answer"><TodayReviewPhone /></Phone>
			<Phone label="After the answer"><TodayReviewPhone revealed /></Phone>
		{:else if k === 'A'}
			<Phone label="Tap to show the answer"><ReviewA /></Phone>
			<Phone label="Swipe left Again, right Good"><ReviewA step="shown" /></Phone>
			<Phone label="Swiped right: Good"><ReviewA step="swipe" /></Phone>
		{:else if k === 'B'}
			<Phone label="The card, the button under your thumb"><ReviewB /></Phone>
			<Phone label="Again or Good"><ReviewB revealed /></Phone>
		{:else if k === 'C'}
			<Phone label="After the answer: how sure, 1–10"><ReviewC /></Phone>
			<Phone label="Let go: the card slides away"><ReviewC step="away" /></Phone>
		{/if}
	{:else if q === 'q42'}
		{#if k === 'today'}
			<Phone label="The dock icon in the top bar"><TodayCourse tap /></Phone>
			<Phone label="The dock, full screen"><TodayDock /></Phone>
		{:else if k === 'A'}
			<Phone label="Hold to talk beside the field"><TutorA /></Phone>
			<Phone label="Holding: speak, let go to send"><TutorA holding /></Phone>
		{:else if k === 'B'}
			<Phone label="Pulled up halfway"><TutorB /></Phone>
			<Phone label="Pulled all the way"><TutorB full /></Phone>
		{:else if k === 'C'}
			<Phone label="Replies as chips"><TutorC /></Phone>
			<Phone label="One tap later"><TutorC after /></Phone>
		{/if}
	{/if}
</Stage>
