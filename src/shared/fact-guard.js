(function (root, factory) {
	const api = factory();
	if (typeof module === 'object' && module.exports) {
		module.exports = api;
	}
	root.TKFactGuard = api;
})(typeof globalThis !== 'undefined' ? globalThis : self, function () {
	'use strict';

	const IGNORE_PLATE_WORDS = new Set([
		'GMT', 'TAC', 'MDT', 'CAD', 'SOP', 'VCB', 'LSPD', 'LSSD', 'BCSO', 'SASP',
		'SMG', 'POV', 'CODE', 'CLASS', 'UNIT', 'TKP', 'AUTO', 'NONE'
	]);

	function normalizePlate(raw) {
		return String(raw || '').toUpperCase().replace(/[\s-]+/g, ' ').trim();
	}

	function canonicalPlateKey(raw) {
		return String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
	}

	function extractFacts(text) {
		const raw = String(text || '').replace(/\*\*/g, '');
		const plates = new Map();
		const mdtIds = new Set();
		const callsigns = new Set();
		const times = new Set();

		// 1. Callsigns like 62-KING-002, 10-ADAM-12
		const callsignRe = /\b(\d{1,3}-[A-Z]{2,8}-\d{1,4})\b/gi;
		let m;
		while ((m = callsignRe.exec(raw)) !== null) {
			callsigns.add(m[1].toUpperCase());
		}

		// 2. MDT IDs / Warrant IDs like "MDT ID 20065", "MDT #20065"
		const mdtRe = /\bMDT\s*(?:ID)?\s*#?(\d{3,8})\b/gi;
		while ((m = mdtRe.exec(raw)) !== null) {
			mdtIds.add(m[1]);
		}

		// 3. Explicit plate cues: "plate ALN 2002", "plat BADAZZ", "nomor polisi SEP 8474"
		const explicitPlateRe = /\b(?:license\s+plate|number\s+plate|nomor\s+polisi|nopol|plate|plat)\s*(?:number|nomor|no\.?)?\s*[:#"]?\s*([A-Z0-9]{2,4}[\s-]\d{3,4}|[A-Z0-9]{5,8})\b/gi;
		while ((m = explicitPlateRe.exec(raw)) !== null) {
			const norm = normalizePlate(m[1]);
			const key = canonicalPlateKey(norm);
			if (key.length >= 5 && !IGNORE_PLATE_WORDS.has(key) && !/^\d+$/.test(key)) {
				plates.set(key, norm);
			}
		}

		// 4. Standard GTA plate format: 3 letters + space/dash + 4 digits (e.g. SEP 8474, OCT 5066, ALN 2002)
		const gtaPlateRe = /\b([A-Z]{2,4}[\s-]\d{3,4})\b/g;
		while ((m = gtaPlateRe.exec(raw)) !== null) {
			const norm = normalizePlate(m[1]);
			const prefix = norm.split(' ')[0];
			if (IGNORE_PLATE_WORDS.has(prefix)) continue;
			// Skip if part of a callsign (e.g., KING-002)
			const key = canonicalPlateKey(norm);
			const isCallsignPart = [...callsigns].some(cs => canonicalPlateKey(cs).includes(key));
			if (!isCallsignPart && !plates.has(key)) {
				plates.set(key, norm);
			}
		}

		// 5. Clock times: 23:10, 12.39 (when preceded by pukul/jam/at or with colon)
		const colonTimeRe = /\b([01]?\d|2[0-3]):([0-5]\d)\b/g;
		while ((m = colonTimeRe.exec(raw)) !== null) {
			times.add(`${m[1].padStart(2, '0')}:${m[2]}`);
		}
		const dotTimeRe = /\b(?:pukul|jam|at)\s+([01]?\d|2[0-3])\.([0-5]\d)\b/gi;
		while ((m = dotTimeRe.exec(raw)) !== null) {
			times.add(`${m[1].padStart(2, '0')}:${m[2]}`);
		}

		return {
			plates,
			mdtIds,
			callsigns,
			times
		};
	}

	function auditReportFacts(inputText, outputText) {
		const src = extractFacts(inputText);
		const out = extractFacts(outputText);
		const outPlainUpper = String(outputText || '').replace(/\*\*/g, '').toUpperCase();
		const outCompact = outPlainUpper.replace(/[^A-Z0-9]/g, '');

		const missing = [];
		const added = [];

		for (const [key, label] of src.plates.entries()) {
			if (!out.plates.has(key) && !outCompact.includes(key)) {
				missing.push({ kind: 'plate', value: label });
			}
		}
		for (const [key, label] of out.plates.entries()) {
			const srcCompact = String(inputText || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
			if (!src.plates.has(key) && !srcCompact.includes(key)) {
				added.push({ kind: 'plate', value: label });
			}
		}

		for (const id of src.mdtIds) {
			if (!out.mdtIds.has(id) && !outPlainUpper.includes(id)) {
				missing.push({ kind: 'mdtId', value: `MDT ID ${id}` });
			}
		}
		for (const id of out.mdtIds) {
			if (!src.mdtIds.has(id) && !String(inputText || '').includes(id)) {
				added.push({ kind: 'mdtId', value: `MDT ID ${id}` });
			}
		}

		for (const cs of src.callsigns) {
			if (!out.callsigns.has(cs) && !outPlainUpper.includes(cs)) {
				missing.push({ kind: 'callsign', value: cs });
			}
		}
		for (const cs of out.callsigns) {
			if (!src.callsigns.has(cs) && !String(inputText || '').toUpperCase().includes(cs)) {
				added.push({ kind: 'callsign', value: cs });
			}
		}

		for (const tm of src.times) {
			const altDot = tm.replace(':', '.');
			const strippedZero = tm.replace(/^0/, '');
			if (!out.times.has(tm) && !outPlainUpper.includes(tm) && !outPlainUpper.includes(altDot) && !outPlainUpper.includes(strippedZero)) {
				missing.push({ kind: 'time', value: tm });
			}
		}

		return {
			ok: missing.length === 0 && added.length === 0,
			missing,
			added
		};
	}

	function check5W1H(text) {
		const raw = String(text || '').trim();
		if (!raw) {
			return { when: false, who: false, where: false, what: false, why: false, how: false, count: 0 };
		}

		const when = /\b(?:\d{1,2}[\/-]\d{1,2}[\/-]\d{2,4}|\d{4}-\d{2}-\d{2}|(?:jan|feb|mar|apr|may|mei|jun|jul|aug|agu|sep|oct|okt|nov|dec|des)[a-z]*\s+\d{1,2}|\d{1,2}\s+(?:jan|feb|mar|apr|may|mei|jun|jul|aug|agu|sep|oct|okt|nov|dec|des)[a-z]*|\d{1,2}[:.]\d{2}|pukul|jam\s+\d|gmt|wib|today|yesterday|hari\s+ini|kemarin|tadi\s+malam)\b/i.test(raw);
		const who = /\b(?:deputy|officer|capt(?:ain)?|sgt|sergeant|lt|lieutenant|chief|sheriff|trooper|suspect|suspek|pelaku|tersangka|hostage|sandera|tawanan|male|female|pria|wanita|unit\s+\d|\d{2}-[a-z]+-\d+|saya|i,\s*[a-z]+)\b/i.test(raw);
		const where = /\b(?:ave(?:nue)?|st(?:reet)?|blvd|boulevard|dr(?:ive)?|fwy|freeway|hwy|highway|road|rd|lane|ln|canal|kanal|area|bank|store|toko|hospital|rs|pd|bcso|lspd|lssd|sso|alta|paleto|vespucci|la\s+mesa|vinewood|municipal|del\s+perro|forum|clinton|north\s+side|locker|vangelico|fleeca|pacific|tkp|di\s+[a-z]{3,}|at\s+[a-z]{3,}|near\s+[a-z]{3,})\b/i.test(raw);
		const what = /\b(?:robbery|roberry|perampokan|narcotics|narkoba|narkotika|drug|drugs|weapon|senjata|senpi|pistol|smg|rifle|class\s+[123]|hostage|sandera|warrant|plate|plat|vehicle|mobil|motor|motorcycle|sedan|thrax|sanchez|comet|jester|rsx|sultan|alarm|diamond|painting|contraband|barang\s+bukti|evidence|shooting|penembakan|transaksi|transaction)\b/i.test(raw);
		const why = /\b(?:dispatch|disp|alarm|report|laporan|suspicious|mencurigakan|evad(?:e|ing)|flee(?:ing)?|kabur|melarikan|refus(?:ed|ing)|menolak|non-compliance|gunpoint|menodong|demand|tuntutan|warrant|vcb|speeding|reckless|ugal)\b/i.test(raw);
		const how = /\b(?:pursuit|persuit|pengejaran|chase|kejar|felony\s+stop|surrender(?:ed)?|menyerah|nyerah|apprehend(?:ed)?|arrest(?:ed)?|ditangkap|tertangkap|diamankan|processed|diproses|transported|escorted|dikawal|dibawa|crash(?:ed)?|kecelakaan|tabrakan|med(?:ical)?|negotiat(?:ion|ed|or)|negosiasi|lineup|rescued|selamat|escaped|lolos|vcb)\b/i.test(raw);

		const count = [when, who, where, what, why, how].filter(Boolean).length;
		return { when, who, where, what, why, how, count };
	}

	return {
		extractFacts,
		auditReportFacts,
		check5W1H
	};
});
