<script lang="ts">
	import TodayShell from '../TodayShell.svelte';
	import PkCourseShell from '../people/sharing/PkCourseShell.svelte';
	import TodayPlan from './TodayPlan.svelte';
	import PlanCalendar from './PlanCalendar.svelte';
	import PlanTimeline from './PlanTimeline.svelte';
	import PlanWeek from './PlanWeek.svelte';
	import TodayQuizzes from './TodayQuizzes.svelte';
	import QuizCards from './QuizCards.svelte';
	import QuizTable from './QuizTable.svelte';
	import QuizUpNext from './QuizUpNext.svelte';
	import TodayResults from './TodayResults.svelte';
	import ResultsRows from './ResultsRows.svelte';
	import ResultsCalibration from './ResultsCalibration.svelte';
	import ResultsTutor from './ResultsTutor.svelte';

	/** Plan and quizzes (q24 plan, q25 quizzes list, q26 quiz results): MATH 251, Exam 2 on Dec 20, 12 days out. */
	let { q = '', k = '' }: { q?: string; k?: string } = $props();
	const active = $derived(q === 'q24' ? 'plan' : 'quizzes');
</script>

{#if q === 'q26'}
	{#if k === 'A'}<ResultsRows />{:else if k === 'B'}<ResultsCalibration />{:else if k === 'C'}<ResultsTutor />{:else}<TodayResults />{/if}
{:else if k === 'today'}
	<TodayShell {active}>
		{#if q === 'q24'}<TodayPlan />{:else}<TodayQuizzes />{/if}
	</TodayShell>
{:else}
	<PkCourseShell {active}>
		{#if q === 'q24'}
			{#if k === 'A'}<PlanCalendar />{:else if k === 'B'}<PlanTimeline />{:else}<PlanWeek />{/if}
		{:else if k === 'A'}
			<QuizCards />
		{:else if k === 'B'}
			<QuizTable />
		{:else}
			<QuizUpNext />
		{/if}
	</PkCourseShell>
{/if}
