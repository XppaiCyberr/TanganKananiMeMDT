(function (root, factory) {
	const constants = typeof module === 'object' && module.exports && typeof require === 'function'
		? require('./constants.js')
		: root.TKConstants;
	const api = factory(constants);
	if (typeof module === 'object' && module.exports) {
		module.exports = api;
	}
	root.TKClient = api;
})(typeof globalThis !== 'undefined' ? globalThis : self, function (Constants) {
	'use strict';

	function sendBg(msg) {
		return new Promise((resolve) => {
			try {
				chrome.runtime.sendMessage(msg, (res) => {
					if (chrome.runtime.lastError) {
						resolve({ ok: false, message: chrome.runtime.lastError.message });
					} else {
						resolve(res || { ok: false });
					}
				});
			} catch (err) {
				resolve({ ok: false, message: err?.message || String(err) });
			}
		});
	}

	function normalizeKeyList(raw) {
		const list = Array.isArray(raw)
			? raw
			: String(raw || '').split(/[\r\n,]+/);
		const seen = new Set();
		const out = [];
		for (const item of list) {
			const k = String(item || '').trim().replace(/^["']|["']$/g, '');
			if (k && !k.startsWith('#') && !seen.has(k)) {
				seen.add(k);
				out.push(k);
			}
		}
		return out;
	}

	function detectKeyProvider(key) {
		const k = String(key || '').trim();
		if (k.startsWith('sk-or-')) return 'openrouter';
		if (k.startsWith('gsk_')) return 'groq';
		return 'unknown';
	}

	function maskApiKey(key) {
		const k = String(key || '').trim();
		if (!k) return '';
		if (k.length <= 10) return '••••••';
		const prefixLen = k.startsWith('sk-or-v1-') ? 9 : (k.startsWith('sk-or-') ? 6 : (k.startsWith('gsk_') ? 6 : 5));
		return `${k.slice(0, prefixLen)}••••${k.slice(-4)}`;
	}

	async function ensureHostPermissionIfProxy(mode, urlStr) {
		if (mode !== 'php-proxy' || !urlStr) return true;
		let parsed;
		try {
			parsed = new URL(urlStr);
		} catch (_) {
			return false;
		}
		if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') {
			return true;
		}
		if (!chrome?.permissions?.contains || !chrome?.permissions?.request) {
			return false;
		}
		const pattern = `${parsed.origin}/*`;
		const hasPerm = await chrome.permissions.contains({ origins: [pattern] });
		if (hasPerm) return true;
		return chrome.permissions.request({ origins: [pattern] });
	}

	function countWords(text) {
		const s = String(text || '').trim();
		return s ? s.split(/\s+/).length : 0;
	}

	function formatUsageText(model, usage, startTime) {
		const sec = ((performance.now() - startTime) / 1000).toFixed(2);
		const inTok = Number(usage?.prompt_tokens);
		const outTok = Number(usage?.completion_tokens);
		const pricing = Constants.MODEL_PRICING[model] || Constants.MODEL_PRICING[Constants.OPENROUTER_MODEL];
		if (Number.isFinite(inTok) && Number.isFinite(outTok)) {
			const cost = (inTok / 1e6) * pricing.input + (outTok / 1e6) * pricing.output;
			return `${sec}s · ${inTok.toLocaleString()} in · ${outTok.toLocaleString()} out · $${cost.toFixed(4)}`;
		}
		return `${sec}s · ${pricing?.label || model}`;
	}

	function computePromptOverhead(promptOverhead, mode, lang) {
		const fallback = mode === '90' ? 3200 : 2400;
		if (!promptOverhead || typeof promptOverhead !== 'object') return fallback;
		const resolvedLang = lang === 'id' ? 'id' : 'en';
		if (mode === '90') {
			return Number(promptOverhead[90]?.[resolvedLang]) || fallback;
		}
		return Number(promptOverhead[resolvedLang]) || fallback;
	}

	const I18N = {
		id: {
			ready: 'siap',
			generating: 'membuat...',
			streamingMdt: 'streaming ke MDT...',
			finalizingMdt: 'menyimpan ke MDT...',
			appliedMdt: 'terisi di MDT',
			generated: 'selesai',
			stopped: 'dihentikan',
			undone: 'dibatalkan',
			pulledMdt: 'ditarik dari MDT',
			tabEditor: 'Editor',
			tabHistory: 'Riwayat',
			tabSettings: 'Pengaturan',
			dockTitle: 'Mode Dock (MDT tetap bisa diklik)',
			overlayTitle: 'Mode Overlay (fokus panel)',
			dockLabel: 'Dock',
			overlayLabel: 'Overlay',
			close: 'Tutup',
			notesTitle: 'Catatan Insiden',
			pullMdt: 'Tarik MDT',
			pullMdtTitle: 'Ambil teks dari bagian Narrative di MDT',
			sampleId: 'Contoh ID',
			sampleEn: 'Contoh EN',
			clear: 'Hapus',
			collapse: 'Lipat',
			expand: 'Buka',
			stdPlaceholder: 'Tulis catatan patroli singkat di sini, atau klik Tarik MDT untuk mengambil dari halaman incident...',
			robMainPlaceholder: 'Main Scene 90: waktu, lokasi bank/toko, unit terlibat, kendaraan, sandera, negosiasi, hasil...',
			addTac: '+ Tambah TAC',
			remove: 'Hapus',
			autoFillChk: 'Otomatis isi MDT setelah generate',
			generateFill: 'Generate & Isi MDT',
			generateOnly: 'Generate',
			stop: 'Stop',
			outputTitle: 'Hasil Bagian MDT',
			applyMdt: 'Terapkan ke MDT',
			undoMdt: 'Undo MDT',
			copyRich: 'Salin',
			copyDiscord: 'Discord MD',
			diffView: 'Diff',
			previewView: 'Preview',
			copied: 'Tersalin!',
			rsPlaceholder: 'Reasonable suspicion...',
			pcPlaceholder: 'Probable cause...',
			narPlaceholder: 'Narasi kronologis...',
			searchHistory: 'Cari riwayat laporan...',
			clearHistory: 'Hapus Semua',
			confirmClearHistory: 'Yakin Hapus?',
			filterAll: 'Semua',
			filterStd: 'Standard',
			filter90: '90',
			filterIncident: 'Incident Ini',
			filterPinned: 'Disematkan',
			emptyHistory: 'Belum ada riwayat laporan yang cocok.',
			load: 'Muat',
			pin: 'Sematkan',
			unpin: 'Lepas',
			del: 'Hapus',
			preview: 'Lihat',
			hide: 'Tutup',
			execMode: 'Mode Eksekusi',
			execDirect: 'Direct AI API (OpenRouter / Groq)',
			execProxy: 'PHP Backend Proxy (generate.php)',
			execHint: 'Direct mode berjalan langsung dari ekstensi menggunakan prompt & few-shot Tangan Kanan XPP.',
			keyManagerTitle: 'API Keys (Aman untuk Stream)',
			testAllKeys: 'Tes Semua Key',
			rotateKey: 'Rotasi Key',
			revealKeys: 'Tampilkan',
			hideKeys: 'Sembunyikan',
			addKeyPlaceholder: 'Tempel OpenRouter (sk-or-...) atau Groq (gsk_...) key, lalu klik Tambah...',
			addKeyBtn: 'Tambah Key',
			noKeysYet: 'Belum ada API key. Tambahkan key OpenRouter atau Groq di bawah.',
			keyActiveBadge: 'Aktif',
			setActive: 'Aktifkan',
			keyHint: 'Key disembunyikan secara default agar aman saat live stream / share screen Discord.',
			proxyTitle: 'PHP Proxy Endpoint (generate.php)',
			testEndpoint: 'Tes Endpoint',
			proxyHint: 'Untuk domain non-localhost, berikan izin host melalui halaman Full Options ekstensi.',
			openFullOptions: 'Buka Full Options',
			behaviorTitle: 'Perilaku Auto-Edit MDT',
			optAutoJoin: 'Otomatis klik "Join Editor" saat Read-only',
			optStreamEdit: 'Stream hasil secara live ke MDT saat generate',
			optAutoLeave: 'Otomatis klik "Leave" setelah mengisi laporan',
			optStrictMin: 'Wajib minimal 80 kata pada Direct mode',
			uiLangLabel: 'Bahasa Antarmuka (UI)',
			saveSettings: 'Simpan Pengaturan',
			settingsSaved: 'Pengaturan tersimpan.',
			onboardTitle: 'Siapkan API Key untuk Mulai',
			onboardDesc: 'Tambahkan minimal satu API key OpenRouter (direkomendasikan) atau Groq. Key disimpan lokal & disembunyikan aman untuk stream.',
			onboardCta: 'Buka Pengaturan Key',
			inlineAutoComplete: 'Auto-Complete',
			inlineStop: 'Stop',
			inlineUndo: 'Undo',
			inlinePanel: 'TK Panel',
			inlineNeedKey: 'Setup Key',
			inlineEmpty: 'Catatan kosong',
			diffEmpty: 'Tidak ada perbedaan atau belum ada isi MDT pembanding.',
			toastNoKey: 'Belum ada API key OpenRouter / Groq.',
			toastSetupKey: 'Setup API Key',
			toastNoProxy: 'URL PHP generate.php belum diisi.',
			toastOpenSettings: 'Buka Pengaturan',
			toastStreaming: 'Streaming Reasonable Suspicion, Probable Cause & Narrative ke MDT...',
			toastGenerating: 'Membuat Reasonable Suspicion, Probable Cause & Narrative...',
			toastUpdated: 'MDT diperbarui: Reasonable Suspicion, Probable Cause & Narrative terisi.',
			toastUndone: 'MDT dikembalikan ke kondisi sebelum auto-edit.',
			toastStopped: 'Generasi dihentikan.',
			toastDoneNoApply: 'Laporan selesai dibuat.',
			toastNoEditor: 'Buka halaman incident MDT yang memiliki Description editor.',
			toastEmptyNarrative: 'Bagian Narrative di MDT masih kosong. Tulis catatan di MDT atau langsung di panel ini.'
		},
		en: {
			ready: 'ready',
			generating: 'generating...',
			streamingMdt: 'streaming to MDT...',
			finalizingMdt: 'finalizing MDT...',
			appliedMdt: 'applied to MDT',
			generated: 'generated',
			stopped: 'stopped',
			undone: 'undone',
			pulledMdt: 'pulled from MDT',
			tabEditor: 'Editor',
			tabHistory: 'History',
			tabSettings: 'Settings',
			dockTitle: 'Docked mode (MDT stays interactive)',
			overlayTitle: 'Overlay mode (focus drawer)',
			dockLabel: 'Docked',
			overlayLabel: 'Overlay',
			close: 'Close',
			notesTitle: 'Incident Notes',
			pullMdt: 'Pull MDT',
			pullMdtTitle: 'Pull text from MDT Narrative section',
			sampleId: 'Sample ID',
			sampleEn: 'Sample EN',
			clear: 'Clear',
			collapse: 'Collapse',
			expand: 'Expand',
			stdPlaceholder: 'Write rough patrol notes here, or click Pull MDT to import from the incident page...',
			robMainPlaceholder: 'Main Scene 90: time, bank/store location, responding units, vehicles, hostages, negotiation, outcome...',
			addTac: '+ Add TAC',
			remove: 'Remove',
			autoFillChk: 'Auto-fill MDT after generate',
			generateFill: 'Generate & Fill MDT',
			generateOnly: 'Generate',
			stop: 'Stop',
			outputTitle: 'Generated MDT Sections',
			applyMdt: 'Apply to MDT',
			undoMdt: 'Undo MDT',
			copyRich: 'Copy',
			copyDiscord: 'Discord MD',
			diffView: 'Diff',
			previewView: 'Preview',
			copied: 'Copied!',
			rsPlaceholder: 'Reasonable suspicion...',
			pcPlaceholder: 'Probable cause...',
			narPlaceholder: 'Chronological narrative...',
			searchHistory: 'Search history...',
			clearHistory: 'Clear All',
			confirmClearHistory: 'Confirm Clear?',
			filterAll: 'All',
			filterStd: 'Standard',
			filter90: '90',
			filterIncident: 'This Incident',
			filterPinned: 'Pinned',
			emptyHistory: 'No matching report history yet.',
			load: 'Load',
			pin: 'Pin',
			unpin: 'Unpin',
			del: 'Delete',
			preview: 'Preview',
			hide: 'Hide',
			execMode: 'Execution Mode',
			execDirect: 'Direct AI API (OpenRouter / Groq)',
			execProxy: 'PHP Backend Proxy (generate.php)',
			execHint: 'Direct mode runs standalone inside the extension with Tangan Kanan XPP prompts & few-shots.',
			keyManagerTitle: 'API Keys (Stream-Safe)',
			testAllKeys: 'Test All Keys',
			rotateKey: 'Rotate Key',
			revealKeys: 'Reveal',
			hideKeys: 'Mask',
			addKeyPlaceholder: 'Paste OpenRouter (sk-or-...) or Groq (gsk_...) key, then click Add...',
			addKeyBtn: 'Add Key',
			noKeysYet: 'No API keys added yet. Add an OpenRouter or Groq key below.',
			keyActiveBadge: 'Active',
			setActive: 'Set Active',
			keyHint: 'Keys are masked by default to stay safe while streaming or sharing screens on Discord.',
			proxyTitle: 'PHP Proxy Endpoint (generate.php)',
			testEndpoint: 'Test Endpoint',
			proxyHint: 'For non-localhost domains, grant host permission via the extension Full Options page.',
			openFullOptions: 'Open Full Options',
			behaviorTitle: 'MDT Auto-Edit Behavior',
			optAutoJoin: 'Auto-click "Join Editor" when Read-only',
			optStreamEdit: 'Stream edits live into MDT while generating',
			optAutoLeave: 'Auto-click "Leave" after applying report',
			optStrictMin: 'Enforce strict 80-word minimum in Direct mode',
			uiLangLabel: 'Interface Language (UI)',
			saveSettings: 'Save Settings',
			settingsSaved: 'Settings saved.',
			onboardTitle: 'Add an API Key to Get Started',
			onboardDesc: 'Add at least one OpenRouter (recommended) or Groq API key. Keys stay local and masked for stream safety.',
			onboardCta: 'Open Key Settings',
			inlineAutoComplete: 'Auto-Complete',
			inlineStop: 'Stop',
			inlineUndo: 'Undo',
			inlinePanel: 'TK Panel',
			inlineNeedKey: 'Setup Key',
			inlineEmpty: 'Empty notes',
			diffEmpty: 'No differences or baseline MDT sections to compare.',
			toastNoKey: 'No OpenRouter / Groq API key configured yet.',
			toastSetupKey: 'Setup API Key',
			toastNoProxy: 'PHP generate.php URL is not set.',
			toastOpenSettings: 'Open Settings',
			toastStreaming: 'Streaming Reasonable Suspicion, Probable Cause & Narrative to MDT...',
			toastGenerating: 'Generating Reasonable Suspicion, Probable Cause & Narrative...',
			toastUpdated: 'MDT updated: Reasonable Suspicion, Probable Cause & Narrative filled.',
			toastUndone: 'MDT restored to state before auto-edit.',
			toastStopped: 'Generation stopped.',
			toastDoneNoApply: 'Report generated.',
			toastNoEditor: 'Open an MDT incident page with a Description editor.',
			toastEmptyNarrative: 'MDT Narrative section is empty. Type rough notes in MDT or directly in this panel.'
		}
	};

	function t(uiLang, key) {
		const dict = I18N[uiLang === 'en' ? 'en' : 'id'];
		return dict[key] ?? I18N.en[key] ?? key;
	}

	return {
		sendBg,
		normalizeKeyList,
		detectKeyProvider,
		maskApiKey,
		ensureHostPermissionIfProxy,
		countWords,
		formatUsageText,
		computePromptOverhead,
		I18N,
		t
	};
});
