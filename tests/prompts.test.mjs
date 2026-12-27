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

test('buildChatMessages constructs Standard ID and EN messages matching _mdt prompts', () => {
	const idMsgs = Prompts.buildChatMessages(Constants.PRESET_ID_USER, 'auto');
	assert.equal(idMsgs.length, 6);
	assert.equal(idMsgs[0].role, 'system');
	assert.match(idMsgs[0].content, /BAHASA INDONESIA/);
	assert.equal(idMsgs[5].content, Constants.PRESET_ID_USER);

	const enMsgs = Prompts.buildChatMessages(Constants.PRESET_EN_USER, 'auto');
	assert.equal(enMsgs.length, 6);
	assert.match(enMsgs[0].content, /in ENGLISH/);
	assert.equal(enMsgs[5].content, Constants.PRESET_EN_USER);
});

test('Standard EN and ID prompts prohibit fact invention and few-shot #2 does not fabricate municipal area (B11)', () => {
	const enMsgs = Prompts.buildChatMessages(Constants.PRESET_EN_USER, 'en');
	assert.match(enMsgs[0].content, /Do NOT invent/i);
	assert.doesNotMatch(enMsgs[4].content, /While patrolling \*\*the municipal area\*\*/i);

	const idMsgs = Prompts.buildChatMessages(Constants.PRESET_ID_USER, 'id');
	assert.match(idMsgs[0].content, /JANGAN mengarang/i);
	assert.doesNotMatch(idMsgs[4].content, /area perkotaan \(municipal area\)/i);
});

test('buildChatMessages injects Officer Profile and MDT Template Context when provided (F5/F6)', () => {
	const msgs = Prompts.buildChatMessages(
		'stopped suspect at forum drive',
		'en',
		{
			officerProfile: { rank: 'Deputy', name: 'Mat Anee', badge: '#4021', callsign: '62-KING-002', department: 'BCSO' },
			templateMeta: { date: '19/10/2026', locationOccurred: 'Forum Drive' }
		}
	);
	const userMsg = msgs[msgs.length - 1].content;
	assert.match(userMsg, /\[OFFICER PROFILE/);
	assert.match(userMsg, /Deputy Mat Anee/);
	assert.match(userMsg, /62-KING-002/);
	assert.match(userMsg, /\[MDT TEMPLATE CONTEXT/);
	assert.match(userMsg, /Forum Drive/);
});

test('buildRefineMessages constructs focused single-section revision prompt (F2)', () => {
	const msgs = Prompts.buildRefineMessages({
		sectionLabel: 'Probable Cause',
		currentText: 'The suspect fled.',
		instruction: 'Make more formal',
		originalNotes: 'suspect refused to stop on Forum Drive',
		preferredLang: 'en'
	});
	assert.equal(msgs.length, 2);
	assert.match(msgs[0].content, /Probable Cause/);
	assert.match(msgs[0].content, /1–2 sentences/i);
	assert.match(msgs[1].content, /Make more formal/);
});

test('Reasonable Suspicion and Probable Cause prompts and few-shots stay concise and omit case-ending details', () => {
	for (const lang of ['en', 'id']) {
		const msgs = Prompts.buildChatMessages('test note', lang);
		assert.match(msgs[0].content, /1.{1,12}2 (?:short sentences|kalimat)/i);

		for (const idx of [2, 4]) {
			const assistant = msgs[idx].content;
			const rsMatch = assistant.match(/Reasonable Suspicion:\n([\s\S]*?)\n\nProbable Cause:/);
			const pcMatch = assistant.match(/Probable Cause:\n([\s\S]*?)\n\nNarrative:/);
			assert.ok(rsMatch && pcMatch, `Few-shot #${idx} missing RS/PC blocks`);
			for (const body of [rsMatch[1], pcMatch[1]]) {
				assert.doesNotMatch(body, /Alta Hospital|Alta Police|medical|penanganan medis|dikawal|diproses|transported|Power Street/i);
				const sentences = body.trim().split(/[.!?]+/).filter(s => s.trim().length > 0);
				assert.ok(sentences.length <= 2, `Expected <=2 sentences in RS/PC, got ${sentences.length}: ${body}`);
			}
		}
	}
});

test('compactPrompt mode uses 1 few-shot and cuts fixed prompt token overhead significantly', () => {
	const overhead = Prompts.getPromptTokenOverhead();
	for (const lang of ['en', 'id']) {
		const fullMsgs = Prompts.buildChatMessages('patrol note', lang, null, { compactPrompt: false });
		const compactMsgs = Prompts.buildChatMessages('patrol note', lang, null, { compactPrompt: true });
		assert.equal(fullMsgs.length, 6);
		assert.equal(compactMsgs.length, 4);
		assert.match(compactMsgs[0].content, /1.{1,3}2/);
		assert.match(compactMsgs[0].content, /never invent|jangan mengarang/i);
		assert.ok(
			overhead.compact[lang] < overhead[lang] * 0.65,
			`Expected compact ${lang} overhead (${overhead.compact[lang]}) < 65% of full (${overhead[lang]})`
		);
	}
});
