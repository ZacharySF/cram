<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import TypeEmblem from '../parts/TypeEmblem.svelte';
	import { TYPES } from '../learn.ts';

	/**
	 * q48 B: the tutor-mode chip in a chat's head ("Sparring · strict"), its type's emblem in front. `open` draws its
	 * menu: the six types for this chat only (`current` checked, `hover` lit), how strict, and where your default lives.
	 */
	let { current = 'sparring', open = false, hover }: { current?: string; open?: boolean; hover?: string } = $props();
	const STRICT = ['Gentle', 'Firm', 'Strict'];
</script>

<span class="wrap">
	<span class="chip" class:open>
		<TypeEmblem id={current} size={18} />
		<span>Sparring · strict</span>
		<ChevronDown size={13} aria-hidden="true" />
	</span>

	{#if open}
		<div class="menu">
			<p class="head dx-label">Tutor mode · this chat only</p>
			<ul>
				{#each TYPES as t (t.id)}
					<li class:on={t.id === current} class:hover={t.id === hover}>
						<TypeEmblem id={t.id} size={26} />
						<span class="words">
							<span class="name">{t.name.replace(/^The /, '')}</span>
							<span class="motto">{t.motto}</span>
						</span>
						{#if t.id === current}<span class="tick"><Check size={15} aria-hidden="true" /></span>{/if}
					</li>
				{/each}
			</ul>
			<div class="strict">
				<span class="dx-label">How strict</span>
				<span class="seg">
					{#each STRICT as s (s)}<span class:on={s === 'Strict'}>{s}</span>{/each}
				</span>
			</div>
			<p class="foot">Other chats keep your type. Change it on You.</p>
		</div>
	{/if}
</span>

<style>
	.wrap {
		position: relative;
		display: inline-flex;
	}
	.chip {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		block-size: 28px;
		padding: 0 8px 0 5px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: var(--dx-sunk);
		color: var(--dx-ink);
		font: 400 12px / 1 var(--dx-mono);
		white-space: nowrap;
	}
	.chip :global(svg) {
		color: var(--dx-ink-3);
	}
	.chip.open {
		border-color: color-mix(in oklch, var(--dx-accent) 60%, var(--dx-line-2));
	}
	.menu {
		position: absolute;
		inset-block-start: calc(100% + 8px);
		inset-inline-end: 0;
		inline-size: 320px;
		display: grid;
		padding: 6px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-pane-solid);
		box-shadow: 0 18px 48px -12px oklch(0 0 0 / 0.7);
	}
	.head {
		margin: 0;
		padding: 6px 8px 8px;
	}
	ul {
		display: grid;
		gap: 2px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		display: flex;
		align-items: center;
		gap: 11px;
		padding: 5px 8px;
		border: 1px solid transparent;
		color: var(--dx-ink-2);
	}
	li.hover {
		background: var(--dx-line);
		color: var(--dx-ink);
	}
	li.on {
		border-color: var(--dx-line-2);
		background: var(--dx-sunk);
		color: var(--dx-ink);
	}
	.tick {
		display: inline-flex;
		color: var(--dx-accent);
		flex: none;
	}
	.words {
		flex: 1;
		display: grid;
		gap: 1px;
		min-inline-size: 0;
	}
	.name {
		font-size: 13.5px;
		font-weight: 600;
	}
	.motto {
		overflow: hidden;
		color: var(--dx-ink-3);
		font-size: 12px;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.strict {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		margin-block-start: 6px;
		padding: 10px 8px 4px;
		border-block-start: 1px solid var(--dx-line);
	}
	.seg {
		display: inline-flex;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		overflow: hidden;
	}
	.seg span {
		padding: 4px 10px;
		color: var(--dx-ink-3);
		font: 400 11.5px / 1.3 var(--dx-mono);
	}
	.seg span + span {
		border-inline-start: 1px solid var(--dx-line-2);
	}
	.seg .on {
		background: color-mix(in oklch, var(--dx-accent) 22%, transparent);
		color: var(--dx-ink);
	}
	.foot {
		margin: 0;
		padding: 8px 8px 6px;
		color: var(--dx-ink-3);
		font-size: 12px;
		line-height: 1.45;
	}
</style>
