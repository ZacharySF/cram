<script lang="ts">
	import Copy from '@lucide/svelte/icons/copy';
	import Check from '@lucide/svelte/icons/check';
	import type { AddressKind, RoomInvite } from '#lib/api/bindings.ts';
	import { ui } from '#lib/ui.svelte.ts';

	/**
	 * How a friend gets in: one `cram-room://` link per address the room listens on (Tailscale, then the same Wi-Fi),
	 * each with Copy, and the address and code to type instead. Anyone with the code can join while the room is open,
	 * so it goes only to the people you study with.
	 */
	let { invite }: { invite: RoomInvite } = $props();

	const KIND: Record<AddressKind, string> = {
		tailscale: 'Tailscale · from anywhere on your tailnet',
		lan: 'Same Wi-Fi',
		loopback: 'This computer (testing)',
		other: 'Other network'
	};

	let copied = $state<string | null>(null);
	async function copy(text: string) {
		try {
			await navigator.clipboard.writeText(text);
			copied = text;
			setTimeout(() => {
				if (copied === text) copied = null;
			}, 1600);
		} catch {
			ui.say('Couldn’t copy it here. Select the text and copy it yourself.');
		}
	}
</script>

<div class="invite">
	<ul class="links">
		{#each invite.links as l (l.url)}
			<li>
				<span class="dx-label">{KIND[l.kind]}</span>
				<div class="row">
					<code class="url dx-mono" data-testid="room-link">{l.url}</code>
					<button type="button" class="dx-icon" aria-label="Copy the invite for {KIND[l.kind]}" title="Copy" onclick={() => copy(l.url)}>
						{#if copied === l.url}<Check />{:else}<Copy />{/if}
					</button>
				</div>
			</li>
		{/each}
	</ul>
	<p class="dx-hint">
		Your friend opens Join a friend (Ctrl K) and pastes it, or types
		{#each invite.links as l, i (l.addr)}<code class="dx-mono">{l.addr}</code>{i < invite.links.length - 1 ? ' or ' : ''}{/each}
		and the code <code class="dx-mono code">{invite.code}</code>.
	</p>
</div>

<style>
	.invite {
		display: grid;
		gap: 12px;
	}
	.links {
		display: grid;
		gap: 10px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.links li {
		display: grid;
		gap: 4px;
	}
	.row {
		display: flex;
		align-items: center;
		gap: 6px;
	}
	.url {
		flex: 1;
		min-inline-size: 0;
		padding: 8px 10px;
		border: 1px solid var(--dx-line);
		border-radius: var(--dx-r);
		background: var(--dx-sunk);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		user-select: all;
	}
	.code {
		letter-spacing: 0.08em;
	}
</style>
