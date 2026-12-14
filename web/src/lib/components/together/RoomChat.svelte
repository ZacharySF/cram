<script lang="ts">
	import SendHorizontal from '@lucide/svelte/icons/send-horizontal';
	import Face from '#lib/components/account/Face.svelte';
	import { api } from '#lib/api/client.ts';
	import { message } from '#lib/api/events.svelte.ts';
	import { ui } from '#lib/ui.svelte.ts';
	import { names } from './clock.ts';
	import { together } from './room.svelte.ts';

	/**
	 * The room's chat strip: the latest few messages in a row with faces, and a field to say something (Enter sends).
	 * `full` lists all of them (the last 50) in a column instead. Renders nothing outside a room that is going.
	 */
	let { full = false }: { full?: boolean } = $props();

	const room = $derived(together.active ? together.room : null);
	const shown = $derived(room ? (full ? room.chat : room.chat.slice(-4)) : []);
	let text = $state('');
	let sending = $state(false);
	let list = $state<HTMLElement>();

	$effect(() => {
		void shown.length;
		if (full && list) list.scrollTop = list.scrollHeight;
	});

	async function send() {
		const t = text.trim();
		if (!t || sending) return;
		sending = true;
		try {
			await api.roomSay({ text: t });
			text = '';
		} catch (e) {
			ui.say(`Couldn’t send it: ${message(e)}`);
		} finally {
			sending = false;
		}
	}

	function key(e: KeyboardEvent) {
		// handled here, so the screen underneath (review's Enter checks an answer) never sees it
		if (e.key === 'Enter' && !e.shiftKey) {
			e.preventDefault();
			void send();
		}
	}
</script>

{#if room}
	<footer class="strip dx-pane" class:full aria-label="Room chat">
		<ul class="msgs" bind:this={list}>
			{#each shown as m (m.id)}
				<li class:mine={m.from === room.me}>
					<Face person={room.members.find((p) => p.id === m.from) ?? { name: m.name }} size={22} />
					<span>{m.text}</span>
				</li>
			{:else}
				<li class="dx-faint">Say hi. Messages stay in the room and go when it ends.</li>
			{/each}
		</ul>
		<div class="say">
			<input
				class="dx-input"
				bind:value={text}
				onkeydown={key}
				maxlength={280}
				disabled={sending}
				placeholder={together.others.length ? `Say something to ${names(together.others)}` : 'Say something'}
				aria-label="Message the room"
			/>
			<button type="button" class="dx-icon" aria-label="Send" title="Send (Enter)" disabled={!text.trim() || sending} onclick={send}><SendHorizontal /></button>
		</div>
	</footer>
{/if}

<style>
	.strip {
		display: flex;
		align-items: center;
		gap: 20px;
		margin: 0 clamp(12px, 2vw, 18px) 12px;
		padding: 8px 8px 8px 16px;
		background: var(--dx-pane-solid);
	}
	.msgs {
		flex: 1;
		min-inline-size: 0;
		display: flex;
		gap: 22px;
		margin: 0;
		padding: 0;
		list-style: none;
		overflow: hidden;
		font-size: 14px;
	}
	.msgs li {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		white-space: nowrap;
		color: var(--dx-ink-2);
	}
	.msgs li:last-child {
		color: var(--dx-ink);
	}
	.say {
		display: flex;
		align-items: center;
		gap: 4px;
		inline-size: min(340px, 45%);
	}
	.say input {
		flex: 1;
		min-inline-size: 0;
	}
	.full {
		display: grid;
		gap: 10px;
		margin: 0;
		padding: 12px;
	}
	.full .msgs {
		flex-direction: column;
		gap: 8px;
		max-block-size: 260px;
		overflow: auto;
	}
	.full .msgs li {
		white-space: normal;
		align-items: flex-start;
	}
	.full .say {
		inline-size: auto;
	}
</style>
