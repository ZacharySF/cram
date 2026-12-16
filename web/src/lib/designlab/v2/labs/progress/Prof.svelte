<script lang="ts">
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Root from './Root.svelte';
	import { CHAPTERS, LEVEL_WORD, chapterPct, objectives, pctLevel } from './data.ts';

	/** Question 5: how fine proficiency is shown, by chapter, by unit, by objective, or chapters that open down to objectives. */
	let { variant }: { variant: 'chapter' | 'unit' | 'objective' | 'drill' } = $props();
	let open = $state(CHAPTERS[0].name);
	let unit = $state(CHAPTERS[0].units[2].name);
</script>

{#snippet word(level: 'strong' | 'shaky' | 'new')}<span class="w {level}">{LEVEL_WORD[level]}</span>{/snippet}

<Root pad={24}>
	<div class="prof">
		<p class="lbl">How proficient you are · MATH 152</p>
		{#if variant === 'chapter'}
			{#each CHAPTERS as c (c.name)}
				{@const pc = chapterPct(c)}
				<div class="crow">
					<span>{c.name}</span>
					<span class="meter"><span class="dz {pctLevel(pc)}" style:inline-size={`${Math.max(pc, 0.02) * 100}%`}></span></span>
					{@render word(pctLevel(pc))}
				</div>
			{/each}
		{:else if variant === 'unit'}
			<div class="units">
				{#each CHAPTERS as c (c.name)}
					<div class="ch">
						<span class="mono chn">{c.short}</span>
						{#each c.units as x (x.name)}
							<span class="urow"><i class="dz {x.level}"></i>{x.name}</span>
						{/each}
					</div>
				{/each}
			</div>
		{:else if variant === 'objective'}
			{#each CHAPTERS.slice(0, 2) as c (c.name)}
				<span class="mono chn">{c.name}</span>
				{#each c.units as x (x.name)}
					<div class="orow">
						<span class="un">{x.name}</span>
						<span class="objs">{#each objectives(x) as o (o.name)}<i class="dz {o.level}" title={o.name}></i>{/each}</span>
					</div>
				{/each}
			{/each}
			<span class="soft">Each square is one objective.</span>
		{:else}
			{#each CHAPTERS as c (c.name)}
				{@const pc = chapterPct(c)}
				<button class="drow" class:open={open === c.name} onclick={() => (open = open === c.name ? '' : c.name)}>
					<span class="chev"><ChevronRight size={14} /></span>
					<span>{c.name}</span>
					<span class="meter"><span class="dz {pctLevel(pc)}" style:inline-size={`${Math.max(pc, 0.02) * 100}%`}></span></span>
					{@render word(pctLevel(pc))}
				</button>
				{#if open === c.name}
					<div class="sub">
						{#each c.units as x (x.name)}
							<button class="urow pick" class:on={unit === x.name} onclick={() => (unit = x.name)}><i class="dz {x.level}"></i>{x.name}</button>
							{#if unit === x.name}
								<div class="objlist">
									{#each objectives(x) as o (o.name)}<span class="urow"><i class="dz {o.level}"></i>{o.name}</span>{/each}
								</div>
							{/if}
						{/each}
					</div>
				{/if}
			{/each}
		{/if}
	</div>
</Root>

<style>
	.prof {
		display: flex;
		flex-direction: column;
		gap: 10px;
		block-size: 100%;
		overflow: hidden;
	}
	.crow,
	.drow {
		display: grid;
		grid-template-columns: 1fr 34% 90px;
		align-items: center;
		gap: 16px;
		padding-block: 12px;
		border-block-end: 1px solid var(--dx-line);
	}
	.drow {
		grid-template-columns: 18px 1fr 30% 90px;
		padding-block: 8px;
		border-inline: 0;
		border-block-start: 0;
		background: none;
		color: var(--dx-ink);
		font: inherit;
		text-align: start;
		cursor: pointer;
	}
	.chev {
		display: grid;
		color: var(--dx-ink-3);
		transition: transform 160ms var(--dx-ease);
	}
	.open .chev {
		transform: rotate(90deg);
	}
	.meter {
		block-size: 12px;
		box-shadow: inset 0 0 0 1px var(--dx-line);
	}
	.meter .dz {
		block-size: 100%;
	}
	.w {
		font-family: var(--dx-mono);
		font-size: 11px;
		text-align: end;
		color: var(--dx-ink-3);
	}
	.w.strong {
		color: var(--dx-accent);
	}
	.w.shaky {
		color: var(--dx-ink);
	}
	.units {
		columns: 3;
		column-gap: 28px;
	}
	.ch {
		display: grid;
		gap: 2px;
		margin-block-end: 10px;
		break-inside: avoid;
	}
	.chn {
		font-size: 11px;
		color: var(--dx-ink-3);
		margin-block: 4px 2px;
	}
	.urow {
		display: flex;
		align-items: center;
		gap: 8px;
		font-size: 12.5px;
	}
	.urow i,
	.objs i {
		flex: none;
		inline-size: 11px;
		block-size: 11px;
	}
	.orow {
		display: grid;
		grid-template-columns: 1fr auto;
		gap: 12px;
		font-size: 12.5px;
	}
	.objs {
		display: flex;
		gap: 4px;
	}
	.objs i {
		inline-size: 13px;
		block-size: 13px;
	}
	.sub {
		display: grid;
		gap: 4px;
		padding: 4px 0 8px 34px;
	}
	.pick {
		padding: 3px 0;
		border: 0;
		background: none;
		color: var(--dx-ink-2);
		font: inherit;
		font-size: 12.5px;
		text-align: start;
		cursor: pointer;
	}
	.pick.on {
		color: var(--dx-ink);
		font-weight: 600;
	}
	.objlist {
		display: grid;
		gap: 3px;
		padding: 2px 0 6px 19px;
		border-inline-start: 1px solid var(--dx-line-2);
		margin-inline-start: 5px;
	}
	.objlist .urow {
		color: var(--dx-ink-2);
	}
</style>
