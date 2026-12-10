<script lang="ts">
	import Camera from '@lucide/svelte/icons/camera';
	import { account } from '#lib/account.svelte.ts';
	import Face from './Face.svelte';
	import PhotoCrop from './PhotoCrop.svelte';

	/**
	 * Your face, to change: tap it (or drop a picture on it) to choose a photo, place it in the crop dialog, and it
	 * uploads at once as the photo of the profile on this computer; "Remove photo" takes an uploaded one away. With
	 * `hold` (no profile yet to put it on) the cropped photo waits in `pending` for the caller to upload after saving
	 * the profile. On phones, "Take a photo" opens the front camera. What went wrong lands in `error`, for the caller
	 * to show where there is room (the slot is only as wide as the face).
	 */
	let {
		name,
		picture = '',
		size = 104,
		hold = false,
		pending = $bindable(null),
		error = $bindable('')
	}: { name: string; picture?: string | null; size?: number; hold?: boolean; pending?: Blob | null; error?: string } = $props();

	let chooser = $state<HTMLInputElement>();
	let camera = $state<HTMLInputElement>();
	let cropping = $state<Blob | null>(null);
	/** The cropped photo on its way up (dimmed meanwhile) or held. */
	let preview = $state('');
	let sent = $state<number | null>(null);
	let removing = $state(false);
	let over = $state(false);
	const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

	const busy = $derived(sent !== null || removing);
	const shown = $derived(preview || picture || '');
	const removable = $derived(!!pending || !!account.local?.picture);

	$effect(() => {
		const url = pending ? URL.createObjectURL(pending) : '';
		if (hold) preview = url;
		return () => {
			if (url) URL.revokeObjectURL(url);
		};
	});

	function chose(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = '';
		if (file) open(file);
	}

	function open(file: File) {
		error = '';
		if (!file.type.startsWith('image/')) {
			error = 'That isn’t a picture. Choose a photo.';
			return;
		}
		cropping = file;
	}

	function drop(e: DragEvent) {
		e.preventDefault();
		over = false;
		const file = e.dataTransfer?.files[0];
		if (file && !busy) open(file);
	}

	async function cropped(photo: Blob) {
		cropping = null;
		if (hold) {
			pending = photo;
			return;
		}
		const url = URL.createObjectURL(photo);
		preview = url;
		sent = 0;
		try {
			await account.savePhoto(photo, (s) => (sent = s));
		} catch (err) {
			error = `Couldn’t save the photo: ${err instanceof Error ? err.message : String(err)}`;
		} finally {
			sent = null;
			preview = '';
			URL.revokeObjectURL(url);
		}
	}

	async function remove() {
		error = '';
		if (pending) {
			pending = null;
			return;
		}
		removing = true;
		try {
			await account.removePhoto();
		} catch (err) {
			error = `Couldn’t remove the photo: ${err instanceof Error ? err.message : String(err)}`;
		} finally {
			removing = false;
		}
	}
</script>

<!-- as wide as the face (a little wider when small), so the links under it wrap instead of pushing the form aside -->
<div class="slot" style:inline-size={`${Math.max(size, 112)}px`}>
	<button
		type="button"
		class="pick"
		class:over
		class:busy
		title={shown ? 'Change your photo' : 'Add a photo'}
		aria-label={shown ? 'Change your photo' : 'Add a photo'}
		disabled={busy}
		onclick={() => chooser?.click()}
		ondragover={(e) => {
			e.preventDefault();
			over = true;
		}}
		ondragleave={() => (over = false)}
		ondrop={drop}
	>
		<Face person={{ name, picture: shown }} {size} />
		<span class="cap" aria-hidden="true"><Camera /></span>
		{#if sent !== null}<span class="sent" aria-hidden="true">{Math.round(sent * 100)}%</span>{/if}
	</button>
	<div class="words">
		{#if sent !== null}
			<span class="dx-faint" role="status">Uploading… {Math.round(sent * 100)}%</span>
		{:else if removing}
			<span class="dx-faint" role="status">Removing…</span>
		{:else}
			<button type="button" class="dx-link" onclick={() => chooser?.click()}>{shown ? 'Change photo' : 'Add a photo'}</button>
			{#if coarse}<button type="button" class="dx-link" onclick={() => camera?.click()}>Take a photo</button>{/if}
			{#if removable}<button type="button" class="dx-link" onclick={remove}>Remove photo</button>{/if}
		{/if}
	</div>
	<!-- two inputs: `capture` alone would skip the photo library on phones -->
	<input bind:this={chooser} class="file" type="file" accept="image/*" onchange={chose} />
	<input bind:this={camera} class="file" type="file" accept="image/*" capture="user" onchange={chose} />
</div>

{#if cropping}
	<PhotoCrop file={cropping} onsave={cropped} oncancel={() => (cropping = null)} />
{/if}

<style>
	.slot {
		display: grid;
		justify-items: center;
		align-content: start;
		gap: 8px;
		flex: none;
	}
	.pick {
		position: relative;
		display: grid;
		padding: 0;
		border: 0;
		border-radius: var(--dx-r);
		background: none;
		cursor: pointer;
	}
	.pick:focus-visible,
	.pick.over {
		box-shadow:
			0 0 0 2px var(--dx-ground),
			0 0 0 4px var(--dx-ink-2);
	}
	.pick:disabled {
		cursor: progress;
	}
	.pick.busy :global(.face) {
		opacity: 0.55;
	}
	.cap {
		position: absolute;
		inset-inline-end: 0;
		inset-block-end: 0;
		display: grid;
		place-items: center;
		inline-size: 30px;
		block-size: 30px;
		border-radius: var(--dx-r-sm);
		background: var(--dx-pane-solid);
		border: 1px solid var(--dx-line-2);
		color: var(--dx-ink);
	}
	.cap :global(svg) {
		inline-size: 15px;
		block-size: 15px;
	}
	.pick:hover .cap {
		border-color: var(--dx-ink-3);
	}
	.sent {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		color: var(--dx-ink);
		font: 400 15px / 1 var(--dx-pixel);
		font-variant-numeric: tabular-nums;
	}
	.words {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 4px 12px;
		font-size: 14px;
		min-block-size: 20px;
	}
	.file {
		display: none;
	}
</style>
