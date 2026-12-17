<script lang="ts" module>
	/**
	 * The head's steps: `today` the three big buttons; `one` the next step alone, the rest in More; `split` the next
	 * step with a caret holding the rest; `small` the three as small quiet buttons; `next` a sentence with one button.
	 */
	export type ActsV = 'today' | 'one' | 'split' | 'small' | 'next';
</script>

<script lang="ts">
	import BadgeCheck from '@lucide/svelte/icons/badge-check';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import GraduationCap from '@lucide/svelte/icons/graduation-cap';
	import Layers from '@lucide/svelte/icons/layers';
	import Button from '#lib/dx/Button.svelte';
	import UnitMenu from '#lib/components/unit/UnitMenu.svelte';
	import { ALL } from './menus.ts';
	import { NEXT, STATE } from './data.ts';

	let { v = 'today', size = 'lg' }: { v?: ActsV; size?: 'md' | 'lg' } = $props();
</script>

{#if v === 'today'}
	<div class="go">
		<Button {size}>{#snippet icon()}<Layers />{/snippet}Review · ready</Button>
		<Button variant="primary" {size}>{#snippet icon()}<BadgeCheck />{/snippet}Prove it</Button>
		<Button {size}>{#snippet icon()}<GraduationCap />{/snippet}Learn</Button>
	</div>
{:else if v === 'one'}
	<div class="go">
		<Button variant="primary" {size}>{#snippet icon()}<Layers />{/snippet}{NEXT.label}</Button>
		<UnitMenu label="More" icon={Ellipsis} items={ALL} />
	</div>
{:else if v === 'split'}
	<div class="split">
		<Button variant="primary" {size}>{#snippet icon()}<Layers />{/snippet}{NEXT.label}</Button>
		<UnitMenu label="" icon={Ellipsis} items={ALL} />
	</div>
{:else if v === 'small'}
	<div class="go small">
		<Button variant="quiet">{#snippet icon()}<Layers />{/snippet}Review · {STATE.cardsDue}</Button>
		<Button variant="quiet">{#snippet icon()}<BadgeCheck />{/snippet}Prove it</Button>
		<Button variant="quiet">{#snippet icon()}<GraduationCap />{/snippet}Learn</Button>
		<UnitMenu label="" icon={Ellipsis} items={ALL} />
	</div>
{:else}
	<div class="next">
		<span class="dx-label">Next</span>
		<span class="what">{STATE.cardsDue} cards are ready to review.</span>
		<Button variant="primary" {size}>{#snippet icon()}<Layers />{/snippet}{NEXT.label}</Button>
		<UnitMenu label="Other ways" icon={Ellipsis} items={ALL} />
	</div>
{/if}

<style>
	.go {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px;
	}
	.small {
		gap: 2px;
	}
	.split {
		display: inline-flex;
		align-items: stretch;
		gap: 1px;
	}
	.next {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px 16px;
		padding: 14px 16px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-sunk);
	}
	.what {
		font-size: 15px;
		margin-inline-end: auto;
	}
</style>
