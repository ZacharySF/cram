<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import Download from '@lucide/svelte/icons/download';
	import LinkIcon from '@lucide/svelte/icons/link';
	import Button from '#lib/dx/Button.svelte';
	import Segmented from '#lib/dx/Segmented.svelte';
	import Toggle from '#lib/dx/Toggle.svelte';
	import { cssVars } from '#lib/dx/theme.svelte.ts';
	import TodayShell from '../../TodayShell.svelte';
	import { COURSE } from '../../data.ts';
	import { SHARE_COUNTS } from './data.ts';
	import Scrim from './Scrim.svelte';

	/**
	 * `share/ShareSheet.svelte` as it first opens (nothing published yet), static, inside `dx/Sheet.svelte`'s pane
	 * over today's course shell with the dock closed: scope, what else goes in, name and note, then Download .cram
	 * or Get a link.
	 */
	const SCOPES = [
		{ value: 'all', label: 'Whole course' },
		{ value: 'units', label: 'Some units' },
		{ value: 'branch', label: 'A branch' }
	];
</script>

<div class="dx stack" style={cssVars()}>
	<div class="under"><TodayShell dock={false} /></div>
	<Scrim />
	<div class="sheet dx-pane dx-raised" role="dialog">
		<header>
			<div>
				<h2 class="dx-title">Share {COURSE.code}</h2>
				<p class="dx-hint">Others get the map and the cards and start with fresh progress. Your progress, reviews and quiz answers stay here.</p>
			</div>
			<span class="dx-icon close"><X /></span>
		</header>
		<div class="body">
			<div class="form">
				<div class="dx-field">
					<span class="dx-label">What to share</span>
					<div class="wrap"><Segmented options={SCOPES} value="all" label="What to share" /></div>
					<p class="dx-hint num">{SHARE_COUNTS.units} units and {SHARE_COUNTS.cards} cards.</p>
				</div>

				<div class="dx-field">
					<span class="dx-label">Also include</span>
					<div class="toggles">
						<Toggle checked label="Quizzes" hint="The questions only; your answers and scores stay here." />
						<Toggle label="Chats" hint="Your conversations with the agents, read-only on their side." />
						<Toggle checked label="Exam date" hint="Exam 2, Sun, Dec 20. Classmates usually share it." />
						<Toggle
							label="Source files"
							hint="7 files, 18.4 MB. Only if you may share them: textbooks are usually copyrighted. Page references go either way."
						/>
					</div>
				</div>

				<div class="two">
					<label class="dx-field">
						<span class="dx-label">Your name</span>
						<input class="dx-input" value="Zachary" />
						<span class="dx-hint">Shown as “from Zachary”. Remembered on this device.</span>
					</label>
					<label class="dx-field">
						<span class="dx-label">Note <span class="dx-faint">(optional)</span></span>
						<textarea class="dx-textarea" rows="2" placeholder="Chapters 12–16, the way Prof. Lee teaches them."></textarea>
					</label>
				</div>
			</div>
		</div>
		<footer>
			<Button variant="secondary">{#snippet icon()}<Download />{/snippet}Download .cram</Button>
			<Button variant="primary">{#snippet icon()}<LinkIcon />{/snippet}Get a link</Button>
		</footer>
	</div>
</div>

<style>
	.stack {
		position: relative;
		overflow: hidden;
	}
	.under {
		position: absolute;
		inset: 0;
	}
	.under > :global(*) {
		inline-size: 100%;
		block-size: 100%;
	}
	/* dx/Sheet.svelte at 1440×900: 6vh from the top, 640 wide */
	.sheet {
		position: absolute;
		z-index: 6;
		inset-block-start: 54px;
		inset-inline: 0;
		margin-inline: auto;
		inline-size: 640px;
		max-block-size: 792px;
		display: grid;
		grid-template-rows: auto minmax(0, 1fr) auto;
	}
	header {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 12px;
		padding: 18px 18px 14px 22px;
		border-block-end: 1px solid var(--dx-line);
	}
	header p {
		margin-block-start: 6px;
		max-inline-size: 60ch;
	}
	.body {
		overflow: hidden;
		padding: 18px 22px 22px;
	}
	footer {
		display: flex;
		justify-content: flex-end;
		align-items: center;
		gap: 10px;
		padding: 12px 18px;
		border-block-start: 1px solid var(--dx-line);
	}
	.form {
		display: grid;
		gap: 18px;
	}
	.wrap {
		display: flex;
		flex-wrap: wrap;
	}
	.toggles {
		display: grid;
		gap: 6px;
	}
	.two {
		display: grid;
		grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr);
		gap: 14px;
		align-items: start;
	}
</style>
