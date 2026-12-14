<script lang="ts">
	import '@fontsource/instrument-serif/400.css';
	import '@fontsource/instrument-serif/400-italic.css';
	import { untrack } from 'svelte';
	import Check from '@lucide/svelte/icons/check';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Strikethrough from '@lucide/svelte/icons/strikethrough';
	import Undo2 from '@lucide/svelte/icons/undo-2';
	import Button from '#lib/dx/Button.svelte';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import DialBar from '#lib/components/learning/DialBar.svelte';
	import TypeEmblem from '#lib/components/learning/TypeEmblem.svelte';
	import type { LearningCatalog, LearningPatch, LearningProfile, Promise as Vow } from '#lib/api/bindings.ts';
	import { DIAL_IDS, MID, alternatives, dialOf, letterDials, pole, typeOf } from '#lib/learning.ts';

	/**
	 * The letter from your tutor (q47 C): "Dear <name>, here’s how I’ll teach you", set like a real letter in a serif,
	 * each promise from the learner's profile a line with Strike and Change beside it (Change offers the dial's two
	 * poles as lines, or words of their own). Every edit is saved (`onpatch`) and moves the dials in the left margin:
	 * a struck line eases its dial toward the middle, a line changed to the other pole crosses it. The gutter says why
	 * each line is there. Sounds right leads; Start over puts every line back as written.
	 */
	let {
		catalog,
		profile,
		name,
		onpatch,
		ondone
	}: {
		catalog: LearningCatalog;
		profile: LearningProfile;
		name: string;
		onpatch: (body: LearningPatch) => Promise<LearningProfile>;
		ondone: () => void;
	} = $props();

	// the letter as written when it opened: every edit is measured from here, so undoing one undoes its move
	const base = untrack(() => ({ ...profile.dials }));
	const original: Vow[] = untrack(() => profile.promises.map((p) => ({ ...p })));
	let lines = $state<Vow[]>(original.map((p) => ({ ...p })));
	let changing = $state<string | null>(null);
	let own = $state<string | null>(null);
	let saving: Promise<unknown> = Promise.resolve();
	let error = $state('');
	let finishing = $state(false);

	const dials = $derived(letterDials(base, catalog, original, lines));
	const main = $derived(typeOf(catalog, profile.mix[0]?.typeId ?? ''));
	const touch = $derived(typeOf(catalog, profile.mix[1]?.typeId ?? ''));
	const struck = $derived(lines.filter((l) => l.struck).length);
	const edited = $derived(lines.filter((l, i) => !l.struck && l.text !== original[i]?.text).length);
	const today = new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

	/** the two dials furthest from the middle, as the letter's opening says them */
	const strongest = $derived(
		[...DIAL_IDS]
			.sort((a, b) => Math.abs(base[b] - MID) - Math.abs(base[a] - MID))
			.slice(0, 2)
			.map((k) => dialOf(catalog, k) && pole(dialOf(catalog, k)!, base[k]))
			.filter((p) => !!p)
	);

	function save(next: Vow[], why: string) {
		lines = next;
		const after = letterDials(base, catalog, original, next);
		// plain data: the lines are state proxies
		const body: LearningPatch = { promises: $state.snapshot(next), dials: after, why };
		// one write at a time, in order
		saving = saving.then(() =>
			onpatch(body).then(
				() => (error = ''),
				(e: unknown) => (error = e instanceof Error ? e.message : String(e))
			)
		);
	}

	const quote = (t: string) => `“${t.length > 48 ? `${t.slice(0, 46)}…` : t}”`;

	function strike(i: number, on: boolean) {
		changing = null;
		save(
			lines.map((l, k) => (k === i ? { ...l, struck: on } : l)),
			on ? `You struck ${quote(lines[i].text)} in your tutor’s letter` : `You put back ${quote(lines[i].text)}`
		);
	}

	function change(i: number, text: string, origin?: string) {
		const t = text.trim();
		if (!t || t === lines[i].text) return;
		changing = null;
		own = null;
		save(
			lines.map((l, k) => (k === i ? { ...l, text: t, origin: origin ?? original[i].origin, struck: false } : l)),
			`You changed a line of your tutor’s letter to ${quote(t)}`
		);
	}

	function startOver() {
		changing = null;
		own = null;
		save(
			original.map((p) => ({ ...p })),
			'You put your tutor’s letter back as written'
		);
	}

	async function done() {
		finishing = true;
		await saving;
		finishing = false;
		if (!error) ondone();
	}

	function note(l: Vow, i: number): string {
		const d = l.dial ? dialOf(catalog, l.dial) : undefined;
		if (!l.dial || !d) return '';
		const was = base[l.dial];
		const now = dials[l.dial];
		if (l.struck && was !== now) return `struck, so it eases: ${was} → ${now}.`;
		if (l.struck) return 'struck; the dial stays where it is.';
		if (l.text !== original[i]?.text && was !== now) return `changed, so it moves: ${was} → ${now}.`;
		return d.evidence;
	}

	/** whose line it is: words the learner wrote here, or another type's promise; the main type's, their answers' and the dial's own lines go unmarked */
	function fromWho(l: Vow, i: number): string {
		if (l.origin === 'you') {
			const d = l.dial ? dialOf(catalog, l.dial) : undefined;
			const offered = d && l.dial ? alternatives(d, base[l.dial]).some((a) => a.text === l.text) : false;
			return l.text !== original[i]?.text && !offered ? 'In your words' : '';
		}
		const t = l.origin && l.origin !== main?.id ? typeOf(catalog, l.origin) : undefined;
		return t ? `From ${t.name}` : '';
	}
</script>

<div class="body">
	<aside class="margin dx-pane">
		<h2 class="mono">Your dials, in the margin</h2>
		<ul class="dials">
			{#each catalog.dials as d (d.id)}
				{@const moved = dials[d.id] !== base[d.id]}
				<li>
					<span class="dname">{d.name}<b class:moved>{dials[d.id]}</b></span>
					<DialBar dial={d} value={dials[d.id]} compact state={moved ? 'drag' : 'rest'} from={moved ? base[d.id] : undefined} />
					{#if moved}<span class="moved-note">Moved by your edit, was {base[d.id]}</span>{/if}
				</li>
			{/each}
		</ul>
		<p class="foot-note dx-faint">From eight would-you-rathers told with your own course. Your tutor keeps checking what sticks and says when a dial should move.</p>
	</aside>

	<article class="sheet dx-pane dx-raised">
		<div class="letterhead" aria-hidden="true"><DitherFill ramp="right" from={0.1} to={0.9} cell={2} colors={ink.sweep} /></div>
		<span class="rule" aria-hidden="true"></span>

		<div class="scroll">
			<div class="row head">
				<span class="mono">From your tutor · to {name || 'you'} · {today}</span>
				{#if main}
					<span class="seal">
						<TypeEmblem id={main.id} size={40} />
						<span class="mono">{main.name}{#if touch && (profile.mix[1]?.share ?? 0) > 0}<br />+ a touch of {touch.name.replace(/^The /, '')}{/if}</span>
					</span>
				{/if}
			</div>

			<div class="row">
				<h1 class="dear">{name ? `Dear ${name},` : 'Hello,'}<br /><em>here’s how I’ll teach you.</em></h1>
			</div>

			<div class="row">
				<p class="prose">
					{#if strongest.length === 2}
						Your answers leaned “{strongest[0].label}” and “{strongest[1].label}”, so that’s where I’ll start.
					{/if}
					Strike or change any line that isn’t you.
				</p>
				<div class="note mix">
					{#each profile.mix as m (m.typeId)}
						<span><span class="mono">{m.share}%</span> {typeOf(catalog, m.typeId)?.name ?? m.typeId}</span>
					{/each}
				</div>
			</div>

			<ol class="lines">
				{#each lines as l, i (l.id)}
					{@const d = l.dial ? dialOf(catalog, l.dial) : undefined}
					<li class="row line" class:struck={l.struck} class:change={changing === l.id}>
						<div class="say">
							<span class="n">{i + 1}.</span>
							<div class="what">
								{#if fromWho(l, i)}<span class="from mono">{fromWho(l, i)}</span>{/if}
								<p class="text">
									<span class="words">{l.text}</span>
									<span class="ctl">
										{#if l.struck}
											<button type="button" class="tool undo" onclick={() => strike(i, false)}><Undo2 size={14} aria-hidden="true" />Undo</button>
										{:else if changing === l.id}
											<button type="button" class="tool on" onclick={() => ((changing = null), (own = null))}><Pencil size={13} aria-hidden="true" />Changing</button>
										{:else}
											<button type="button" class="tool" title="Strike out" onclick={() => strike(i, true)}><Strikethrough size={14} aria-hidden="true" /><span class="tl">Strike</span></button>
											<button type="button" class="tool" title="Change" onclick={() => ((changing = l.id), (own = null))}><Pencil size={13} aria-hidden="true" /><span class="tl">Change</span></button>
										{/if}
									</span>
								</p>
								{#if changing === l.id}
									<div class="alts">
										{#if original[i] && original[i].text !== l.text}
											<button type="button" class="alt" onclick={() => change(i, original[i].text)}>As written</button>
										{/if}
										{#if d && l.dial}
											{#each alternatives(d, base[l.dial]) as a (a.side)}
												<button type="button" class="alt" class:on={a.text === l.text} onclick={() => change(i, a.text)}>
													{#if a.text === l.text}<Check size={13} strokeWidth={2.5} aria-hidden="true" />{/if}{a.text}
												</button>
											{/each}
										{/if}
										{#if own === null}
											<button type="button" class="alt own" onclick={() => (own = l.text)}>Write my own…</button>
										{:else}
											<form
												class="own-form"
												onsubmit={(e) => {
													e.preventDefault();
													change(i, own ?? '', 'you');
												}}
											>
												<!-- svelte-ignore a11y_autofocus -->
												<input bind:value={own} placeholder="In your words: what should I do?" maxlength="200" autofocus onfocus={(e) => e.currentTarget.select()} />
												<Button type="submit" disabled={!own?.trim()}>Use this</Button>
											</form>
										{/if}
									</div>
								{/if}
							</div>
						</div>
						<p class="note">
							{#if d}<span><span class="mono">{d.name}:</span> {note(l, i)}</span>{/if}
						</p>
					</li>
				{/each}
			</ol>

			<div class="row">
				<p class="prose close">If I get it wrong mid-lesson, just say so and I’ll change it on the spot.</p>
			</div>

			<div class="row sign">
				<div class="signed">
					<span class="prose">Yours,</span>
					<span class="signature">your tutor</span>
				</div>
				{#if main}
					<p class="note lineage"><span class="mono">Lineage</span>{main.lineage}{#if touch}; {touch.lineage.charAt(0).toLowerCase() + touch.lineage.slice(1)}{/if}.</p>
				{/if}
			</div>
		</div>

		<footer class="foot">
			<span class="dx-faint" role="status">
				{#if error}<span class="dx-error">Couldn’t save: {error}</span>
				{:else}{struck} {struck === 1 ? 'line' : 'lines'} struck · {edited} changed · the margin follows your edits{/if}
			</span>
			<span class="actions">
				<Button variant="quiet" onclick={startOver} disabled={!struck && !edited} title="Put every line back as written">Start over</Button>
				<Button variant="primary" size="lg" busy={finishing} onclick={done}>Sounds right</Button>
			</span>
		</footer>
	</article>
</div>

<style>
	.body {
		--serif: 'Instrument Serif', Georgia, serif;
		display: grid;
		grid-template-columns: 300px minmax(0, 1fr);
		gap: var(--dx-gap);
		min-block-size: 0;
	}
	.mono {
		color: var(--dx-ink-3);
		font: 400 11px / 1.45 var(--dx-mono);
	}

	/* the margin: six dials, summed up */
	.margin {
		display: grid;
		grid-template-rows: auto 1fr auto;
		gap: 22px;
		padding: 24px 22px 20px;
		overflow: auto;
	}
	.dials {
		display: grid;
		align-content: start;
		gap: 20px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.dials li {
		display: grid;
		gap: 6px;
	}
	.dname {
		display: flex;
		justify-content: space-between;
		color: var(--dx-ink-2);
		font-size: 13px;
		font-weight: 500;
	}
	.dname b {
		color: var(--dx-ink-3);
		font: 400 11.5px / 1.6 var(--dx-mono);
	}
	.dname b.moved,
	.moved-note {
		color: var(--dx-accent-ink);
	}
	.moved-note {
		font: 11px / 1.4 var(--dx-mono);
	}
	.foot-note {
		padding-block-start: 16px;
		border-block-start: 1px solid var(--dx-line);
		font-size: 12.5px;
		line-height: 1.5;
	}

	/* the sheet: a letter column and a gutter of notes, split by one hairline */
	.sheet {
		--gutter: 250px;
		--gap: 56px;
		--pad: 34px;
		display: grid;
		grid-template-rows: minmax(0, 1fr) auto;
		min-block-size: 0;
		overflow: hidden;
	}
	.letterhead {
		position: absolute;
		inset: 0 0 auto;
		block-size: 4px;
	}
	.rule {
		position: absolute;
		inset-block: 0;
		inset-inline-end: calc(var(--pad) + var(--gutter) + var(--gap) / 2);
		inline-size: 1px;
		background: var(--dx-line);
	}
	.scroll {
		padding: 30px var(--pad) 10px 64px;
		overflow: auto;
	}
	.row {
		display: grid;
		grid-template-columns: minmax(0, 1fr) var(--gutter);
		column-gap: var(--gap);
		align-items: start;
	}
	.head {
		align-items: center;
		margin-block-end: 22px;
	}
	.seal {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.dear {
		margin: 0 0 16px;
		font: 400 46px / 1.08 var(--serif);
		letter-spacing: -0.01em;
	}
	.dear em {
		color: var(--dx-ink-2);
	}
	.prose {
		max-inline-size: 640px;
		color: var(--dx-ink-2);
		font: 400 20px / 1.45 var(--serif);
	}
	.note {
		display: grid;
		gap: 3px;
		color: var(--dx-ink-3);
		font-size: 12.5px;
		line-height: 1.45;
	}
	.mix {
		gap: 6px;
		padding-block-start: 4px;
	}
	.mix span:first-child {
		color: var(--dx-accent-ink);
	}

	/* the promises */
	.lines {
		display: grid;
		margin: 18px 0 14px;
		padding: 0;
		list-style: none;
		border-block-start: 1px solid var(--dx-line);
	}
	.line {
		position: relative;
		isolation: isolate;
		padding-block: 12px;
		border-block-end: 1px solid var(--dx-line);
	}
	.line:hover::before {
		content: '';
		position: absolute;
		inset: 0 calc(var(--gutter) + var(--gap) / 2) 0 -28px;
		background: var(--dx-line);
		border-radius: var(--dx-r);
		z-index: -1;
	}
	.say {
		display: grid;
		grid-template-columns: 30px 1fr;
		align-items: baseline;
		gap: 12px;
	}
	.n {
		color: var(--dx-accent-ink);
		font: 400 22px / 1 var(--serif);
	}
	.what {
		display: grid;
		gap: 4px;
	}
	.text {
		font: 400 23px / 1.3 var(--serif);
	}
	.ctl {
		display: inline-flex;
		gap: 4px;
		margin-inline-start: 10px;
		vertical-align: 3px;
		opacity: 0.45;
		transition: opacity 140ms;
	}
	.line:hover .ctl,
	.line:focus-within .ctl,
	.change .ctl,
	.struck .ctl {
		opacity: 1;
	}
	.tool {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		block-size: 24px;
		padding: 0 8px;
		border: 1px solid var(--dx-line-2);
		border-radius: 999px;
		background: var(--dx-sunk);
		color: var(--dx-ink-2);
		font: 500 12px / 1 var(--dx-sans);
		white-space: nowrap;
		cursor: pointer;
	}
	.tool:hover {
		border-color: var(--dx-line-3);
		color: var(--dx-ink);
	}
	.tl {
		display: none;
	}
	.line:hover .tl,
	.line:focus-within .tl {
		display: inline;
	}
	.tool.on {
		border-color: var(--dx-accent);
		color: var(--dx-ink);
	}
	.change .words {
		text-decoration: underline dashed var(--dx-accent) 1.5px;
		text-underline-offset: 6px;
	}
	.alts {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px;
		margin-block-start: 6px;
	}
	.alt {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 4px 11px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: none;
		color: var(--dx-ink-2);
		font-size: 13px;
		text-align: start;
		cursor: pointer;
	}
	.alt:hover {
		border-color: var(--dx-line-3);
		color: var(--dx-ink);
	}
	.alt.on {
		border-color: var(--dx-accent);
		background: color-mix(in oklch, var(--dx-accent) 12%, transparent);
		color: var(--dx-ink);
	}
	.alt.own {
		border-style: dashed;
		color: var(--dx-ink-3);
	}
	.own-form {
		display: flex;
		flex: 1 1 100%;
		gap: 6px;
	}
	.own-form input {
		flex: 1;
		min-inline-size: 0;
		block-size: var(--dx-tap);
		padding: 0 10px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: var(--dx-sunk);
		color: var(--dx-ink);
		font: inherit;
	}
	.struck .words {
		color: var(--dx-ink-3);
		text-decoration: line-through 1.5px var(--dx-ink-2);
	}
	.struck .n {
		color: var(--dx-ink-3);
	}
	.undo {
		color: var(--dx-ink);
	}
	.struck .note,
	.struck .note .mono {
		color: var(--dx-accent-ink);
	}

	/* the close */
	.close {
		margin-block-end: 14px;
	}
	.sign {
		align-items: end;
		margin-block-end: 20px;
	}
	.signed {
		display: grid;
	}
	.signature {
		font: italic 400 48px / 1.05 var(--serif);
		letter-spacing: -0.01em;
	}
	.lineage .mono {
		display: block;
	}
	.foot {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding: 12px var(--pad) 12px 64px;
		border-block-start: 1px solid var(--dx-line);
		background: var(--dx-pane-2);
		font-size: 13px;
	}
	.actions {
		display: inline-flex;
		align-items: center;
		gap: 6px;
	}
	@media (max-width: 1100px) {
		.body {
			grid-template-columns: 1fr;
		}
		.sheet {
			--gutter: 0px;
			--gap: 0px;
		}
		.row {
			grid-template-columns: 1fr;
		}
		.rule {
			display: none;
		}
	}
</style>
