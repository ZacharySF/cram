<script lang="ts">
	import { untrack } from 'svelte';
	import Plus from '@lucide/svelte/icons/plus';
	import ScanSearch from '@lucide/svelte/icons/scan-search';
	import X from '@lucide/svelte/icons/x';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import Button from '#lib/dx/Button.svelte';
	import DotField from '#lib/dx/DotField.svelte';
	import Sheet from '#lib/dx/Sheet.svelte';
	import Segmented from '#lib/dx/Segmented.svelte';
	import { dissolve } from '#lib/dx/dither.ts';
	import MapView from '#lib/components/map/MapView.svelte';
	import UnitDrawer from '#lib/components/map/UnitDrawer.svelte';
	import UpdateBanner from '#lib/components/share/UpdateBanner.svelte';
	import PrimingOffer from '#lib/components/priming/PrimingOffer.svelte';
	import PrimingPanel from '#lib/components/priming/PrimingPanel.svelte';
	import { api } from '#lib/api/client.ts';
	import { live, message } from '#lib/api/events.svelte.ts';
	import type { Familiarity } from '#lib/api/bindings.ts';
	import { newQuiz, reviewUnits, startPriming } from '#lib/actions.ts';
	import { PRIME_KEY, isOpen, primeEntry, priorCells, sessionCells, type PrimeView } from '#lib/priming.ts';
	import { ui } from '#lib/ui.svelte.ts';

	const store = $derived(live.course(page.params.id ?? ''));
	const g = $derived(store.graph.value!);
	const open = $derived(page.url.searchParams.get('unit'));
	const building = $derived(g.chats.some((c) => c.role === 'builder' && c.status === 'working'));
	const agentOff = $derived(live.agent.value?.available === false);

	// finding what you know: the open session (resumed after a reload) or the result of the one just finished
	const session = $derived(isOpen(store.priming.value) ? store.priming.value : null);
	const result = $derived(session ? null : store.primingResult);
	const priming = $derived(!!session || !!result);
	const prime = $derived.by((): PrimeView | null => {
		if (session) return { cells: sessionCells(session), onrate: rateInSession };
		if (result) return { cells: priorCells(g.units, result.session.unitIds), onrate: ratePrior };
		return null;
	});
	// the session needs the room: the agent dock folds away while it's on the map and comes back as it was after
	// (not saved, so the learner's own dock setting is untouched)
	let dockBefore: boolean | null = null;
	$effect(() => {
		const on = priming;
		untrack(() => {
			if (on && dockBefore === null) {
				dockBefore = ui.dockOpen;
				ui.dockOpen = false;
			} else if (!on && dockBefore !== null) {
				ui.dockOpen = dockBefore;
				dockBefore = null;
			}
		});
	});
	$effect(() => () => {
		if (dockBefore !== null) ui.dockOpen = dockBefore;
		dockBefore = null;
	});
	// offered on a course that was never primed, once the builder is done and no session is open; Not now hides it
	// until an import or update brings it back
	const offer = $derived(
		!priming &&
			!ui.offerClosed[store.id] &&
			!building &&
			g.units.length > 0 &&
			store.priming.value !== undefined &&
			(g.course.priming === 'notStarted' || g.course.priming === 'inProgress')
	);
	// the persistent way in, next to Add unit (the offer can be closed; this can't)
	const entry = $derived(primeEntry(g.course.priming, store.priming.value));
	let primeBusy = $state(false);
	async function primeNow() {
		primeBusy = true;
		try {
			await startPriming(store);
		} finally {
			primeBusy = false;
		}
	}

	async function rateInSession(unitId: string, level: Familiarity) {
		if (!session) return;
		try {
			store.setPriming(await api.ratePriming(session.id, { unitId, level }));
		} catch (err) {
			ui.say(`Couldn’t change it: ${message(err)}`);
		}
	}
	async function ratePrior(unitId: string, level: Familiarity) {
		try {
			const u = await api.patchPrior(unitId, { level });
			const i = g.units.findIndex((x) => x.id === u.id);
			if (i >= 0) g.units[i] = u;
		} catch (err) {
			ui.say(`Couldn’t change it: ${message(err)}`);
		}
	}

	function show(id: string | null) {
		const u = new URL(page.url.href);
		if (id) u.searchParams.set('unit', id);
		else u.searchParams.delete('unit');
		void goto(`${u.pathname}${u.search}`, { replace: true, reset: false });
	}

	// add a unit by hand
	let adding = $state(false);
	let nu = $state({ title: '', module: '', summary: '', objectives: '', estMinutes: 45, weight: '2' as '1' | '2' | '3' });
	let addBusy = $state(false);
	let addError = $state<string | null>(null);
	async function addUnit(e: SubmitEvent) {
		e.preventDefault();
		if (!nu.title.trim()) return;
		addBusy = true;
		addError = null;
		try {
			const u = await api.createUnit(store.id, {
				title: nu.title.trim(),
				module: nu.module.trim(),
				summary: nu.summary.trim(),
				objectives: nu.objectives
					.split('\n')
					.map((s) => s.trim())
					.filter(Boolean),
				estMinutes: Math.max(5, Math.round(nu.estMinutes)),
				weight: Number(nu.weight),
				sourceRefs: []
			});
			if (!g.units.some((x) => x.id === u.id)) g.units.push(u);
			void store.graph.load();
			adding = false;
			nu = { title: '', module: nu.module, summary: '', objectives: '', estMinutes: 45, weight: '2' };
			show(u.id);
		} catch (err) {
			addError = message(err);
		} finally {
			addBusy = false;
		}
	}

	let buildBusy = $state(false);
	async function build() {
		buildBusy = true;
		try {
			const c = await api.build(store.id, '');
			store.upsertChat(c);
			ui.openChat(store.id, c.id);
		} catch (err) {
			ui.say(`Couldn’t start the builder: ${message(err)}`);
		} finally {
			buildBusy = false;
		}
	}
	const modules = $derived([...new Set(g.units.map((u) => u.module).filter(Boolean))]);
</script>

<section class="stage dx-pane" class:priming aria-label="Map">
	{#if g.units.length}
		<div class="field">
			<MapView {store} {open} {prime} onopen={(id) => show(id)} />
		</div>
	{:else}
		<div class="empty">
			<div class="band" aria-hidden="true"><DotField energy={building ? 0.9 : 0.1} /></div>
			{#if building}
				<h2 class="dx-title">Reading your sources</h2>
				<p class="dx-soft">Units appear here as the builder finds them. Its notes are in the dock.</p>
			{:else}
				<h2 class="dx-title">No units yet</h2>
				<p class="dx-soft">
					{#if agentOff}Add the course’s units by hand; the agents can fill in more once they’re running.{:else}Let the builder read your sources, or add units yourself.{/if}
				</p>
				<div class="row">
					{#if !agentOff}<Button variant="secondary" busy={buildBusy} onclick={build}>Build the map from my sources</Button>{/if}
					<Button variant="quiet" onclick={() => (adding = true)}>{#snippet icon()}<Plus />{/snippet}Add a unit</Button>
				</div>
			{/if}
		</div>
	{/if}

	{#if !priming}
		<!-- the map's top layer: the share update and the offer on the left, the map's own actions on the right -->
		<div class="overlay">
			<div class="left">
				<UpdateBanner {store} onapplied={() => delete ui.offerClosed[store.id]} />
				{#if offer}<PrimingOffer {store} onclose={() => (ui.offerClosed[store.id] = true)} />{/if}
			</div>
			{#if g.units.length}
				<div class="corner">
					<Button variant="quiet" busy={primeBusy} disabled={primeBusy} title={`${entry.label}: ${entry.hint} (${PRIME_KEY})`} aria-keyshortcuts={PRIME_KEY} onclick={primeNow}>
						{#snippet icon()}<ScanSearch />{/snippet}{entry.label}
					</Button>
					<Button variant="quiet" onclick={() => (adding = true)}>{#snippet icon()}<Plus />{/snippet}Add unit</Button>
				</div>
			{/if}
		</div>

		{#if ui.selected.length}
			<div class="selection dx-pane dx-raised" role="toolbar" aria-label="Selected units" transition:dissolve={{ duration: 160 }}>
				<span class="dx-label num">{ui.selected.length} selected</span>
				<Button variant="secondary" onclick={() => reviewUnits(store.id, [...ui.selected], true)}>Review these</Button>
				<Button variant="secondary" disabled={agentOff} onclick={() => newQuiz(store, 'practice', [...ui.selected])}>Quiz on these</Button>
				<Button variant="quiet" disabled={agentOff} onclick={() => (ui.newChat = { courseId: store.id, unitIds: [...ui.selected], role: 'guide' })}>Chat about these</Button>
				<button type="button" class="dx-icon" aria-label="Clear the selection" onclick={() => (ui.selected = [])}><X /></button>
			</div>
		{/if}

		{#if open}
			{#key open}<UnitDrawer {store} unitId={open} onclose={() => show(null)} onopen={(id) => show(id)} />{/key}
		{/if}
	{:else}
		<div class="side"><PrimingPanel {store} onrate={(id, level) => prime?.onrate(id, level)} /></div>
	{/if}
</section>

{#if adding}
	<Sheet title="Add a unit" about="A topic you learn in one or two sittings, with a checkpoint at the end." onclose={() => (adding = false)} width={560}>
		<form class="add" onsubmit={addUnit}>
			<label class="dx-field"><span class="dx-label">Title</span><input class="dx-input" bind:value={nu.title} placeholder="Lagrange multipliers" required /></label>
			<label class="dx-field">
				<span class="dx-label">Module</span>
				<input class="dx-input" bind:value={nu.module} list="modules" placeholder="Partial derivatives" />
				<datalist id="modules">{#each modules as m (m)}<option value={m}></option>{/each}</datalist>
			</label>
			<label class="dx-field"><span class="dx-label">Summary</span><textarea class="dx-textarea" bind:value={nu.summary} rows="2"></textarea></label>
			<label class="dx-field"><span class="dx-label">Objectives, one per line</span><textarea class="dx-textarea" bind:value={nu.objectives} rows="3" placeholder="Solve constrained problems with ∇f = λ∇g"></textarea></label>
			<div class="two">
				<label class="dx-field"><span class="dx-label">Minutes to learn</span><input class="dx-input num" type="number" min="5" step="5" bind:value={nu.estMinutes} /></label>
				<div class="dx-field">
					<span class="dx-label">Exam weight</span>
					<Segmented
						options={[
							{ value: '1', label: 'Minor' },
							{ value: '2', label: 'Important' },
							{ value: '3', label: 'Central' }
						]}
						bind:value={nu.weight}
						label="Exam weight"
					/>
				</div>
			</div>
			{#if addError}<div class="dx-error" role="alert"><span>{addError}</span><button type="submit" class="dx-link">Try again</button></div>{/if}
			<footer>
				<Button variant="quiet" onclick={() => (adding = false)}>Cancel</Button>
				<Button variant="secondary" type="submit" busy={addBusy} disabled={!nu.title.trim()}>Add unit</Button>
			</footer>
		</form>
	</Sheet>
{/if}

<style>
	.stage {
		position: absolute;
		inset: 0;
		overflow: hidden;
		background: oklch(0.1 var(--dx-c) var(--dx-h) / 0.88);
	}
	/* while finding what you know, the map keeps the left and the questions take the right */
	.stage {
		--side: min(460px, 46%);
	}
	.field {
		position: absolute;
		inset: 0;
	}
	.stage.priming .field {
		inset-inline-end: var(--side);
	}
	.side {
		position: absolute;
		inset-block: 0;
		inset-inline-end: 0;
		inline-size: var(--side);
		z-index: 5;
	}
	@media (max-width: 760px) {
		.stage.priming .field {
			inset: 0 0 auto;
			block-size: 36%;
		}
		.side {
			inset: 36% 0 0;
			inline-size: auto;
		}
	}
	.empty {
		position: relative;
		display: grid;
		place-content: center;
		justify-items: center;
		gap: 12px;
		block-size: 100%;
		padding: 24px;
		text-align: center;
	}
	.empty p {
		max-inline-size: 46ch;
	}
	.band {
		position: relative;
		inline-size: min(520px, 80vw);
		block-size: 90px;
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		justify-content: center;
	}
	/* passes the map's drags through everywhere but its own cards and buttons */
	.overlay {
		position: absolute;
		z-index: 4;
		inset: 8px 8px auto;
		display: flex;
		align-items: flex-start;
		gap: 8px;
		pointer-events: none;
	}
	.left {
		flex: 1;
		min-inline-size: 0;
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 8px;
	}
	.left > :global(*),
	.corner {
		pointer-events: auto;
	}
	.corner {
		flex: none;
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		gap: 4px;
	}
	/* phones: the actions on top, the update under them, the offer near the thumb (above the legend) */
	@media (max-width: 760px) {
		.overlay {
			inset: 8px 8px 60px;
			flex-direction: column-reverse;
			justify-content: flex-end;
			align-items: stretch;
		}
		.left {
			flex: 1;
			align-items: stretch;
		}
		.overlay .left > :global(.prime-offer) {
			margin-block-start: auto;
			inline-size: auto;
		}
		.corner {
			align-self: flex-end;
		}
	}
	.selection {
		position: absolute;
		z-index: 4;
		inset-block-end: 56px;
		inset-inline: 0;
		margin-inline: auto;
		inline-size: max-content;
		max-inline-size: calc(100% - 16px);
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px;
		padding: 6px 6px 6px 12px;
	}
	.add {
		display: grid;
		gap: 14px;
	}
	.two {
		display: grid;
		grid-template-columns: 1fr 1.4fr;
		gap: 12px;
	}
	footer {
		display: flex;
		justify-content: flex-end;
		gap: 8px;
	}
	@media (max-width: 600px) {
		.two {
			grid-template-columns: 1fr;
		}
	}
</style>
