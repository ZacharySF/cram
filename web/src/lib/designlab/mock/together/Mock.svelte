<script lang="ts">
	import TodayShell from '../TodayShell.svelte';
	import PkCourseShell from '../people/sharing/PkCourseShell.svelte';
	import TodayImportEmpty from './TodayImportEmpty.svelte';
	import FacesMap from './FacesMap.svelte';
	import StudyRoom from './StudyRoom.svelte';
	import QuizDuel from './QuizDuel.svelte';
	import Library from './Library.svelte';
	import SearchCourses from './SearchCourses.svelte';
	import PopularHome from './PopularHome.svelte';

	/**
	 * Studying together. q38 (friends live): today = the course shell and map with no presence; A faces on the map,
	 * B a study room, C a quiz duel. q39 (others' courses): today = /import without a share link; A library grid,
	 * B search first, C popular on home.
	 */
	let { q = '', k = '' }: { q?: string; k?: string } = $props();
</script>

{#if q === 'q38'}
	{#if k === 'today'}
		<TodayShell />
	{:else if k === 'A'}
		<PkCourseShell><FacesMap /></PkCourseShell>
	{:else if k === 'B'}
		<PkCourseShell active="review"><StudyRoom /></PkCourseShell>
	{:else if k === 'C'}
		<PkCourseShell active="quizzes"><QuizDuel /></PkCourseShell>
	{/if}
{:else if q === 'q39'}
	{#if k === 'today'}
		<TodayImportEmpty />
	{:else if k === 'A'}
		<Library />
	{:else if k === 'B'}
		<SearchCourses />
	{:else if k === 'C'}
		<PopularHome />
	{/if}
{/if}
