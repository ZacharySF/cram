// node --test: which account control the profile header shows (view.ts)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { accountView } from './view.ts';

const me = { id: 'u1', name: 'Zachary', email: 'z@example.com' };

test('nothing loaded yet: waiting, or the error once loading failed', () => {
	assert.equal(accountView({ current: null, error: '', signin: null }), 'loading');
	assert.equal(accountView({ current: null, error: 'offline', signin: null }), 'error');
});

test('signed in shows who and Go offline; anything else offers Google', () => {
	assert.equal(accountView({ current: { signedIn: true, me }, error: '', signin: null }), 'signedIn');
	assert.equal(accountView({ current: { signedIn: false, me: null }, error: '', signin: null }), 'offline');
	assert.equal(accountView({ current: { signedIn: true, me: null }, error: '', signin: null }), 'offline', 'no one to show');
	assert.equal(accountView({ current: { signedIn: false, me: null }, error: '', signin: { state: 'waiting' } }), 'offline', 'the device code shows in the sign-in');
});

test('while a sign-in finishes, the sign-in keeps its place to show it', () => {
	assert.equal(accountView({ current: { signedIn: true, me }, error: '', signin: { state: 'done' } }), 'offline');
});
