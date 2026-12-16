<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import Printer from '@lucide/svelte/icons/printer';
	import RefreshCw from '@lucide/svelte/icons/refresh-cw';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import Button from '#lib/dx/Button.svelte';
	import Loader from '#lib/dx/Loader.svelte';
	import Markdown from '#lib/components/Markdown.svelte';
	import { api } from '#lib/api/client.ts';
	import { live, message } from '#lib/api/events.svelte.ts';
	import { ago } from '#lib/format.ts';
	import { ui } from '#lib/ui.svelte.ts';

	/**
	 * The cram sheet (docs/crunch.md § 6): one page per course, the highest-value units first, each with its formulas,
	 * method and traps, and the learner's own confident misses marked. Reads on a phone, prints on one sheet of paper.
	 * Opened from a session's Last look it returns to the session.
	 */
	const id = $derived(page.params.id ?? '');
	const store = $derived(live.course(id));
	const g = $derived(store.graph.value!);
	const sheet = $derived(store.sheet);
	const back = $derived(page.url.searchParams.get('back') === 'cram' ? `/c/${id}/cram` : `/c/${id}/progress`);
	const agentOff = $derived(live.agent.value?.available === false);

	$effect(() => {
		store.sheet.ensure();
	});

	let regenerating = $state(false);
	async function regenerate() {
		regenerating = true;
		try {
			sheet.value = await api.regenerateSheet(id);
		} catch (e) {
			ui.say(`Couldn’t rewrite the sheet: ${message(e)}`, { label: 'Retry', run: () => void regenerate() });
		} finally {
			regenerating = false;
		}
	}

	function key(e: KeyboardEvent) {
		if (e.key === 'Escape' && !document.querySelector('[aria-modal="true"]')) void goto(back);
	}
</script>

<svelte:window onkeydown={key} />
<svelte:head><title>Cram sheet · {g.course.title}</title></svelte:head>

<div class="frame">
	<header class="top">
		<a class="dx-icon" href={back} aria-label="Close the cram sheet" title="Close (Esc)"><X /></a>
		<span class="dx-label">{g.course.title} · cram sheet</span>
		<span class="grow"></span>
		{#if sheet.value}
			<Button variant="quiet" busy={regenerating || sheet.value.updating} disabled={agentOff} onclick={regenerate} title={agentOff ? 'The agents are off' : 'Write it again from the units, cards and sources'}>
				{#snippet icon()}<RefreshCw />{/snippet}Regenerate
			</Button>
			<Button variant="secondary" onclick={() => print()}>{#snippet icon()}<Printer />{/snippet}Print</Button>
		{/if}
	</header>

	<main class="paper">
		{#if sheet.error && !sheet.value}
			<div class="dx-error" role="alert"><span>Couldn’t load the sheet: {sheet.error}</span><button type="button" class="dx-link" onclick={() => sheet.load()}>Try again</button></div>
		{:else if !sheet.value}
			<Loader kind="breathe" size={18} label="Opening the sheet" />
		{:else}
			{@const s = sheet.value}
			<header class="title">
				<h1 class="dx-title">{g.course.title}{g.course.examLabel ? `, ${g.course.examLabel.toLowerCase()}` : ''}</h1>
				<p class="dx-label status" role="status">
					{#if s.updating}
						<Loader kind="breathe" size={12} label="Rewriting" /> Rewriting some sections; the rest stay as they are.
					{:else}
						{s.written ? 'Written from your units, cards and sources' : 'From your cards’ answers; Regenerate has an agent write it properly'} · updated {ago(s.updatedAt)}
					{/if}
				</p>
			</header>
			{#if !s.sections.length}
				<p class="dx-soft empty">Nothing on the sheet yet. It fills in from the units the plan covers, starting with the ones worth the most.</p>
			{:else}
				<div class="sections">
					{#each s.sections as sec (sec.unitId)}
						<section class="sec" aria-labelledby={`s-${sec.unitId}`}>
							<h2 id={`s-${sec.unitId}`}>{sec.title}</h2>
							<div class="body"><Markdown text={sec.body} /></div>
							{#if sec.yourMisses.length}
								<div class="misses">
									<h3 class="dx-label">You missed</h3>
									<ul>
										{#each sec.yourMisses as m, i (i)}<li><Markdown text={m} inline /></li>{/each}
									</ul>
								</div>
							{/if}
						</section>
					{/each}
				</div>
			{/if}
		{/if}
	</main>
</div>

<style>
	.frame {
		min-block-size: 100dvh;
		display: grid;
		grid-template-rows: auto 1fr;
	}
	.top {
		position: sticky;
		inset-block-start: 0;
		z-index: 2;
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 8px 10px;
		background: color-mix(in oklch, var(--dx-ground) 88%, transparent);
		border-block-end: 1px solid var(--dx-line);
	}
	.grow {
		flex: 1;
	}
	.paper {
		inline-size: min(1240px, 100%);
		margin-inline: auto;
		padding: 28px 24px 64px;
		display: grid;
		align-content: start;
		gap: 22px;
	}
	.title {
		display: grid;
		gap: 6px;
	}
	.status {
		display: inline-flex;
		align-items: center;
		gap: 8px;
	}
	.empty {
		max-inline-size: 60ch;
	}
	.sections {
		columns: 3 320px;
		column-gap: 14px;
	}
	.sec {
		break-inside: avoid;
		display: grid;
		gap: 8px;
		margin-block-end: 14px;
		padding: 14px 16px 16px;
		border: 1px solid var(--dx-line);
		background: var(--dx-pane-solid);
	}
	h2 {
		margin: 0;
		font-size: 16px;
		font-weight: 600;
		line-height: 1.3;
		text-wrap: balance;
	}
	.body {
		font-size: 14px;
		line-height: 1.5;
		color: var(--dx-ink-2);
	}
	.body :global(ul),
	.body :global(ol) {
		padding-inline-start: 1.2em;
		margin: 0.3em 0;
	}
	.body :global(p) {
		margin: 0.35em 0;
	}
	.body :global(strong) {
		color: var(--dx-ink);
	}
	.misses {
		display: grid;
		gap: 4px;
		padding: 8px 10px;
		border: 1px dashed color-mix(in oklch, var(--dx-a2) 60%, transparent);
		background: color-mix(in oklch, var(--dx-a2) 8%, var(--dx-sunk));
	}
	.misses h3 {
		margin: 0;
		color: var(--dx-a2);
		font-weight: 400;
	}
	.misses ul {
		margin: 0;
		padding-inline-start: 1.1em;
		display: grid;
		gap: 2px;
		font-size: 13.5px;
		color: var(--dx-ink);
	}
	@media (max-width: 600px) {
		.paper {
			padding: 18px 12px 48px;
		}
		.sec {
			padding: 12px;
		}
		.body {
			font-size: 15px;
		}
	}
	@media print {
		:global(html),
		:global(body),
		:global(.root),
		:global(.app) {
			background: #fff !important;
			min-block-size: 0 !important;
		}
		:global(.root > canvas),
		:global(.demo),
		.top {
			display: none !important;
		}
		.frame {
			display: block;
			min-block-size: 0;
		}
		.paper {
			inline-size: 100%;
			padding: 0;
			gap: 8px;
			color: #000;
		}
		.title .dx-title {
			color: #000;
			font-size: 16pt;
		}
		.status {
			display: none;
		}
		.sections {
			columns: 2;
			column-gap: 10pt;
		}
		.sec {
			background: none;
			border: 0.5pt solid #999;
			padding: 6pt 8pt;
			margin-block-end: 6pt;
			gap: 3pt;
		}
		h2 {
			font-size: 10.5pt;
			color: #000;
		}
		.body {
			font-size: 9pt;
			line-height: 1.35;
			color: #000;
		}
		.body :global(strong) {
			color: #000;
		}
		.misses {
			border: 0.5pt dashed #666;
			background: #f2f2f2;
			padding: 3pt 5pt;
		}
		.misses h3,
		.misses ul {
			color: #000;
			font-size: 8.5pt;
		}
	}
	@page {
		margin: 12mm;
	}
</style>
