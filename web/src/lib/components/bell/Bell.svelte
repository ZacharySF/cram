<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import Layers from '@lucide/svelte/icons/layers';
	import CalendarClock from '@lucide/svelte/icons/calendar-clock';
	import RefreshCw from '@lucide/svelte/icons/refresh-cw';
	import X from '@lucide/svelte/icons/x';
	import { goto } from '$app/navigation';
	import Button from '#lib/dx/Button.svelte';
	import Sheet from '#lib/dx/Sheet.svelte';
	import { dissolve } from '#lib/dx/dither.ts';
	import Face from '#lib/components/account/Face.svelte';
	import ImportPreviewCard from '#lib/components/share/ImportPreviewCard.svelte';
	import { api } from '#lib/api/client.ts';
	import { live, message } from '#lib/api/events.svelte.ts';
	import type { ImportPreview, InboxItem } from '#lib/api/bindings.ts';
	import { reviewUnits } from '#lib/actions.ts';
	import { ui } from '#lib/ui.svelte.ts';
	import { bell } from './bell.svelte.ts';
	import type { BellItem } from './inbox.ts';

	/**
	 * The bell: whoever places it draws the button (`trigger`, given the unread count and the toggle), so it looks like
	 * the icons beside it; this opens the inbox under it, or beside the pane it sits in (`side`, the course rail). The
	 * inbox lists cards ready to review per course (Begin reviews them), newer revisions of courses from a share link
	 * (Open shows the course with its Update line), courses friends shared (Open shows the import preview, × dismisses),
	 * incoming friend requests (Open goes to Friends) and exams in the next three days (Plan). Opening it reads
	 * everything; what was new stays marked until it closes. It reads again when it appears, when the window comes back
	 * into focus and every five minutes.
	 */
	let { trigger, side = false }: { trigger: Snippet<[{ unread: number; open: boolean; toggle: (e: MouseEvent) => void }]>; side?: boolean } = $props();

	const REFRESH_MS = 5 * 60_000;

	$effect(() => {
		bell.ensure();
	});
	$effect(() => {
		const again = () => void untrack(() => bell.refresh());
		again();
		const timer = setInterval(again, REFRESH_MS);
		addEventListener('focus', again);
		return () => {
			clearInterval(timer);
			removeEventListener('focus', again);
		};
	});

	let open = $state(false);
	/** What was unread when the inbox opened: it keeps its mark while the inbox shows. */
	let fresh = $state<Set<string>>(new Set());
	const freshShown = $derived(bell.items.filter((i) => fresh.has(i.id)).length);
	let anchor: HTMLElement | null = null;
	let panel = $state<HTMLElement>();

	function toggle(e: MouseEvent) {
		if (open) return close();
		anchor = e.currentTarget as HTMLElement;
		fresh = new Set(bell.items.filter((i) => !(i.id in bell.read)).map((i) => i.id));
		open = true;
		bell.readAll();
	}
	function close() {
		if (!open) return;
		open = false;
		// what came in while it was open was seen too
		bell.readAll();
	}

	$effect(() => {
		if (!open) return;
		const away = (e: PointerEvent) => {
			if (!panel?.contains(e.target as Node) && !anchor?.contains(e.target as Node)) close();
		};
		const key = (e: KeyboardEvent) => {
			if (e.key !== 'Escape') return;
			close();
			anchor?.focus();
		};
		addEventListener('pointerdown', away);
		addEventListener('keydown', key);
		return () => {
			removeEventListener('pointerdown', away);
			removeEventListener('keydown', key);
		};
	});

	const WIDTH = 400;
	let at = $state<{ top: number; left: number } | null>(null);
	/** Under the trigger, its right edges lined up; with `side`, beside the pane the trigger sits in. Inside the window. */
	function place(el: HTMLElement) {
		if (!anchor) return;
		const r = anchor.getBoundingClientRect();
		const width = Math.min(WIDTH, innerWidth - 16);
		let left = r.right - width;
		let top = r.bottom + 8;
		if (side) {
			left = (anchor.closest('.dx-pane')?.getBoundingClientRect().right ?? r.right) + 8;
			top = r.top;
		}
		at = {
			left: Math.max(8, Math.min(left, innerWidth - width - 8)),
			top: Math.max(8, Math.min(top, innerHeight - el.offsetHeight - 8))
		};
	}
	function follow(el: HTMLElement) {
		const again = () => place(el);
		again();
		const size = new ResizeObserver(again);
		size.observe(el);
		addEventListener('resize', again);
		addEventListener('scroll', again, true);
		return () => {
			size.disconnect();
			removeEventListener('resize', again);
			removeEventListener('scroll', again, true);
		};
	}
	/** The inbox's layer lives at the app root (where the theme's variables are), out of any pane that clips. */
	function portal(layer: HTMLElement) {
		(layer.closest('.dx.root') ?? document.body).append(layer);
		return () => layer.remove();
	}

	let opening = $state<string | null>(null);
	let preview = $state<{ item: InboxItem; preview: ImportPreview } | null>(null);

	async function act(it: BellItem) {
		if (it.kind === 'share') {
			if (opening) return;
			opening = it.id;
			try {
				preview = { item: it.share, preview: await api.openInbox(it.share.id) };
				close();
			} catch (e) {
				ui.say(`Couldn’t open ${it.share.code || it.share.title}: ${message(e)}`);
			} finally {
				opening = null;
			}
			return;
		}
		close();
		if (it.kind === 'due') reviewUnits(it.courseId);
		else if (it.kind === 'friend') void goto('/friends');
		else if (it.kind === 'update') {
			// "Later" on the map's line is forgotten: the learner came for it
			live.course(it.courseId).updateLater = 0;
			void goto(`/c/${it.courseId}`);
		} else void goto(`/c/${it.courseId}/progress`);
	}

	const VERB: Record<BellItem['kind'], string> = { due: 'Begin', update: 'Open', share: 'Open', friend: 'Open', exam: 'Plan' };
</script>

{@render trigger({ unread: bell.unread, open, toggle })}

<div class="layer" {@attach portal}>
	{#if open}
		<div
			bind:this={panel}
			class="inbox dx-pane dx-raised"
			role="dialog"
			aria-label="Inbox"
			style:inset-block-start={at ? `${at.top}px` : null}
			style:inset-inline-start={at ? `${at.left}px` : null}
			style:visibility={at ? null : 'hidden'}
			{@attach follow}
			transition:dissolve={{ duration: 140 }}
		>
			<header>
				<h2>Inbox</h2>
				<span class="dx-label num">{freshShown ? `${freshShown} new` : 'Nothing new'}</span>
			</header>
			{#if bell.items.length}
				<ul>
					{#each bell.items as it (it.id)}
						<li class:fresh={fresh.has(it.id)}>
							{#if it.kind === 'share'}
								<Face person={it.share.from} size={34} />
							{:else if it.kind === 'friend'}
								<Face person={it.request.person} size={34} />
							{:else}
								<span class="glyph" class:warm={it.kind === 'exam'} aria-hidden="true">
									{#if it.kind === 'due'}<Layers />{:else if it.kind === 'update'}<RefreshCw />{:else}<CalendarClock />{/if}
								</span>
							{/if}
							<span class="what">
								<strong>{it.title}</strong>
								<span class="dx-soft">{it.detail}</span>
							</span>
							<span class="acts">
								<Button variant={it.kind === 'due' ? 'primary' : 'secondary'} busy={opening === it.id} disabled={opening !== null && opening !== it.id} onclick={() => act(it)}>{VERB[it.kind]}</Button>
								{#if it.kind === 'share'}
									<button type="button" class="dx-icon x" title="Dismiss" aria-label={`Dismiss ${it.share.code || it.share.title} from ${it.share.from.name}`} onclick={() => bell.dismiss(it.share.id)}><X /></button>
								{/if}
							</span>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="empty dx-soft">All caught up.</p>
			{/if}
		</div>
	{/if}
</div>

{#if preview}
	<Sheet title="Add a shared course" onclose={() => (preview = null)} width={620}>
		<ImportPreviewCard
			preview={preview.preview}
			oncancel={() => (preview = null)}
			ondone={() => {
				// once it's in your courses it has done its job in the inbox
				if (preview) bell.dismiss(preview.item.id);
				preview = null;
			}}
		/>
	</Sheet>
{/if}

<style>
	.layer {
		display: contents;
	}
	.inbox {
		position: fixed;
		z-index: 50;
		inline-size: min(400px, calc(100vw - 16px));
		max-block-size: calc(100dvh - 16px);
		overflow-y: auto;
		box-sizing: border-box;
		display: grid;
		align-content: start;
	}
	header {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 12px;
		padding: 14px 16px 12px;
		border-block-end: 1px solid var(--dx-line);
	}
	h2 {
		margin: 0;
		font-size: 15px;
		font-weight: 600;
		color: var(--dx-ink);
	}
	ul {
		list-style: none;
		margin: 0;
		padding: 2px 0;
	}
	li {
		position: relative;
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 12px 16px;
	}
	li + li {
		border-block-start: 1px solid var(--dx-line);
	}
	/* new since the inbox was last opened: a small accent square at the edge */
	li.fresh::before {
		content: '';
		position: absolute;
		inset-inline-start: 6px;
		inset-block-start: 50%;
		translate: 0 -50%;
		inline-size: 4px;
		block-size: 4px;
		border-radius: 1px;
		background: var(--dx-accent);
	}
	li > :global(:first-child) {
		flex: none;
	}
	.glyph {
		display: inline-grid;
		place-items: center;
		inline-size: 34px;
		block-size: 34px;
		flex: none;
		border-radius: var(--dx-r);
		background: color-mix(in oklch, var(--dx-accent) 18%, transparent);
		color: var(--dx-accent-ink);
	}
	.glyph.warm {
		background: color-mix(in oklch, var(--dx-a2) 18%, transparent);
		color: var(--dx-a2);
	}
	.glyph :global(svg) {
		inline-size: 16px;
		block-size: 16px;
	}
	.what {
		flex: 1;
		min-inline-size: 0;
		display: grid;
		gap: 1px;
		font-size: 12.5px;
		line-height: 1.35;
	}
	strong {
		font-size: 13.5px;
		font-weight: 600;
		color: var(--dx-ink);
		overflow-wrap: anywhere;
	}
	.acts {
		display: flex;
		align-items: center;
		gap: 2px;
		flex: none;
	}
	.x {
		margin-inline-end: -8px;
	}
	.empty {
		margin: 0;
		padding: 18px 16px 20px;
		font-size: 13px;
	}
</style>
