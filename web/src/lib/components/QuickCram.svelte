<script lang="ts">
	import ClipboardPaste from '@lucide/svelte/icons/clipboard-paste';
	import FileText from '@lucide/svelte/icons/file-text';
	import Globe from '@lucide/svelte/icons/globe';
	import Link from '@lucide/svelte/icons/link';
	import Paperclip from '@lucide/svelte/icons/paperclip';
	import X from '@lucide/svelte/icons/x';
	import Zap from '@lucide/svelte/icons/zap';
	import { goto } from '$app/navigation';
	import Button from '#lib/dx/Button.svelte';
	import Sheet from '#lib/dx/Sheet.svelte';
	import { dissolve } from '#lib/dx/dither.ts';
	import { api } from '#lib/api/client.ts';
	import { live, message } from '#lib/api/events.svelte.ts';
	import type { QuickCram } from '#lib/api/bindings.ts';
	import { ui } from '#lib/ui.svelte.ts';
	import { Material, linkOk, type Item } from './newcourse/draft.svelte.ts';

	/**
	 * Quick cram, one short sheet: what to go over, and optionally something to go from (pasted text, files, links,
	 * sent the way New course sends material). Start makes a light course whose one unit is the topic, sends the
	 * material, starts the usual Tutor chat on that unit with the topic as the first message, and opens it.
	 */
	const close = () => (ui.quickCram = false);

	const material = new Material();
	let topic = $state('');
	let pasting = $state(false);
	let pasted = $state('');
	let linking = $state(false);
	let url = $state('');
	let linkError = $state<string | null>(null);
	let files = $state<HTMLInputElement>();
	let pasteField = $state<HTMLTextAreaElement>();
	let urlField = $state<HTMLInputElement>();
	let busy = $state<'' | 'make' | 'material' | 'tutor'>('');
	let error = $state<string | null>(null);
	let made = $state<QuickCram | null>(null);

	const agentOff = $derived(live.agent.value?.available === false);
	const ready = $derived(!!topic.trim() && !agentOff);
	const busyLabel = $derived(busy === 'make' ? 'Setting up…' : busy === 'material' ? 'Sending what you added…' : busy === 'tutor' ? 'Starting the tutor…' : '');

	/** Pasted text goes in as a notes file, like any other material. */
	function addPasted(): boolean {
		const text = pasted.trim();
		if (!text) return false;
		const n = material.files.filter((f) => f.file.name.startsWith('Pasted notes')).length;
		material.addFiles([new File([text], n ? `Pasted notes ${n + 1}.md` : 'Pasted notes.md', { type: 'text/markdown' })]);
		pasted = '';
		pasting = false;
		return true;
	}

	function withScheme(u: string): string {
		const t = u.trim();
		return /^[\w-]+(\.[\w-]+)+/.test(t) && !/^https?:/i.test(t) ? `https://${t}` : t;
	}

	function addLink(): boolean {
		if (!url.trim()) return false;
		if (!material.addLink(withScheme(url))) {
			linkError = 'That isn’t a web address. Paste a link that starts with https://.';
			return false;
		}
		url = '';
		linkError = null;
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
		if (url.trim() && !addLink()) return;
		error = null;
		try {
			if (!made) {
				busy = 'make';
				made = await api.createQuick({ topic: topic.trim() });
				void live.courses.load();
			}
			const q = made;
			busy = 'material';
			const failed = await material.send(q.course.id);
			if (failed) {
				error = `${failed === 1 ? 'One thing' : `${failed} things`} didn’t go. Remove ${failed === 1 ? 'it' : 'them'}, or try again.`;
				busy = '';
				return;
			}
			busy = 'tutor';
			const chat = await api.createChat({ courseId: q.course.id, role: 'tutor', unitIds: [q.unit.id], message: topic.trim() });
			live.course(q.course.id).upsertChat(chat);
			close();
			ui.dock.open({ courseId: q.course.id, chatId: chat.id, focus: true });
		} catch (err) {
			error = message(err);
		}
		busy = '';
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
				disabled={!!made}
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
								addLink();
							}
						}}
					/>
					<Button onclick={addLink} disabled={!url.trim()}>Add link</Button>
				</div>
				{#if linkError}<p class="dx-hint bad" role="alert">{linkError}</p>{:else if url.trim() && !linkOk(withScheme(url))}<p class="dx-hint">Starts with https://</p>{/if}
			</div>
		{/if}

		{#if material.items.length}
			<ul class="items" aria-label="Added">
				{#each material.items as it (it.key)}
					<li class="dx-chip" class:bad={it.error || it.status === 'failed'} title={it.error || name(it)} transition:dissolve={{ duration: 140 }}>
						{#if it.kind === 'link'}<Globe size={13} aria-hidden="true" />{:else}<FileText size={13} aria-hidden="true" />{/if}
						<span class="name">{name(it)}</span>
						{#if it.status === 'sent'}<span class="dx-faint">added</span>{:else if it.status === 'sending'}<span class="dx-faint">sending…</span>{/if}
						{#if it.status !== 'sent' && it.status !== 'sending'}
							<button type="button" class="x" aria-label={`Remove ${name(it)}`} onclick={() => material.remove(it.key)}><X size={12} /></button>
						{/if}
					</li>
				{/each}
			</ul>
		{/if}

		{#if error}<div class="dx-error" role="alert"><span>{error}</span></div>{/if}
		{#if agentOff}<p class="dx-hint">The agents are off. A quick cram is all tutor, so start omp first.</p>{/if}
	</div>

	{#snippet footer()}
		<span class="dx-hint grow">The tutor reads what you add and teaches it in about 20 minutes.</span>
		<span class="acts">
			<Button variant="quiet" onclick={close} disabled={!!busy}>Cancel</Button>
			<Button variant="primary" onclick={start} disabled={!ready} busy={!!busy}>
				{#snippet icon()}<Zap />{/snippet}
				{busyLabel || 'Start cramming'}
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
