<script lang="ts">
	import { page } from '$app/state';
	import BuildQuiet from '#lib/components/newcourse/BuildQuiet.svelte';
	import Parallax from '#lib/dx/Parallax.svelte';
	import { live } from '#lib/api/events.svelte.ts';

	/** The quiet full-screen view while omp builds a new course's map (outside the course shell: no top bar). */
	const store = $derived(live.course(page.params.id ?? ''));
</script>

<Parallax />
<BuildQuiet {store} />
