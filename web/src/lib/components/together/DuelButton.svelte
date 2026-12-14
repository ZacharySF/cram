<script lang="ts">
	import Swords from '@lucide/svelte/icons/swords';
	import { goto } from '$app/navigation';
	import Button from '#lib/dx/Button.svelte';

	/** "Duel a friend" on a course's quizzes: the room page, ready to start a room (or a duel) on this course. */
	let { courseId }: { courseId: string } = $props();
</script>

<Button variant="quiet" onclick={() => goto(`/together?duel=${encodeURIComponent(courseId)}`)}>{#snippet icon()}<Swords />{/snippet}Duel a friend</Button>
