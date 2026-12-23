import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Parser = require('../src/shared/report-parser.js');

// Minimal Quill Delta simulator to verify planned delta ops against real text
function applyDeltaOpsToText(docText, ops) {
	let out = '';
	let cursor = 0;
	const runs = [];

	for (const op of ops) {
		if (typeof op.retain === 'number') {
			const slice = docText.slice(cursor, cursor + op.retain);
			out += slice;
			runs.push({ text: slice, bold: false, retained: true });
			cursor += op.retain;
		} else if (typeof op.delete === 'number') {
			cursor += op.delete;
		} else if (typeof op.insert === 'string') {
			out += op.insert;
			runs.push({ text: op.insert, bold: Boolean(op.attributes?.bold), retained: false });
		}
	}
	if (cursor < docText.length) {
		const tail = docText.slice(cursor);
		out += tail;
		runs.push({ text: tail, bold: false, retained: true });
	}
	return { text: out, runs };
}

const IME_MDT_TEMPLATE_19559 = [
	"LSSD/LSPD Report | Suspect's Main Charge | Location [TEMPLATE]",
	'Date : 17//10//2026',
	'__',
	'',
	'Unit Responding :',
	'',
	'',
	'First Responder/Incident(s) Commander:',
	'#0000 ',
	'__',
	'',
	'Main Penal Code:',
	'XXX (JANGAN ISI BELONGINGS ONLY, JANGAN MALAS!)',
	'*Notes: Jangan Double Charge!',
	'__',
	'',
	'Location Occured :',
	'__',
	'',
	'Reasonable Suspicion:',
	'__',
	'',
	'Probable Cause:',
	'__',
	'',
	'Narrative:',
	'pada 19/10/2026 saya Deputy Mat Anee patroli di municipal area, mendapat dispatch transaksi narkoba di forum drive.',
	'tiba di tkp melihat pria hoodie hitam masuk mobil SEP 8474 lalu kabur saat disuruh berhenti hingga crash di del perro.',
	'',
	'Processed Suspect :',
	'Suspect Name A - Processed by #XXX Officer/Deputy Name',
	'__',
	'',
	'Approval by Supervisor :',
	''
].join('\n');

test('extractNarrativeNotes extracts only rough narrative from LSSD/LSPD template and skips placeholders', () => {
	const extracted = Parser.extractNarrativeNotes(IME_MDT_TEMPLATE_19559);
	assert.equal(extracted.hasTemplate, true);
	assert.equal(extracted.hasNarrativeHeader, true);
	assert.equal(extracted.hasRsHeader, true);
	assert.equal(extracted.hasPcHeader, true);
	assert.match(extracted.narrativeText, /Deputy Mat Anee patroli/);
	assert.match(extracted.narrativeText, /crash di del perro/);
	assert.doesNotMatch(extracted.narrativeText, /JANGAN ISI BELONGINGS/);
	assert.doesNotMatch(extracted.narrativeText, /Processed Suspect/);
	assert.doesNotMatch(extracted.narrativeText, /^__$/m);

	const emptyTemplate = IME_MDT_TEMPLATE_19559.replace(
		/pada 19\/10\/2026[\s\S]*?del perro\./,
		'__'
	);
	const emptyExtracted = Parser.extractNarrativeNotes(emptyTemplate);
	assert.equal(emptyExtracted.narrativeText, '');
});

test('extractNarrativeNotes reads raw text when no template headers exist', () => {
	const raw = 'On Oct 19 I saw a suspect fleeing on a red Sanchez.\n';
	const res = Parser.extractNarrativeNotes(raw);
	assert.equal(res.hasTemplate, false);
	assert.equal(res.narrativeText, 'On Oct 19 I saw a suspect fleeing on a red Sanchez.');
});

test('parseUnifiedToSections parses Standard and Code 90 outputs cleanly', () => {
	const sample = `Reasonable Suspicion:
While patrolling **the municipal area**, **Deputy Mat Anee** received a call.

Probable Cause:
The suspect **evaded arrest** on **Forum Drive**.

Narrative:
On **October 19, 2026**, I was patrolling.
Upon arrival, I gave orders.

POV TAC-1:
**TAC-1** pursued the vehicle.

POV TAC-3:
**TAC-3** completed a felony stop.`;

	const parsed = Parser.parseUnifiedToSections(sample, false);
	assert.match(parsed.rs, /^\*\*?While|While patrolling \*\*the municipal area\*\*/);
	assert.match(parsed.pc, /\*\*evaded arrest\*\*/);
	assert.match(parsed.narrative, /October 19, 2026/);
	assert.equal(parsed.tacs.length, 2);
	assert.equal(parsed.tacs[0].num, 1);
	assert.equal(parsed.tacs[1].num, 3);
});

test('planQuillDeltaOps replaces RS, PC, and Narrative in iMe MDT template while preserving header & footer', () => {
	const sections = {
		rs: 'While patrolling **the municipal area**, **Deputy Mat Anee** observed a suspect.',
		pc: 'The suspect **attempted to evade law enforcement**, establishing probable cause.',
		narrative: 'On **October 19, 2026**, I was patrolling **Forum Drive**.\nThe suspect was transported to **Alta PD**.',
		tacs: []
	};

	const ops = Parser.planQuillDeltaOps(IME_MDT_TEMPLATE_19559, sections);
	const result = applyDeltaOpsToText(IME_MDT_TEMPLATE_19559, ops);

	assert.match(result.text, /^LSSD\/LSPD Report \| Suspect's Main Charge \| Location \[TEMPLATE\]\nDate : 17\/\/10\/\/2026/);
	assert.match(result.text, /Main Penal Code:\nXXX \(JANGAN ISI BELONGINGS ONLY, JANGAN MALAS!\)/);
	assert.match(result.text, /Reasonable Suspicion:\nWhile patrolling the municipal area, Deputy Mat Anee observed a suspect\.\n\nProbable Cause:/);
	assert.match(result.text, /Probable Cause:\nThe suspect attempted to evade law enforcement, establishing probable cause\.\n\nNarrative:/);
	assert.match(result.text, /Narrative:\nOn October 19, 2026, I was patrolling Forum Drive\.\nThe suspect was transported to Alta PD\.\n\nProcessed Suspect :/);
	assert.match(result.text, /Approval by Supervisor :\n$/);
	assert.doesNotMatch(result.text, /Reasonable Suspicion:\n__/);
	assert.doesNotMatch(result.text, /Probable Cause:\n__/);
	assert.doesNotMatch(result.text, /pada 19\/10\/2026/);

	// Verify only 5W+1H spans have bold=true
	const boldInserts = result.runs.filter(r => !r.retained && r.bold).map(r => r.text);
	assert.deepEqual(boldInserts, [
		'the municipal area',
		'Deputy Mat Anee',
		'attempted to evade law enforcement',
		'October 19, 2026',
		'Forum Drive',
		'Alta PD'
	]);
});

test('planQuillDeltaOps inserts Code 90 POV TAC sections before Processed Suspect', () => {
	const sections = {
		rs: 'Active robbery alarm at **Paleto Bay**.',
		pc: 'Suspects fled with hostages.',
		narrative: 'Units established a lineup.',
		tacs: [
			{ num: 1, text: '**TAC-1** pursued **black Thrax**.' },
			{ num: 2, text: '**TAC-2** arrested suspect at **La Mesa**.' }
		]
	};

	const ops = Parser.planQuillDeltaOps(IME_MDT_TEMPLATE_19559, sections);
	const result = applyDeltaOpsToText(IME_MDT_TEMPLATE_19559, ops);

	assert.match(result.text, /Narrative:\nUnits established a lineup\.\n\nPOV TAC-1:\nTAC-1 pursued black Thrax\.\n\nPOV TAC-2:\nTAC-2 arrested suspect at La Mesa\.\n\nProcessed Suspect :/);
});

test('planQuillDeltaOps works cleanly on an empty Quill editor document', () => {
	const emptyQuill = '\n';
	const sections = {
		rs: 'RS **fact**.',
		pc: 'PC **fact**.',
		narrative: 'Nar **fact**.',
		tacs: []
	};

	const ops = Parser.planQuillDeltaOps(emptyQuill, sections);
	const result = applyDeltaOpsToText(emptyQuill, ops);
	assert.equal(
		result.text,
		'Reasonable Suspicion:\nRS fact.\n\nProbable Cause:\nPC fact.\n\nNarrative:\nNar fact.\n'
	);
});

test('planQuillDeltaOps inserts missing RS and PC headers right above Narrative when absent', () => {
	const narOnlyDoc = 'LSSD/LSPD Report\nNarrative:\nrough text\n\nProcessed Suspect :\nSuspect A\n';
	const sections = {
		rs: 'RS **one**.',
		pc: 'PC **two**.',
		narrative: 'Nar **three**.',
		tacs: []
	};

	const ops = Parser.planQuillDeltaOps(narOnlyDoc, sections);
	const result = applyDeltaOpsToText(narOnlyDoc, ops);
	assert.equal(
		result.text,
		'LSSD/LSPD Report\nReasonable Suspicion:\nRS one.\n\nProbable Cause:\nPC two.\n\nNarrative:\nNar three.\n\nProcessed Suspect :\nSuspect A\n'
	);
});

test('planQuillDeltaOps restores 1 blank line gap when existing document headers have zero gaps', () => {
	const compactedDoc = [
		'Main Penal Code:',
		'XXX',
		'',
		'Reasonable Suspicion:',
		'Old RS body.',
		'Probable Cause:',
		'Old PC body.',
		'Narrative:',
		'Old Nar body.',
		'Processed Suspect :',
		'__'
	].join('\n') + '\n';

	const sections = {
		rs: 'RS **new**.',
		pc: 'PC **new**.',
		narrative: 'Nar **para 1**.\nNar **para 2**.',
		tacs: []
	};

	const ops = Parser.planQuillDeltaOps(compactedDoc, sections);
	const result = applyDeltaOpsToText(compactedDoc, ops);
	assert.equal(
		result.text,
		[
			'Main Penal Code:',
			'XXX',
			'',
			'Reasonable Suspicion:',
			'RS new.',
			'',
			'Probable Cause:',
			'PC new.',
			'',
			'Narrative:',
			'Nar para 1.',
			'Nar para 2.',
			'',
			'Processed Suspect :',
			'__'
		].join('\n') + '\n'
	);
});

test('planQuillDeltaOps keeps 1 blank line gap when appending missing Narrative after PC without trailing nextHeader', () => {
	const rsPcOnly = 'Reasonable Suspicion:\n__\n\nProbable Cause:\n__\n';
	const sections = {
		rs: 'RS **one**.',
		pc: 'PC **two**.',
		narrative: 'Nar **three**.',
		tacs: [{ num: 1, text: '**TAC-1** note.' }]
	};

	const ops = Parser.planQuillDeltaOps(rsPcOnly, sections);
	const result = applyDeltaOpsToText(rsPcOnly, ops);
	assert.equal(
		result.text,
		'Reasonable Suspicion:\nRS one.\n\nProbable Cause:\nPC two.\n\nNarrative:\nNar three.\n\nPOV TAC-1:\nTAC-1 note.\n'
	);
});

test('planQuillDeltaOps supports incremental chunk-by-chunk progression from empty document with 1-line gaps', () => {
	let doc = '\n';
	const frames = [
		{ rs: 'RS step 1', pc: '', narrative: '', tacs: [] },
		{ rs: 'RS final.', pc: 'PC step 1', narrative: '', tacs: [] },
		{ rs: '', pc: 'PC final.', narrative: 'Nar step 1', tacs: [] },
		{ rs: '', pc: '', narrative: 'Nar final.', tacs: [{ num: 1, text: '**TAC-1** done.' }] }
	];
	for (const frame of frames) {
		const ops = Parser.planQuillDeltaOps(doc, frame);
		doc = applyDeltaOpsToText(doc, ops).text;
	}
	assert.equal(
		doc,
		'Reasonable Suspicion:\nRS final.\n\nProbable Cause:\nPC final.\n\nNarrative:\nNar final.\n\nPOV TAC-1:\nTAC-1 done.\n'
	);
});

test('extractExistingSections returns current non-placeholder RS, PC, Narrative, and TAC bodies for diffing', () => {
	const existing = Parser.extractExistingSections(IME_MDT_TEMPLATE_19559);
	assert.equal(existing.rs, '');
	assert.equal(existing.pc, '');
	assert.match(existing.narrative, /Deputy Mat Anee patroli/);
	assert.deepEqual(existing.tacs, []);
});

test('parseUnifiedToSections handles bold headers without leaving stray ** lines and strips <think> blocks (B2/R5)', () => {
	const raw = `<think>Planning Reasonable Suspicion: mention dispatch</think>
**Reasonable Suspicion:**
While patrolling **Forum Drive**, **Deputy Mat** saw a suspect.

**Probable Cause:**
The suspect **refused to stop**.

**Narasi:**
Pada **19 Oktober 2026**, pelaku diamankan.`;

	const parsed = Parser.parseUnifiedToSections(raw, false);
	assert.equal(Parser.hasAnySection(parsed), true);
	assert.doesNotMatch(parsed.rs, /^\*\*/);
	assert.doesNotMatch(parsed.pc, /^\*\*/);
	assert.doesNotMatch(parsed.narrative, /^\*\*/);
	assert.doesNotMatch(parsed.rs, /Planning Reasonable Suspicion/);
	assert.equal(parsed.rs, 'While patrolling **Forum Drive**, **Deputy Mat** saw a suspect.');
	assert.equal(parsed.pc, 'The suspect **refused to stop**.');
	assert.equal(parsed.narrative, 'Pada **19 Oktober 2026**, pelaku diamankan.');
});

test('hasAnySection returns false for non-report AI refusals (B1)', () => {
	const parsed = Parser.parseUnifiedToSections('Sorry, I cannot fulfill that request.', false);
	assert.equal(Parser.hasAnySection(parsed), false);
	assert.equal(parsed.raw, 'Sorry, I cannot fulfill that request.');
});

test('htmlBoldToMd converts edited HTML back into markdown bold cleanly (F2)', () => {
	const html = 'On <strong>October 19, 2026</strong>, I saw <b>SEP 8474</b>.<br>Transported to <strong>Alta PD</strong>.';
	assert.equal(
		Parser.htmlBoldToMd(html),
		'On **October 19, 2026**, I saw **SEP 8474**.\nTransported to **Alta PD**.'
	);
});

test('extractTemplateMeta extracts real MDT header metadata while skipping placeholders (F6)', () => {
	const filledTemplate = IME_MDT_TEMPLATE_19559
		.replace('Unit Responding :\n\n', 'Unit Responding :\n62-KING-002, 61-KING-025\n')
		.replace('#0000 ', '#4021 Deputy Mat Anee')
		.replace('Location Occured :\n__', 'Location Occured :\nForum Drive');

	const meta = Parser.extractTemplateMeta(filledTemplate);
	assert.equal(meta.date, '17//10//2026');
	assert.equal(meta.unitResponding, '62-KING-002, 61-KING-025');
	assert.equal(meta.firstResponder, '#4021 Deputy Mat Anee');
	assert.equal(meta.locationOccurred, 'Forum Drive');
	assert.equal(meta.mainPenalCode, '');
	assert.equal(meta.processedSuspect, '');
});

test('formatProcessedByLabel defaults to #XXX Officer/Deputy Name unless explicitly overridden', () => {
	assert.equal(Parser.formatProcessedByLabel(), '#XXX Officer/Deputy Name');
	assert.equal(Parser.formatProcessedByLabel(''), '#XXX Officer/Deputy Name');
	assert.equal(Parser.formatProcessedByLabel('#4021 Deputy Mat Anee'), '#4021 Deputy Mat Anee');
	assert.deepEqual(
		Parser.formatProcessedSuspectLines(['Bido Saputra', 'Charles Deluca']),
		[
			'Bido Saputra - Processed by #XXX Officer/Deputy Name',
			'Charles Deluca - Processed by #XXX Officer/Deputy Name'
		]
	);
});

test('planProcessedSuspectDeltaOps replaces placeholders, preserves existing manual entries, and keeps gap before Approval', () => {
	const docWithExisting = [
		'Narrative:',
		'Patrol notes.',
		'',
		'Processed Suspect :',
		'Bido Saputra - Processed by #9999 Officer Orlen Elmilo',
		'Suspect Name A - Processed by #XXX Officer/Deputy Name',
		'Suspect Name B - Processed by #XXX Officer/Deputy Name',
		'__',
		'',
		'Approval by Supervisor :',
		''
	].join('\n');

	const lines = Parser.formatProcessedSuspectLines(
		['Bido Saputra', 'Charles Deluca', 'Gavin Bearmont']
	);
	const ops = Parser.planProcessedSuspectDeltaOps(docWithExisting, lines);
	const res = applyDeltaOpsToText(docWithExisting, ops);

	assert.equal(
		res.text,
		[
			'Narrative:',
			'Patrol notes.',
			'',
			'Processed Suspect :',
			'Bido Saputra - Processed by #9999 Officer Orlen Elmilo',
			'Charles Deluca - Processed by #XXX Officer/Deputy Name',
			'Gavin Bearmont - Processed by #XXX Officer/Deputy Name',
			'',
			'Approval by Supervisor :',
			''
		].join('\n')
	);
});

test('planQuillDeltaOps updates RS, PC, Narrative, and Processed Suspect atomically in one Delta', () => {
	const sections = {
		rs: 'RS **fact**.',
		pc: 'PC **fact**.',
		narrative: 'Nar **fact**.',
		tacs: [],
		processedSuspects: ['Sean Fairy - Processed by #4021 Deputy Mat Anee']
	};
	const ops = Parser.planQuillDeltaOps(IME_MDT_TEMPLATE_19559, sections);
	const res = applyDeltaOpsToText(IME_MDT_TEMPLATE_19559, ops);

	assert.match(res.text, /Narrative:\nNar fact\.\n\nProcessed Suspect :\nSean Fairy - Processed by #4021 Deputy Mat Anee\n\nApproval by Supervisor :/);
	assert.doesNotMatch(res.text, /Suspect Name A - Processed by #XXX/);
});
