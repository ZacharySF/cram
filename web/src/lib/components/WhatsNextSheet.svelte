<script lang="ts">
	import Sheet from '#lib/dx/Sheet.svelte';
	import WhatsNext from './WhatsNext.svelte';
	import type { CourseStore } from '#lib/api/events.svelte.ts';
	import { ui } from '#lib/ui.svelte.ts';

	/** What's next as a sheet (`ui.whatsNext`), from the map, a passed quiz or the play button. */
	let { store }: { store: CourseStore } = $props();
	const close = () => (ui.whatsNext = null);
</script>

<Sheet title="What’s next" about="Pick what to learn. Ready now first, in the order your plan would take them." onclose={close} width={560}>
	<WhatsNext {store} onpick={close} />
</Sheet>
