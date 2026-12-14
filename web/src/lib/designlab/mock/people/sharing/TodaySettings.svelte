<script lang="ts">
	import Share2 from '@lucide/svelte/icons/share-2';
	import Button from '#lib/dx/Button.svelte';
	import Segmented from '#lib/dx/Segmented.svelte';
	import Slider from '#lib/dx/Slider.svelte';
	import Toggle from '#lib/dx/Toggle.svelte';
	import { DOT_STYLES, theme } from '#lib/dx/theme.svelte.ts';
	import { PALETTES } from '#lib/dx/palettes.ts';
	import { pct } from '#lib/format.ts';
	import TodayShell from '../../TodayShell.svelte';

	/**
	 * `routes/c/[id]/(shell)/settings/+page.svelte`, static, scrolled to where sharing lives: the end of Progress,
	 * Agents, Save, then Sharing (only Share…), This device and Delete. Nothing says who can see the course.
	 */
	const palettes = Object.entries(PALETTES).map(([value, p]) => ({ value, label: p.name }));
	const dots = DOT_STYLES.map((d) => ({ value: d as string, label: d === 'fine' ? 'Fine' : 'Mesh' }));
</script>

<TodayShell active="settings">
	<section class="page dx-pane">
		<div class="scrolled">
			<div class="form">
				<fieldset>
					<legend class="dx-label">Progress</legend>
					<div class="dx-field">
						<span class="dx-label">Checkpoint pass mark</span>
						<Slider value={0.8} min={0.5} max={1} step={0.05} label="Pass mark" format={pct} />
						<span class="dx-hint">Score a checkpoint needs to master its unit.</span>
					</div>
					<div class="dx-field">
						<span class="dx-label">Prerequisites</span>
						<Segmented
							options={[
								{ value: 'strict', label: 'Locked until mastered' },
								{ value: 'soft', label: 'Open, with a note' }
							]}
							value="strict"
							label="Gating"
						/>
						<span class="dx-hint">A unit stays locked until everything it needs is mastered.</span>
					</div>
				</fieldset>

				<fieldset>
					<legend class="dx-label">Agents</legend>
					<label class="dx-field">
						<span class="dx-label">Model</span>
						<select class="dx-select"><option>omp’s default</option></select>
						<span class="dx-hint">Used by every agent in this course.</span>
					</label>
				</fieldset>

				<div class="save"><Button variant="secondary">Save course settings</Button></div>
			</div>

			<div class="form">
				<fieldset>
					<legend class="dx-label">Sharing</legend>
					<div class="dx-field">
						<span class="dx-label">Share this course</span>
						<p class="line">Send it as a <code>.cram</code> file or a link. Others start with fresh progress; yours stays here.</p>
						<div class="save"><Button variant="secondary">{#snippet icon()}<Share2 />{/snippet}Share…</Button></div>
					</div>
				</fieldset>

				<fieldset>
					<legend class="dx-label">This device</legend>
					<div class="dx-field">
						<span class="dx-label">Palette</span>
						<Segmented options={palettes} value={theme.world} label="Palette" />
						<span class="dx-hint">{theme.p.about}</span>
					</div>
					<div class="dx-field">
						<span class="dx-label">Dots</span>
						<Segmented options={dots} value={theme.dots} label="Dot style" />
					</div>
					<Toggle checked={theme.motion === 'reduce'} label="Reduce motion" hint="Dissolves become instant. Your system setting is followed either way." />
				</fieldset>

				<fieldset class="danger">
					<legend class="dx-label">Delete the course</legend>
					<span class="dx-link">Delete this course…</span>
				</fieldset>
			</div>
		</div>
	</section>
</TodayShell>

<style>
	.page {
		position: absolute;
		inset: 0;
		overflow: hidden;
		padding: 0 24px 48px;
	}
	/* the page scrolled past Course, Time and Memory */
	.scrolled {
		display: grid;
		align-content: start;
		gap: 24px;
		margin-block-start: -64px;
	}
	.form {
		display: grid;
		gap: 18px;
		max-inline-size: 760px;
	}
	fieldset {
		margin: 0;
		padding: 16px 18px 18px;
		border: 1px solid var(--dx-line);
		background: var(--dx-pane-solid);
		display: grid;
		gap: 16px;
		min-inline-size: 0;
	}
	legend {
		padding: 0 6px;
	}
	.save {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.line {
		font-size: 13.5px;
		color: var(--dx-ink-2);
		line-height: 1.5;
	}
	code {
		font-family: var(--dx-mono);
		font-size: 12.5px;
		color: var(--dx-ink);
	}
	.danger {
		border-style: dashed;
	}
</style>
