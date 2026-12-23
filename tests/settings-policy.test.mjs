import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Policy = require('../src/shared/settings-policy.js');

test('isPrivilegedSender allows only extension-origin senders', () => {
	const extId = 'abcdefghijklmnop';
	assert.equal(Policy.isPrivilegedSender({ url: `chrome-extension://${extId}/src/options/options.html` }, extId), true);
	assert.equal(Policy.isPrivilegedSender({ url: `chrome-extension://${extId}/src/popup/popup.html` }, extId), true);
	assert.equal(Policy.isPrivilegedSender({ url: 'https://mdt.imeroleplay.com/incident/19559' }, extId), false);
	assert.equal(Policy.isPrivilegedSender({ url: 'chrome-extension://otherextension/options.html' }, extId), false);
	assert.equal(Policy.isPrivilegedSender({}, extId), false);
});

test('filterSettingsPatchForSender blocks executionMode, phpProxyUrl, and raw apiKeys from content scripts', () => {
	const patch = {
		executionMode: 'php-proxy',
		phpProxyUrl: 'http://127.0.0.1:9999/steal',
		apiKeys: ['sk-or-v1-attacker'],
		model: 'auto',
		lang: 'id',
		drawerDocked: false,
		officerProfile: { rank: 'Deputy', name: 'Mat Anee' }
	};

	const forContent = Policy.filterSettingsPatchForSender(patch, false);
	assert.equal('executionMode' in forContent, false);
	assert.equal('phpProxyUrl' in forContent, false);
	assert.equal('apiKeys' in forContent, false);
	assert.equal(forContent.model, 'auto');
	assert.equal(forContent.lang, 'id');
	assert.equal(forContent.drawerDocked, false);
	assert.equal(forContent.officerProfile.rank, 'Deputy');

	const forPrivileged = Policy.filterSettingsPatchForSender(patch, true);
	assert.equal(forPrivileged.executionMode, 'php-proxy');
	assert.equal(forPrivileged.phpProxyUrl, 'http://127.0.0.1:9999/steal');
	assert.deepEqual(forPrivileged.apiKeys, ['sk-or-v1-attacker']);
});

test('sanitizeSettingsForContent removes all raw API keys while preserving masked summaries and cooldowns', () => {
	const key1 = 'sk-or-v1-secret11111111111111aaaa';
	const key2 = 'gsk_secret22222222222222bbbb';
	const id2 = Policy.keyFingerprint(key2);

	const sanitized = Policy.sanitizeSettingsForContent(
		{
			executionMode: 'direct',
			phpProxyUrl: 'https://private.example.com/secret/generate.php',
			apiKeys: [key1, key2],
			model: 'auto',
			lang: 'id'
		},
		{ activeKeyId: id2, keyIndex: 1 },
		{ [id2]: { remainingMs: 45_000, reason: 'rate-limited' } }
	);

	const serialized = JSON.stringify(sanitized);
	assert.doesNotMatch(serialized, /secret1111/);
	assert.doesNotMatch(serialized, /secret2222/);
	assert.doesNotMatch(serialized, /\/secret\/generate\.php/);
	assert.equal(sanitized.hasApiKeys, true);
	assert.equal(sanitized.keys.length, 2);
	assert.equal(sanitized.keys[0].active, false);
	assert.equal(sanitized.keys[1].active, true);
	assert.equal(sanitized.keys[1].cooldownReason, 'rate-limited');
	assert.equal(sanitized.phpProxyHost, 'https://private.example.com');
});

test('resolveActiveKeyIndex keeps the same active key when an earlier key is removed', () => {
	const k1 = 'sk-or-v1-alpha1111111111';
	const k2 = 'sk-or-v1-bravo2222222222';
	const k3 = 'gsk_charlie3333333333';
	const id2 = Policy.keyFingerprint(k2);

	// Remove k1 (before active k2)
	const remaining = [k2, k3];
	const nextIdx = Policy.resolveActiveKeyIndex(remaining, { activeKeyId: id2, keyIndex: 1 });
	assert.equal(nextIdx, 0);
	assert.equal(remaining[nextIdx], k2);
});
