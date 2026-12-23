import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Prompts = require('../src/shared/prompts.js');
const Constants = require('../src/shared/constants.js');

test('detectLanguage accurately distinguishes Indonesian and English patrol notes', () => {
	assert.equal(Prompts.detectLanguage(Constants.PRESET_ID_USER), 'id');
	assert.equal(Prompts.detectLanguage(Constants.PRESET_EN_USER), 'en');
	assert.equal(Prompts.detectLanguage('saya patroli di forum drive'), 'id');
	assert.equal(Prompts.detectLanguage('patroli malam'), 'id');
	assert.equal(Prompts.detectLanguage('routine patrol near forum drive'), 'en');
	assert.equal(Prompts.detectLanguage(''), 'en');
});

test('normalizeTacs preserves custom TAC numbers and strips empty entries', () => {
	const tacs = Prompts.normalizeTacs([
		{ num: 4, text: '  Unit chasing Thrax  ' },
		{ num: 2, text: '' },
		{ num: 7, text: 'Suspect apprehended' }
	]);
	assert.deepEqual(tacs, [
		{ num: 4, text: 'Unit chasing Thrax' },
		{ num: 7, text: 'Suspect apprehended' }
	]);
});

test('buildChatMessages constructs Standard ID and EN messages matching _mdt prompts', () => {
	const idMsgs = Prompts.buildChatMessages(Constants.PRESET_ID_USER, 'auto', 'standard');
	assert.equal(idMsgs.length, 6);
	assert.equal(idMsgs[0].role, 'system');
	assert.match(idMsgs[0].content, /BAHASA INDONESIA/);
	assert.equal(idMsgs[5].content, Constants.PRESET_ID_USER);

	const enMsgs = Prompts.buildChatMessages(Constants.PRESET_EN_USER, 'auto', 'standard');
	assert.equal(enMsgs.length, 6);
	assert.match(enMsgs[0].content, /in ENGLISH/);
	assert.equal(enMsgs[5].content, Constants.PRESET_EN_USER);
});

test('buildChatMessages constructs Code 90 multi-TAC prompt with exact TAC headers', () => {
	const msgs = Prompts.buildChatMessages(
		Constants.PRESET_90_EN.main,
		'en',
		'90',
		[
			{ num: 1, text: Constants.PRESET_90_EN.tacs[0] },
			{ num: 5, text: Constants.PRESET_90_EN.tacs[1] }
		]
	);
	assert.equal(msgs.length, 4);
	assert.match(msgs[0].content, /POV TAC-1:, POV TAC-5:/);
	assert.match(msgs[3].content, /\[MAIN SCENE \/ ROBBERY NOTES\]/);
	assert.match(msgs[3].content, /\[POV TAC-1 NOTES\]/);
	assert.match(msgs[3].content, /\[POV TAC-5 NOTES\]/);
});
