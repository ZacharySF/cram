<script lang="ts">
	import Activity, { type ActivityV } from './Activity.svelte';
	import Agent, { AGENT_GAP, type AgentV } from './Agent.svelte';
	import Blocks, { type BlocksV } from './Blocks.svelte';
	import Pane from './Pane.svelte';
	import PlanTable, { type TableV } from './PlanTable.svelte';
	import You, { type YouV } from './You.svelte';

	/**
	 * A slice of a chat in the side dock, the one thing a question asks about drawn in the option's style and the
	 * rest as it ships. `scene` picks the slice: a tutor exchange, the guide working, a plan table, maths and code.
	 */
	let {
		scene,
		agent = 'plain',
		you = 'bubble',
		activity = 'full',
		table = 'hair',
		blocks = 'today',
		lift = false
	}: {
		scene: 'turns' | 'activity' | 'table' | 'blocks';
		agent?: AgentV;
		you?: YouV;
		activity?: ActivityV;
		table?: TableV;
		blocks?: BlocksV;
		lift?: boolean;
	} = $props();
</script>

<Pane {lift} gap={AGENT_GAP[agent]} who={scene === 'turns' ? 'tutor' : 'guide'}>
	{#if scene === 'turns'}
		<You v={you} text="why is there a 2x when you differentiate sin(x²)?" />
		<Agent v={agent} role="Tutor" at="11:04" head="The inside counts too">
			<p>Because x² sits inside the sine: the outside gives cos(x²), the inside gives 2x, and the chain rule multiplies them.</p>
		</Agent>
		<You v={you} text="so sin(3x) gives 3cos(3x)?" />
		<Agent v={agent} role="Tutor" at="11:05" head="Right">
			<p>Exactly: the inside is 3x, and its derivative is 3.</p>
		</Agent>
	{:else if scene === 'activity'}
		<You v={you} text="what’s left before the final?" />
		<Activity v={activity} />
		<Agent v={agent}>
			<p>Three weeks and six units. Limits first: most of your recent mistakes are there.</p>
		</Agent>
		{#if activity === 'note'}<p class="note">Used Stewart.pdf 1–400 · your progress · Unit 3 notes · last quiz</p>{/if}
		<You v={you} text="did I pass quiz 4?" />
		<Activity v={activity} live />
	{:else if scene === 'table'}
		<Agent v={agent}>
			<p>Here’s the plan, heaviest first:</p>
			<PlanTable v={table} />
			<p>The diagnostic quiz is today’s first step.</p>
		</Agent>
	{:else}
		<Agent v={agent} role="Tutor">
			<Blocks v={blocks} />
		</Agent>
	{/if}
</Pane>

<style>
	.note {
		margin-block-start: -10px;
		font: 11px/1.4 var(--dx-mono);
		color: var(--dx-ink-3);
	}
</style>
