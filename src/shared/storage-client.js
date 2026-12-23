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

	function isExtensionAlive() {
		try {
			return Boolean(typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id);
		} catch (_) {
			return false;
		}
	}

	function sendBg(msg) {
		if (!isExtensionAlive()) {
			return Promise.resolve({ ok: false, invalidated: true, message: 'Extension context invalidated.' });
		}
		return new Promise((resolve) => {
			try {
				chrome.runtime.sendMessage(msg, (res) => {
					if (chrome.runtime.lastError) {
						const m = chrome.runtime.lastError.message || 'Runtime error';
						const invalidated = /context invalidated/i.test(m);
						resolve({ ok: false, invalidated, message: m });
					} else {
						resolve(res || { ok: false });
					}
				});
			} catch (err) {
				const m = err?.message || String(err);
				resolve({ ok: false, invalidated: /context invalidated/i.test(m), message: m });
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
			refining: 'merevisi...',
			streamingMdt: 'streaming ke MDT...',
			finalizingMdt: 'menyimpan ke MDT...',
			appliedMdt: 'terisi di MDT',
			generated: 'selesai',
			stopped: 'dihentikan',
			undone: 'dibatalkan',
			pulledMdt: 'ditarik dari MDT',
			parseError: 'gagal parsing',
			truncatedPill: 'terpotong',
			unsaved: 'belum disimpan',
			tabEditor: 'Editor',
			tabHistory: 'Riwayat',
			tabSettings: 'Pengaturan',
			dockTitle: 'Mode Dock (MDT tetap bisa diklik & digeser)',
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
			draftSaved: 'draft tersimpan',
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
			rawFallbackTitle: 'Output Mentah AI (gagal diparsing ke bagian MDT)',
			truncatedWarn: 'Laporan mungkin terpotong karena batas token. Periksa bagian akhir atau generate ulang.',
			factGuardOk: 'Fact Guard: semua plat/ID/waktu cocok',
			factGuardMissing: 'Hilang dari output:',
			factGuardAdded: 'Baru di output (cek halusinasi):',
			refineBtn: 'Revisi',
			refineConcise: 'Lebih ringkas',
			refineFormal: 'Lebih formal',
			refineDetail: 'Tambah detail',
			refineFix: 'Perbaiki bahasa',
			editableHint: 'Klik teks hasil untuk mengedit langsung sebelum Terapkan ke MDT',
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
			execHint: 'Pengaturan mode eksekusi & URL proxy hanya bisa diubah di halaman Full Options demi keamanan.',
			keyManagerTitle: 'API Keys (Aman untuk Stream)',
			testAllKeys: 'Tes Semua Key',
			rotateKey: 'Rotasi Key',
			revealKeys: 'Tampilkan',
			hideKeys: 'Sembunyikan',
			addKeyPlaceholder: 'Tempel OpenRouter (sk-or-...) atau Groq (gsk_...) key...',
			addKeyBtn: 'Tambah Key',
			noKeysYet: 'Belum ada API key. Tambahkan key OpenRouter atau Groq di bawah.',
			keyActiveBadge: 'Aktif',
			setActive: 'Aktifkan',
			keyHint: 'Key mentah tidak pernah dikirim ke halaman MDT. Pengungkapan (Reveal) hanya tersedia di Full Options.',
			proxyTitle: 'PHP Proxy Endpoint',
			openFullOptions: 'Buka Full Options',
			behaviorTitle: 'Perilaku Auto-Edit MDT',
			optAutoJoin: 'Otomatis klik "Join Editor" saat Read-only',
			optStreamEdit: 'Stream hasil secara live ke MDT saat generate',
			optAutoFillSuspects: 'Otomatis isi Processed Suspect dari bagian Criminals saat Auto-Complete',
			optAutoLeave: 'Otomatis klik "Leave" setelah mengisi laporan',
			optStrictMin: 'Wajib minimal 80 kata pada Direct mode',
			suspectsTitle: 'Processed Suspect (dari Criminals)',
			suspectsEmpty: 'Belum ada suspect di bagian Criminals pada halaman MDT ini.',
			suspectsProcessedBy: 'Diproses oleh:',
			suspectsFillBtn: 'Isi Suspects ke MDT',
			suspectsOnlyProcessed: 'Hanya yang toggle Processed',
			inlineSuspects: '+ Suspects',
			toastSuspectsFilled: 'Processed Suspect diperbarui dari bagian Criminals.',
			toastNoCriminals: 'Tidak ada suspect ditemukan di bagian Criminals MDT.',
			officerProfileTitle: 'Profil Petugas (Opsional)',
			officerProfileHint: 'Otomatis disuntikkan ke prompt agar Anda tidak perlu mengetik ulang nama/pangkat tiap laporan.',
			rankLabel: 'Pangkat',
			nameLabel: 'Nama',
			badgeLabel: 'Badge #',
			callsignLabel: 'Callsign',
			deptLabel: 'Departemen',
			uiLangLabel: 'Bahasa Antarmuka (UI)',
			saveSettings: 'Simpan Pengaturan',
			settingsSaved: 'Pengaturan tersimpan.',
			onboardTitle: 'Siapkan API Key untuk Mulai',
			onboardDesc: 'Tambahkan minimal satu API key OpenRouter (direkomendasikan) atau Groq. Key disimpan lokal & aman untuk stream.',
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
			toastUpdated: 'MDT diperbarui: RS, PC & Narrative terisi.',
			toastTruncated: 'MDT terisi, namun output terpotong batas token.',
			toastParseFailed: 'Output AI tidak memiliki header bagian yang valid.',
			toastViewRaw: 'Lihat Mentah',
			toastRetry: 'Coba Lagi',
			toastUndone: 'MDT dikembalikan ke kondisi sebelum auto-edit.',
			toastStopped: 'Generasi dihentikan.',
			toastDoneNoApply: 'Laporan selesai dibuat.',
			toastNoEditor: 'Buka halaman incident MDT yang memiliki Description editor.',
			toastEmptyNarrative: 'Bagian Narrative di MDT masih kosong. Tulis catatan di MDT atau langsung di panel ini.',
			toastExtInvalidated: 'Ekstensi baru diperbarui — refresh tab MDT ini untuk melanjutkan.',
			toastRefreshTab: 'Refresh Tab',
			toastAlreadyFormatted: 'Narrative MDT tampak sudah berupa hasil generate sebelumnya. Gunakan catatan asli?',
			toastUseOriginal: 'Pakai Catatan Asli',
			toastUseCurrent: 'Pakai Teks MDT Sekarang',
			popupActiveTab: 'Tab MDT Aktif',
			popupQuickControls: 'Kontrol Cepat Patroli',
			popupFullOptions: 'Full Options ↗',
			popupKeyManager: 'Kelola Key',
			popupSaveKey: 'Simpan',
			popupTest: 'Tes',
			popupNotOnMdt: 'bukan di MDT',
			popupReloadTab: 'refresh tab',
			popupNoEditor: 'tanpa editor',
			popupOpenMdtHint: 'Buka halaman incident di mdt.imeroleplay.com untuk mengedit otomatis.',
			popupReloadHint: 'Refresh tab MDT agar content script aktif.',
			popupReadOnlyHint: 'Mode Read-only (ekstensi akan auto-join saat mengisi).',
			popupLiveHint: 'LIVE EDITOR aktif — siap auto-complete.',
			popupOpenIncidentHint: 'Buka salah satu incident (contoh: /incident/19559) untuk menggunakan Auto-Complete.'
		},
		en: {
			ready: 'ready',
			generating: 'generating...',
			refining: 'refining...',
			streamingMdt: 'streaming to MDT...',
			finalizingMdt: 'finalizing MDT...',
			appliedMdt: 'applied to MDT',
			generated: 'generated',
			stopped: 'stopped',
			undone: 'undone',
			pulledMdt: 'pulled from MDT',
			parseError: 'parse error',
			truncatedPill: 'truncated',
			unsaved: 'unsaved',
			tabEditor: 'Editor',
			tabHistory: 'History',
			tabSettings: 'Settings',
			dockTitle: 'Docked mode (MDT stays interactive & pushed)',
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
			draftSaved: 'draft saved',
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
			rawFallbackTitle: 'Raw AI Output (could not parse MDT section headers)',
			truncatedWarn: 'Report may be incomplete (hit token limit). Inspect the ending or regenerate.',
			factGuardOk: 'Fact Guard: all plates/IDs/times verified',
			factGuardMissing: 'Missing from output:',
			factGuardAdded: 'New in output (verify):',
			refineBtn: 'Refine',
			refineConcise: 'More concise',
			refineFormal: 'More formal',
			refineDetail: 'Add detail',
			refineFix: 'Fix grammar',
			editableHint: 'Click generated text to edit inline before clicking Apply to MDT',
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
			execHint: 'Execution mode & proxy URL can only be changed on the Full Options page for security.',
			keyManagerTitle: 'API Keys (Stream-Safe)',
			testAllKeys: 'Test All Keys',
			rotateKey: 'Rotate Key',
			revealKeys: 'Reveal',
			hideKeys: 'Mask',
			addKeyPlaceholder: 'Paste OpenRouter (sk-or-...) or Groq (gsk_...) key...',
			addKeyBtn: 'Add Key',
			noKeysYet: 'No API keys added yet. Add an OpenRouter or Groq key below.',
			keyActiveBadge: 'Active',
			setActive: 'Set Active',
			keyHint: 'Raw keys are never sent to the MDT page. Key reveal is available only on Full Options.',
			proxyTitle: 'PHP Proxy Endpoint',
			openFullOptions: 'Open Full Options',
			behaviorTitle: 'MDT Auto-Edit Behavior',
			optAutoJoin: 'Auto-click "Join Editor" when Read-only',
			optStreamEdit: 'Stream edits live into MDT while generating',
			optAutoFillSuspects: 'Auto-fill Processed Suspect from Criminals during Auto-Complete',
			optAutoLeave: 'Auto-click "Leave" after applying report',
			optStrictMin: 'Enforce strict 80-word minimum in Direct mode',
			suspectsTitle: 'Processed Suspect (from Criminals)',
			suspectsEmpty: 'No suspects found in the Criminals section on this MDT page.',
			suspectsProcessedBy: 'Processed by:',
			suspectsFillBtn: 'Fill Suspects to MDT',
			suspectsOnlyProcessed: 'Only toggled Processed',
			inlineSuspects: '+ Suspects',
			toastSuspectsFilled: 'Processed Suspect updated from Criminals section.',
			toastNoCriminals: 'No suspects found in the MDT Criminals section.',
			officerProfileTitle: 'Officer Profile (Optional)',
			officerProfileHint: 'Automatically injected into prompts so you never re-type your rank/name each report.',
			rankLabel: 'Rank',
			nameLabel: 'Name',
			badgeLabel: 'Badge #',
			callsignLabel: 'Callsign',
			deptLabel: 'Department',
			uiLangLabel: 'Interface Language (UI)',
			saveSettings: 'Save Settings',
			settingsSaved: 'Settings saved.',
			onboardTitle: 'Add an API Key to Get Started',
			onboardDesc: 'Add at least one OpenRouter (recommended) or Groq API key. Keys stay local and safe for streaming.',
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
			toastUpdated: 'MDT updated: RS, PC & Narrative filled.',
			toastTruncated: 'MDT filled, but output hit token limit (may be truncated).',
			toastParseFailed: 'AI output could not be parsed into MDT sections.',
			toastViewRaw: 'View Raw',
			toastRetry: 'Retry',
			toastUndone: 'MDT restored to state before auto-edit.',
			toastStopped: 'Generation stopped.',
			toastDoneNoApply: 'Report generated.',
			toastNoEditor: 'Open an MDT incident page with a Description editor.',
			toastEmptyNarrative: 'MDT Narrative section is empty. Type rough notes in MDT or directly in this panel.',
			toastExtInvalidated: 'Extension was reloaded — refresh this MDT tab to continue.',
			toastRefreshTab: 'Refresh Tab',
			toastAlreadyFormatted: 'MDT Narrative already matches a generated report. Regenerate from your original notes?',
			toastUseOriginal: 'Use Original Notes',
			toastUseCurrent: 'Use Current Text',
			popupActiveTab: 'Active MDT Tab',
			popupQuickControls: 'Quick Shift Controls',
			popupFullOptions: 'Full Options ↗',
			popupKeyManager: 'Key Manager',
			popupSaveKey: 'Save',
			popupTest: 'Test',
			popupNotOnMdt: 'not on MDT',
			popupReloadTab: 'reload tab',
			popupNoEditor: 'no editor',
			popupOpenMdtHint: 'Open an incident page on mdt.imeroleplay.com to auto-edit.',
			popupReloadHint: 'Refresh the MDT tab so the content script is active.',
			popupReadOnlyHint: 'Read-only mode (extension will auto-join when filling).',
			popupLiveHint: 'LIVE EDITOR active — ready for auto-complete.',
			popupOpenIncidentHint: 'Open an incident (e.g. /incident/19559) to use Auto-Complete.'
		}
	};

	function t(uiLang, key) {
		const dict = I18N[uiLang === 'en' ? 'en' : 'id'];
		return dict[key] ?? I18N.en[key] ?? key;
	}

	return {
		isExtensionAlive,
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
