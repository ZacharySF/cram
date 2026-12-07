<script lang="ts">
	import { tick } from 'svelte';
	import FileUp from '@lucide/svelte/icons/file-up';
	import Button from '#lib/dx/Button.svelte';
	import Loader from '#lib/dx/Loader.svelte';
	import Sheet from '#lib/dx/Sheet.svelte';
	import ImportPreviewCard from './ImportPreviewCard.svelte';
	import { api } from '#lib/api/client.ts';
	import { message } from '#lib/api/events.svelte.ts';
	import type { ImportPreview } from '#lib/api/bindings.ts';
	import { dragsFiles, isCram } from '#lib/share.ts';
	import { ui } from '#lib/ui.svelte.ts';

	/** Import: a `.cram` file (picked or dropped) or a share link, then the preview card and one action. */
	const start = ui.importing?.file ?? null;
	let link = $state('');
	let preview = $state<ImportPreview | null>(null);
	let busy = $state(false);
	let error = $state<string | null>(null);
	let over = $state(false);
	let fileInput = $state<HTMLInputElement>();
	let shown = $state<HTMLElement>();

	const close = () => (ui.importing = null);

	async function look(from: File | string) {
		error = null;
		if (typeof from !== 'string' && !isCram(from)) {
			error = `${from.name} isn’t a .cram file. Courses are shared as .cram files or links.`;
			return;
		}
		if (typeof from === 'string' && !from.trim()) return;
		busy = true;
		try {
			preview = await api.importPreview(typeof from === 'string' ? from.trim() : from);
			// what had focus (the file button, the link field) is gone: move it to the card's action
			await tick();
			shown?.querySelector<HTMLElement>('footer button:last-of-type')?.focus();
		} catch (e) {
			error = `Couldn’t open it: ${message(e)}`;
		} finally {
			busy = false;
		}
	}

	if (start) void look(start);

	function drop(e: DragEvent) {
		if (!dragsFiles(e)) return;
		e.preventDefault();
		over = false;
		const f = e.dataTransfer?.files[0];
		if (f) void look(f);
	}
</script>

<Sheet title={preview ? 'Add a shared course' : 'Import a course'} about={preview ? undefined : 'From a .cram file or a share link. You see what’s inside before anything is added.'} onclose={close} width={620}>
	{#if preview}
		<div bind:this={shown}><ImportPreviewCard {preview} oncancel={close} ondone={close} /></div>
	{:else}
		<div class="pick">
			<div
				class="zone"
				class:over
				role="group"
				aria-label="Drop a .cram file"
				ondragover={(e) => {
					if (!dragsFiles(e)) return;
					e.preventDefault();
					over = true;
				}}
				ondragleave={() => (over = false)}
				ondrop={drop}
			>
				<FileUp size={20} aria-hidden="true" />
				<p class="dx-soft">Drop a <code>.cram</code> file here, or</p>
				<Button variant="secondary" disabled={busy} onclick={() => fileInput?.click()}>Choose a file…</Button>
				<input
					bind:this={fileInput}
					class="sr-only"
					type="file"
					accept=".cram,application/zip"
					tabindex="-1"
					aria-hidden="true"
					onchange={(e) => {
						const f = e.currentTarget.files?.[0];
						e.currentTarget.value = '';
						if (f) void look(f);
					}}
				/>
			</div>

			<form
				class="url"
				onsubmit={(e) => {
					e.preventDefault();
					void look(link);
				}}
			>
				<label class="dx-field">
					<span class="dx-label">Or paste a share link</span>
					<input class="dx-input" type="text" inputmode="url" bind:value={link} placeholder="https://cram.songseeker.cc/s/…" autocomplete="off" spellcheck="false" />
				</label>
				<Button variant="primary" type="submit" {busy} disabled={!link.trim() || busy}>Look inside</Button>
			</form>

			{#if busy && !link.trim()}<p class="dx-hint wait"><Loader kind="breathe" size={10} label="Opening" /> Opening the file…</p>{/if}
			{#if error}<div class="dx-error" role="alert"><span>{error}</span></div>{/if}
		</div>
	{/if}
</Sheet>

<style>
	.pick {
		display: grid;
		gap: 18px;
	}
	.zone {
		display: grid;
		justify-items: center;
		gap: 10px;
		padding: 26px 16px;
		border: 1px dashed var(--dx-line-3);
		background: var(--dx-sunk);
		text-align: center;
		color: var(--dx-ink-3);
		transition: border-color 140ms var(--dx-ease);
	}
	.zone.over {
		border-color: var(--dx-accent);
		color: var(--dx-accent-ink);
	}
	code {
		font-family: var(--dx-mono);
		font-size: 12.5px;
		color: var(--dx-ink);
	}
	.url {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: end;
		gap: 8px;
	}
	.wait {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	@media (max-width: 600px) {
		.url {
			grid-template-columns: 1fr;
		}
	}
</style>
