<script lang="ts">
	import ClipboardPaste from '@lucide/svelte/icons/clipboard-paste';
	import FileText from '@lucide/svelte/icons/file-text';
	import Globe from '@lucide/svelte/icons/globe';
	import Link from '@lucide/svelte/icons/link';
	import Paperclip from '@lucide/svelte/icons/paperclip';
	import X from '@lucide/svelte/icons/x';
	import Zap from '@lucide/svelte/icons/zap';
	import Button from '#lib/dx/Button.svelte';
	import Sheet from '#lib/dx/Sheet.svelte';
	import { dissolve } from '#lib/dx/dither.ts';
	import { api } from '#lib/api/client.ts';
	import { live, message } from '#lib/api/events.svelte.ts';
	import { ui } from '#lib/ui.svelte.ts';
	import { Material, type Item } from './newcourse/draft.svelte.ts';

	/**
	 * Quick cram, one short sheet: what to go over, and optionally something to go from (pasted text, files, links).
	 * Start sends it all in one go: the server checks every link first, makes a light course whose one unit is the
	 * topic with the material as its sources, starts the usual Tutor chat with the topic as the first message, and
	 * makes nothing at all when any of that fails. Then the chat opens in the dock, on the course's map. Without omp
	 * it is made all the same: the chat waits with the topic for when the tutor is back.
	 */
	const close = () => (ui.quickCram = false);

	const material = new Material();
	let topic = $state('');
	let pasting = $state(false);
	let pasted = $state('');
	let linking = $state(false);
	let checking = $state(false);
	let url = $state('');
	let linkError = $state<string | null>(null);
	let files = $state<HTMLInputElement>();
	let pasteField = $state<HTMLTextAreaElement>();
	let urlField = $state<HTMLInputElement>();
	let busy = $state(false);
	let error = $state<string | null>(null);

	const agentOff = $derived(live.agent.value?.available === false);
	const ready = $derived(!!topic.trim());

	/** Pasted text goes in as a notes file, like any other material. */
	function addPasted() {
		const text = pasted.trim();
		if (!text) return;
		const n = material.files.filter((f) => f.file.name.startsWith('Pasted notes')).length;
		material.addFiles([new File([text], n ? `Pasted notes ${n + 1}.md` : 'Pasted notes.md', { type: 'text/markdown' })]);
		pasted = '';
		pasting = false;
	}

	/** Adds what's in the link field; false when the link can't be a source (the field says why). */
	async function addLink(): Promise<boolean> {
		if (!url.trim() || checking) return !url.trim();
		checking = true;
		linkError = await material.addLink(url);
		checking = false;
		if (linkError) return false;
		url = '';
		urlField?.focus();
		return true;
	}

	function name(it: Item): string {
		return it.kind === 'link' ? it.title || it.url.replace(/^https?:\/\//, '') : it.file.name;
	}

	async function start() {
		if (busy || !ready) return;
		// what's still in the paste box or the link field comes along
		addPasted();
		if (!(await addLink())) return;
		error = null;
		busy = true;
		try {
			const q = await api.createQuick(
				{ topic: topic.trim(), links: material.links.map((l) => ({ url: l.url, title: l.title })) },
				material.files.filter((f) => !f.error).map((f) => f.file)
			);
			void live.courses.load();
			live.course(q.course.id).upsertChat(q.chat);
			close();
			if (agentOff) ui.say('Made. omp is off, so the tutor starts on it once omp runs; you can add cards by hand meanwhile.');
			ui.dock.open({ courseId: q.course.id, chatId: q.chat.id, focus: true });
		} catch (err) {
			error = message(err);
		}
		busy = false;
	}
</script>

<Sheet title="Quick cram" about="Go over one thing with the tutor, no course to set up." onclose={close} width={600}>
	<div class="form">
		<label class="dx-field">
			<span class="dx-label">What do you want to go over?</span>
			<input
				class="dx-input topic"
				bind:value={topic}
				placeholder="Eigenvalues, for tomorrow’s quiz"
				autocomplete="off"
				enterkeyhint="go"
				disabled={busy}
				onkeydown={(e) => {
					if (e.key === 'Enter') {
						e.preventDefault();
						void start();
					}
				}}
			/>
		</label>

		<div class="dx-field">
			<span class="dx-label">Anything to go from? <span class="dx-faint">(optional)</span></span>
			<div class="doors">
				<button
					type="button"
					class="dx-chip"
					aria-pressed={pasting}
					onclick={() => {
						pasting = !pasting;
						if (pasting) queueMicrotask(() => pasteField?.focus());
					}}><ClipboardPaste size={14} aria-hidden="true" />Paste text</button
				>
				<button type="button" class="dx-chip" onclick={() => files?.click()}><Paperclip size={14} aria-hidden="true" />Files</button>
				<button
					type="button"
					class="dx-chip"
					aria-pressed={linking}
					onclick={() => {
						linking = !linking;
						if (linking) queueMicrotask(() => urlField?.focus());
					}}><Link size={14} aria-hidden="true" />Link</button
				>
			</div>
			<input bind:this={files} type="file" multiple hidden accept=".pdf,.doc,.docx,.ppt,.pptx,.key,.odt,.odp,.rtf,.txt,.md,.epub,.tex,.html,image/*" onchange={(e) => (material.addFiles(e.currentTarget.files), (e.currentTarget.value = ''))} />
		</div>

		{#if pasting}
			<div class="dx-field more" transition:dissolve={{ duration: 140 }}>
				<textarea bind:this={pasteField} class="dx-textarea" bind:value={pasted} rows="4" aria-label="Text to go over" placeholder="Paste notes, a problem, a passage from the textbook…"></textarea>
				<div class="row">
					<span class="dx-hint">It goes in as notes the tutor reads.</span>
					<Button onclick={addPasted} disabled={!pasted.trim()}>Add text</Button>
				</div>
			</div>
		{/if}

		{#if linking}
			<div class="dx-field more" transition:dissolve={{ duration: 140 }}>
				<div class="row">
					<input
						bind:this={urlField}
						class="dx-input"
						type="url"
						inputmode="url"
						bind:value={url}
						placeholder="https://…"
						aria-label="A web page or video"
						aria-invalid={linkError ? 'true' : undefined}
						autocomplete="off"
						onkeydown={(e) => {
							if (e.key === 'Enter') {
								e.preventDefault();
								void addLink();
							}
						}}
					/>
					<Button onclick={() => void addLink()} disabled={!url.trim()} busy={checking}>Add link</Button>
				</div>
				{#if linkError}<p class="dx-hint bad" role="alert">{linkError}</p>{/if}
			</div>
		{/if}

		{#if material.items.length}
			<ul class="items" aria-label="Added">
				{#each material.items as it (it.key)}
					<li class="dx-chip" class:bad={!!it.error} title={it.error || name(it)} transition:dissolve={{ duration: 140 }}>
						{#if it.kind === 'link'}<Globe size={13} aria-hidden="true" />{:else}<FileText size={13} aria-hidden="true" />{/if}
						<span class="name">{name(it)}</span>
						<button type="button" class="x" aria-label={`Remove ${name(it)}`} disabled={busy} onclick={() => material.remove(it.key)}><X size={12} /></button>
					</li>
				{/each}
			</ul>
		{/if}

		{#if error}<div class="dx-error" role="alert"><span>{error}</span></div>{/if}
		{#if agentOff}<p class="dx-hint">omp is off. Start still makes it, and the tutor takes it from there once omp runs.</p>{/if}
	</div>

	{#snippet footer()}
		<span class="dx-hint grow">The tutor reads what you add and teaches it in about 20 minutes.</span>
		<span class="acts">
			<Button variant="quiet" onclick={close} disabled={busy}>Cancel</Button>
			<Button variant="primary" onclick={start} disabled={!ready} {busy}>
				{#snippet icon()}<Zap />{/snippet}
				{busy ? 'Setting up…' : 'Start cramming'}
			</Button>
		</span>
	{/snippet}
</Sheet>

<style>
	.form {
		display: grid;
		gap: 18px;
	}
	.topic {
		min-block-size: 48px;
		font-size: 17px;
	}
	.doors {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.doors .dx-chip {
		min-block-size: 34px;
		padding-inline: 12px 14px;
		font-size: 13px;
	}
	.more {
		gap: 8px;
	}
	.row {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	.row .dx-hint {
		flex: 1;
	}
	.bad {
		--tone: var(--dx-a2);
	}
	p.bad {
		color: var(--dx-a2);
	}
	.items {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.items .dx-chip {
		max-inline-size: 100%;
		min-block-size: 30px;
		padding-inline-end: 6px;
	}
	.items .name {
		overflow: hidden;
		text-overflow: ellipsis;
		max-inline-size: 28ch;
	}
	.x {
		display: inline-grid;
		place-items: center;
		inline-size: 20px;
		block-size: 20px;
		padding: 0;
		border: 0;
		border-radius: var(--dx-r);
		background: none;
		color: var(--dx-ink-3);
		cursor: pointer;
	}
	.x:hover {
		color: var(--dx-ink);
		background: var(--dx-line);
	}
	.grow {
		flex: 1;
		min-inline-size: 16ch;
	}
	.acts {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	@media (max-width: 600px) {
		.grow {
			display: none;
		}
		.acts {
			flex: 1;
		}
		.acts :global(.btn.primary) {
			flex: 1;
		}
	}
</style>
