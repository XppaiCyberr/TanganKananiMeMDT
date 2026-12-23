import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const FactGuard = require('../src/shared/fact-guard.js');

test('auditReportFacts passes when all plates, MDT IDs, callsigns, and times match', () => {
	const input = 'On 12/11/2026 at 23:10, unit 62-KING-002 stopped silver RSX plate ALN 2002 with warrant MDT ID 20065.';
	const output = 'Reasonable Suspicion:\nAt **23:10**, **unit 62-KING-002** pursued **license plate ALN 2002** linked to **MDT ID 20065**.';

	const res = FactGuard.auditReportFacts(input, output);
	assert.equal(res.ok, true);
	assert.deepEqual(res.missing, []);
	assert.deepEqual(res.added, []);
});

test('auditReportFacts detects missing plates/IDs and hallucinated/altered plates', () => {
	const input = 'Unit 61-KING-025 chased plate SEP 8474 at 14:20 with MDT ID 19559.';
	const output = 'Narrative:\nOfficers chased **license plate SEP 8477** near Forum Drive.';

	const res = FactGuard.auditReportFacts(input, output);
	assert.equal(res.ok, false);
	assert.ok(res.missing.some(m => m.kind === 'plate' && m.value === 'SEP 8474'));
	assert.ok(res.missing.some(m => m.kind === 'mdtId' && m.value === 'MDT ID 19559'));
	assert.ok(res.missing.some(m => m.kind === 'callsign' && m.value === '61-KING-025'));
	assert.ok(res.missing.some(m => m.kind === 'time' && m.value === '14:20'));
	assert.ok(res.added.some(a => a.kind === 'plate' && a.value === 'SEP 8477'));
});

test('check5W1H scores Indonesian and English patrol notes accurately', () => {
	const empty = FactGuard.check5W1H('');
	assert.equal(empty.count, 0);

	const fullId = FactGuard.check5W1H(
		'Pada 10 November 2026 pukul 12.39, saya Deputy Kael merespons laporan Vangelico Robbery di area municipal, pelaku kabur lalu dikejar dan diamankan ke Alta PD.'
	);
	assert.equal(fullId.when, true);
	assert.equal(fullId.who, true);
	assert.equal(fullId.where, true);
	assert.equal(fullId.what, true);
	assert.equal(fullId.why, true);
	assert.equal(fullId.how, true);
	assert.equal(fullId.count, 6);

	const partialEn = FactGuard.check5W1H('Saw a black sedan near Forum Drive.');
	assert.equal(partialEn.where, true);
	assert.equal(partialEn.what, true);
	assert.equal(partialEn.when, false);
});
