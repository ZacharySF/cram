<script lang="ts">
	import TopicRoad from '#lib/components/exam/TopicRoad.svelte';
	import Detail from './Detail.svelte';
	import { PLAN, STORE } from './data.ts';

	/**
	 * The real road (TopicRoad) on MATH 151, at the size and in the shape given. Its own action panel stays off, since
	 * its buttons start real tutor chats and quizzes; with `detail` a picked stop opens the same panel drawn inert below.
	 */
	let {
		stopSize = 52,
		labelSize = 16,
		per,
		climb = false,
		districts = false,
		detail = true,
		picked = $bindable(-1)
	}: { stopSize?: number; labelSize?: number; per?: number; climb?: boolean; districts?: boolean; detail?: boolean; picked?: number } = $props();
</script>

<div class="road">
	<TopicRoad store={STORE} plan={PLAN} {stopSize} {labelSize} {per} {climb} {districts} panel={false} bind:picked />
	{#if detail && picked >= 0}<Detail i={picked} />{/if}
</div>

<style>
	.road {
		display: grid;
		gap: 12px;
		min-inline-size: 0;
	}
</style>
