<script lang="ts">
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import Plus from '@lucide/svelte/icons/plus';
	import X from '@lucide/svelte/icons/x';
	import Button from '#lib/dx/Button.svelte';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import Loader from '#lib/dx/Loader.svelte';
	import Segmented from '#lib/dx/Segmented.svelte';
	import Sheet from '#lib/dx/Sheet.svelte';
	import Toggle from '#lib/dx/Toggle.svelte';
	import Emblem from './Emblem.svelte';
	import RecipeDeck from './RecipeDeck.svelte';
	import RecipeStrip from './RecipeStrip.svelte';
	import { learning } from '#lib/learning.svelte.ts';
	import { COMFORT_MARK, STRICT, TWEAKS, addRule, editRule, removeRule, strictLevel, summary, toggle, type RuleEdit } from '#lib/learning.ts';
	import { message } from '#lib/api/events.svelte.ts';
	import type { LearningPatch, Tweaks } from '#lib/api/bindings.ts';

	/**
	 * You › How you learn: three panes (the recipe with its tweaks and Change, the learner's rules, the comfort tiles
	 * with how strict), the tutor habits under them (one switch each, devil's advocate last), CRAM's one suggestion
	 * above them with Switch and Keep. The whole block folds to one line with one control, remembered on this computer.
	 * With no recipe yet the deck is the block.
	 */
	$effect(() => {
		void learning.load();
	});

	const catalog = $derived(learning.catalog);
	const profile = $derived(learning.profile);
	const recipe = $derived(catalog && profile ? catalog.recipes.find((r) => r.id === profile.recipe) : undefined);
	const limits = $derived({ max: catalog?.maxRules ?? 8, chars: catalog?.maxRuleChars ?? 120 });
	const folded = $derived(learning.folded && !!profile);

	let busy = $state<string | null>(null);
	let error = $state<string | null>(null);
	let changing = $state(false);

	async function save(key: string, body: LearningPatch, what: string): Promise<boolean> {
		busy = key;
		error = null;
		try {
			await learning.patch(body);
			return true;
		} catch (e) {
			error = `Couldn’t ${what}: ${message(e)}`;
			return false;
		} finally {
			busy = null;
		}
	}

	async function answer(change: boolean) {
		const s = learning.suggestion;
		if (!s) return;
		busy = change ? 'switch' : 'keep';
		error = null;
		try {
			await learning.answer(s.kind, change);
		} catch (e) {
			error = `Couldn’t ${change ? 'switch' : 'keep it'}: ${message(e)}`;
		} finally {
			busy = null;
		}
	}

	// rules: one being edited (its index, or -1 for a new one) and its draft
	let editing = $state<number | null>(null);
	let draft = $state('');
	function startEdit(i: number) {
		editing = i;
		draft = i < 0 ? '' : (profile?.rules[i] ?? '');
	}
	async function commit() {
		if (!profile || editing === null) return;
		const r: RuleEdit = editing < 0 ? (draft.trim() ? addRule(profile.rules, draft, limits) : { ok: true, rules: profile.rules }) : editRule(profile.rules, editing, draft, limits);
		if (!r.ok) {
			error = r.error;
			return;
		}
		if (r.rules.join('\n') !== profile.rules.join('\n') && !(await save('rules', { rules: r.rules }, 'save your rules'))) return;
		editing = null;
	}
	function ruleKey(e: KeyboardEvent) {
		if (e.key === 'Enter') {
			e.preventDefault();
			void commit();
		} else if (e.key === 'Escape') {
			e.preventDefault();
			editing = null;
		}
	}
	function focus(el: HTMLInputElement) {
		el.focus();
	}
	const suggested = $derived(learning.suggestion && catalog ? catalog.recipes.find((r) => r.id === learning.suggestion?.recipe) : undefined);
</script>

<section class="learn" id="learn" aria-labelledby="learn-title">
	<div class="bar">
		<h2 class="h2" id="learn-title">How you learn</h2>
		{#if folded && catalog}
			<span class="sum">{summary(profile, catalog)}{#if learning.suggestion}<span class="hot"> · 1 suggestion</span>{/if}</span>
		{/if}
		<span class="grow"></span>
		{#if profile}
			<button type="button" class="dx-icon fold" class:shut={folded} aria-expanded={!folded} aria-controls="learn-body" aria-label={folded ? 'Show how you learn' : 'Fold how you learn'} onclick={() => learning.fold(!learning.folded)}>
				<ChevronDown size={16} aria-hidden="true" />
			</button>
		{/if}
	</div>

	{#if learning.error && !catalog}
		<p class="dx-error" role="alert">Couldn’t load how you learn: {learning.error} <button type="button" class="dx-link" onclick={() => learning.load()}>Try again</button></p>
	{:else if !catalog || !learning.loaded}
		<div class="wait"><Loader kind="breathe" size={16} label="Loading how you learn" /></div>
	{:else if !profile}
		<RecipeDeck {catalog} profile={null} busy={busy === 'deck'} onsave={(p) => void save('deck', p, 'save your recipe')} />
	{:else if !folded && recipe}
		<div id="learn-body" class="body">
			{#if learning.suggestion && suggested}
				<div class="suggest dx-pane" role="status">
					<span class="dx-label">Suggestion</span>
					<p><strong>{suggested.name}</strong> <span class="why">{learning.suggestion.reason}</span></p>
					<span class="grow"></span>
					<Button variant="primary" busy={busy === 'switch'} disabled={busy !== null} onclick={() => answer(true)}>Switch</Button>
					<Button variant="quiet" busy={busy === 'keep'} disabled={busy !== null} onclick={() => answer(false)}>Keep</Button>
				</div>
			{/if}
			<div class="three">
				<article class="pane recipe dx-pane">
					<div class="band" aria-hidden="true"><DitherFill ramp="up" from={0} to={0.5} cell={4} opacity={0.6} /></div>
					<div class="head">
						<Emblem size={52} glyph={recipe.name[0]} />
						<div><span class="dx-label">Your recipe</span><b class="big">{recipe.name}</b></div>
					</div>
					<RecipeStrip steps={recipe.steps} />
					<div class="chips" role="group" aria-label="Tweaks">
						{#each TWEAKS as t (t.key)}
							{@const on = profile.tweaks[t.key]}
							<button type="button" class="chip dx-dith" aria-pressed={on} disabled={busy !== null} onclick={() => save('tweak', { tweaks: { ...profile.tweaks, [t.key]: !on } as Tweaks }, 'change that')}>{t.label}</button>
						{/each}
					</div>
					<Button onclick={() => (changing = true)}>Change recipe</Button>
				</article>

				<article class="pane dx-pane" aria-labelledby="rules-title">
					<header class="ph"><h3 id="rules-title" class="dx-label">Your rules</h3><span class="dx-label">{profile.rules.length}/{limits.max}</span></header>
					<ul class="rules">
						{#each profile.rules as rule, i (i)}
							<li>
								{#if editing === i}
									<input class="dx-input" bind:value={draft} maxlength={limits.chars} aria-label="Edit the rule" onkeydown={ruleKey} onblur={() => void commit()} use:focus />
								{:else}
									<button type="button" class="rule" onclick={() => startEdit(i)} title="Edit">{rule}</button>
									<button type="button" class="dx-icon rm" aria-label={`Remove “${rule}”`} disabled={busy !== null} onclick={() => save('rules', { rules: removeRule(profile.rules, i) }, 'remove that rule')}><X size={14} aria-hidden="true" /></button>
								{/if}
							</li>
						{/each}
						{#if editing === -1}
							<li><input class="dx-input" bind:value={draft} maxlength={limits.chars} placeholder="Always show a picture first" aria-label="New rule" onkeydown={ruleKey} onblur={() => void commit()} use:focus /></li>
						{:else if profile.rules.length < limits.max}
							<li><button type="button" class="add" onclick={() => startEdit(-1)}><Plus size={14} aria-hidden="true" /> Add a rule</button></li>
						{/if}
					</ul>
				</article>

				<article class="pane dx-pane" aria-labelledby="comfort-title">
					<header class="ph"><h3 id="comfort-title" class="dx-label">Comfort</h3></header>
					<div class="tiles">
						{#each catalog.comfort as t (t.id)}
							{@const on = profile.comfort.includes(t.id)}
							<button type="button" class="tile dx-dith" class:on aria-pressed={on} disabled={busy !== null} onclick={() => save('comfort', { comfort: toggle(profile.comfort, t.id) }, 'change that')}>
								<span class="mark" aria-hidden="true">{COMFORT_MARK[t.id]}</span>{t.name}
							</button>
						{/each}
					</div>
					<div class="tutor">
						<Segmented label="How strict" options={STRICT.map((s) => ({ value: s.label, label: s.label }))} value={strictLevel(profile.strictness).label} onchange={(v) => void save('strict', { strictness: STRICT.find((s) => s.label === v)?.value ?? 55 }, 'change that')} />
					</div>
				</article>
			</div>

			<article class="pane dx-pane" aria-labelledby="habits-title">
				<header class="ph"><h3 id="habits-title" class="dx-label">Tutor habits</h3><span class="dx-label">{profile.habits.length + (profile.devilsAdvocate ? 1 : 0)}/{catalog.habits.length + 1} on</span></header>
				<ul class="habits">
					{#each catalog.habits as h (h.id)}
						<li><Toggle label={h.name} hint={h.does} checked={profile.habits.includes(h.id)} disabled={busy !== null} onchange={() => void save('habit', { habits: toggle(profile.habits, h.id) }, 'change that')} /></li>
					{/each}
					<li><Toggle label="Devil’s advocate" hint="Pushes back even when you’re right" checked={profile.devilsAdvocate} disabled={busy !== null} onchange={(v) => void save('devil', { devilsAdvocate: v }, 'change that')} /></li>
				</ul>
			</article>
		</div>
	{/if}
	{#if error}<p class="dx-error" role="alert">{error}</p>{/if}
</section>

{#if changing && catalog && profile}
	<Sheet title="Change recipe" width={1040} onclose={() => (changing = false)}>
		<RecipeDeck
			{catalog}
			{profile}
			busy={busy === 'deck'}
			onsave={async (p) => {
				if (await save('deck', p, 'save your recipe')) changing = false;
			}}
		/>
	</Sheet>
{/if}

<style>
	.learn {
		display: grid;
		gap: 14px;
		scroll-margin-block-start: 24px;
	}
	.bar {
		display: flex;
		align-items: center;
		gap: 14px;
		min-block-size: 36px;
	}
	.h2 {
		margin: 0;
		font: 400 20px / 1.2 var(--dx-pixel);
		white-space: nowrap;
	}
	.sum {
		overflow: hidden;
		font: 13px var(--dx-mono);
		color: var(--dx-ink-2);
		white-space: nowrap;
		text-overflow: ellipsis;
	}
	.hot {
		color: var(--dx-accent-ink);
	}
	.grow {
		flex: 1;
	}
	.fold :global(svg) {
		transition: transform 200ms var(--dx-ease);
	}
	.fold.shut :global(svg) {
		transform: rotate(-90deg);
	}
	.wait {
		padding: 20px;
	}
	.body {
		display: grid;
		gap: var(--dx-gap);
	}
	.suggest {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px 14px;
		padding: 12px 16px;
		border: 1px dashed var(--dx-accent);
	}
	.suggest p {
		margin: 0;
	}
	.why {
		color: var(--dx-ink-2);
	}
	.three {
		display: grid;
		grid-template-columns: 1.15fr 1fr 1fr;
		gap: var(--dx-gap);
	}
	@media (max-width: 1000px) {
		.three {
			grid-template-columns: 1fr;
		}
	}
	.pane {
		display: grid;
		align-content: start;
		gap: 14px;
		padding: 20px;
		border-color: var(--dx-line-2);
	}
	.recipe {
		overflow: hidden;
		border-color: var(--dx-accent);
	}
	.band {
		position: absolute;
		inset: auto 0 0;
		block-size: 56px;
		pointer-events: none;
	}
	.recipe > :not(.band) {
		position: relative;
	}
	.recipe :global(.btn) {
		justify-self: start;
	}
	.head {
		display: flex;
		align-items: center;
		gap: 14px;
	}
	.big {
		display: block;
		font: 400 28px / 1.1 var(--dx-pixel);
		color: var(--dx-accent-ink);
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.chip {
		min-block-size: 30px;
		padding: 4px 10px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: transparent;
		color: var(--dx-ink-3);
		font: 12px var(--dx-mono);
		cursor: pointer;
	}
	.chip[aria-pressed='true'] {
		border-color: var(--dx-accent);
		color: var(--dx-ink);
	}
	.ph {
		display: flex;
		justify-content: space-between;
	}
	.ph h3 {
		margin: 0;
		text-transform: uppercase;
		letter-spacing: 0.1em;
	}
	.rules {
		display: grid;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.rules li {
		display: flex;
		align-items: center;
		gap: 6px;
		min-block-size: 38px;
		border-block-end: 1px solid var(--dx-line);
	}
	.rules .dx-input {
		flex: 1;
	}
	.rule {
		flex: 1;
		padding: 6px 0;
		border: 0;
		background: none;
		color: var(--dx-ink);
		font: 14px / 1.35 var(--dx-sans);
		text-align: start;
		cursor: text;
	}
	.rm {
		inline-size: 28px;
		block-size: 28px;
	}
	.add {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 6px 0;
		border: 0;
		background: none;
		color: var(--dx-accent-ink);
		font: 12px var(--dx-mono);
		cursor: pointer;
	}
	.tiles {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
	}
	.tile {
		display: flex;
		align-items: center;
		gap: 10px;
		min-block-size: 40px;
		padding: 6px 10px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: transparent;
		color: var(--dx-ink-2);
		font: 500 13px var(--dx-sans);
		text-align: start;
		cursor: pointer;
	}
	.tile.on {
		border-color: var(--dx-accent);
		color: var(--dx-ink);
	}
	.mark {
		flex: none;
		min-inline-size: 30px;
		font: 15px var(--dx-pixel);
		color: var(--dx-accent-ink);
	}
	.tutor {
		display: grid;
		gap: 12px;
		padding-block-start: 12px;
		border-block-start: 1px solid var(--dx-line);
	}
	.habits {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
		gap: 4px 20px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
</style>
