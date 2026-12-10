<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import Button from '#lib/dx/Button.svelte';
	import Sheet from '#lib/dx/Sheet.svelte';
	import Face from '#lib/components/account/Face.svelte';
	import ImportPreviewCard from '#lib/components/share/ImportPreviewCard.svelte';
	import { api } from '#lib/api/client.ts';
	import { message } from '#lib/api/events.svelte.ts';
	import type { ImportPreview, InboxItem } from '#lib/api/bindings.ts';
	import { account } from '#lib/account.svelte.ts';
	import { ago } from '#lib/format.ts';
	import { ui } from '#lib/ui.svelte.ts';

	/**
	 * Home's "Shared with you": courses friends sent, each with the sender's face, the code, title and note. Open shows
	 * the import preview (the same card as Import); the quiet × drops it from the row. Nothing shows when signed out
	 * or when nothing was sent.
	 */
	void account.load();
	const signedIn = $derived(!!account.current?.signedIn);
	let items = $state<InboxItem[]>([]);
	$effect(() => {
		if (!signedIn) {
			items = [];
			return;
		}
		let alive = true;
		api.inbox().then(
			(list) => {
				if (alive) items = list;
			},
			() => {
				// Home works without it; the row simply stays away
				if (alive) items = [];
			}
		);
		return () => {
			alive = false;
		};
	});

	let opening = $state<string | null>(null);
	let open = $state<{ item: InboxItem; preview: ImportPreview } | null>(null);
	const firstName = (name: string) => name.trim().split(/\s+/)[0] || name;

	async function show(item: InboxItem) {
		if (opening) return;
		opening = item.id;
		try {
			open = { item, preview: await api.openInbox(item.id) };
		} catch (e) {
			ui.say(`Couldn’t open ${item.code || item.title}: ${message(e)}`);
		} finally {
			opening = null;
		}
	}

	function drop(id: string) {
		items = items.filter((i) => i.id !== id);
		api.dismissInbox(id).catch(() => {
			// it comes back next time Home loads; nothing else to do
		});
	}

	// once it's in your courses it has done its job here
	function added() {
		if (open) drop(open.item.id);
		open = null;
	}
</script>

{#if signedIn && items.length}
	<section class="shared" aria-labelledby="shared-title">
		<h2 id="shared-title" class="dx-label">Shared with you</h2>
		<ul class="tiles">
			{#each items as it (it.id)}
				<li class="tile dx-pane">
					<header>
						<Face person={it.from} size={28} />
						<span class="from"><span class="who">{firstName(it.from.name)}</span> sent this · {ago(it.at)}</span>
						<button type="button" class="dx-icon x" title="Dismiss" aria-label={`Dismiss ${it.code || it.title} from ${it.from.name}`} onclick={() => drop(it.id)}><X /></button>
					</header>
					<div class="what">
						<span class="code dx-pixel">{it.code || it.title}</span>
						{#if it.code}<span class="dx-soft title">{it.title}</span>{/if}
					</div>
					{#if it.note}<blockquote class="note">{it.note}</blockquote>{/if}
					<div data-footer>
						<Button variant="secondary" busy={opening === it.id} disabled={opening !== null} onclick={() => show(it)}>See what’s inside</Button>
					</div>
				</li>
			{/each}
		</ul>
	</section>
{/if}

{#if open}
	<Sheet title="Add a shared course" onclose={() => (open = null)} width={620}>
		<ImportPreviewCard preview={open.preview} oncancel={() => (open = null)} ondone={added} />
	</Sheet>
{/if}

<style>
	.shared {
		display: grid;
		gap: 12px;
	}
	h2 {
		margin: 0;
	}
	.tiles {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(320px, 100%), 1fr));
		gap: var(--dx-gap);
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.tile {
		display: grid;
		align-content: start;
		gap: 12px;
		padding: 14px 16px 16px;
		border-color: color-mix(in oklch, var(--dx-accent) 35%, var(--dx-line));
		background-color: color-mix(in oklch, var(--dx-pane-solid) 72%, transparent);
	}
	header {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	.from {
		flex: 1;
		min-inline-size: 0;
		font: 400 11.5px / 1.4 var(--dx-mono);
		color: var(--dx-ink-3);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.who {
		color: var(--dx-ink);
	}
	.x {
		margin-inline-end: -6px;
	}
	.what {
		display: grid;
		gap: 4px;
	}
	.code {
		font-size: 24px;
		line-height: 1.1;
		color: var(--dx-ink);
		overflow-wrap: anywhere;
	}
	.title {
		font-size: 14.5px;
	}
	.note {
		margin: 0;
		padding: 10px 12px;
		border: 1px solid var(--dx-line);
		border-radius: var(--dx-r);
		background: var(--dx-sunk);
		color: var(--dx-ink-2);
		font-size: 13.5px;
		line-height: 1.5;
		display: -webkit-box;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	[data-footer] {
		display: flex;
	}
</style>
