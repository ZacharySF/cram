// node --test: where a build stands (build-state.ts), and that a stop survives a reload
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Chat, ChatMessage, CourseGraph } from '../../api/bindings.ts';
import { STOP_NOTE, buildState } from './build-state.ts';

const chat = (status: Chat['status']) => ({ id: 'b', status, error: '', createdAt: 0 }) as Chat;
const msg = (author: ChatMessage['author'], tool: string | null, text = ''): ChatMessage =>
	({ id: Math.random().toString(36), chatId: 'b', author, text, tool: tool ? { name: tool, summary: tool, ok: true } : null, widget: null, at: 0, entryId: '' }) as ChatMessage;
const graph = { units: [{ createdAt: 0 }, { createdAt: 0 }], states: [{ cardsTotal: 3 }, { cardsTotal: 0 }], sources: [] } as unknown as CourseGraph;

test('a build stopped by the learner reads as stopped, from what the server kept', () => {
	const s = buildState(chat('ready'), graph, [msg('learner', null, 'Build it'), msg('system', 'create_units'), msg('system', STOP_NOTE)], 0);
	assert.equal(s.phase, 'stopped');
	assert.equal(s.line, 'You stopped the build: 2 units, 3 cards so far.');
});

test('a line the agent flushed after the stop keeps it stopped', () => {
	const log = [msg('learner', null, 'Build it'), msg('system', STOP_NOTE), msg('agent', null, 'I had added two units.')];
	assert.equal(buildState(chat('idle'), graph, log, 0).phase, 'stopped');
});

test('told to go on after a stop, it is working again', () => {
	const log = [msg('learner', null, 'Build it'), msg('system', STOP_NOTE), msg('learner', null, 'Go on building the map from where you stopped.')];
	assert.equal(buildState(chat('working'), graph, log, 0).phase, 'working');
});

test('a build that ended on its own is ready', () => {
	assert.equal(buildState(chat('ready'), graph, [msg('learner', null, 'Build it'), msg('system', 'add_cards')], 0).phase, 'ready');
});
