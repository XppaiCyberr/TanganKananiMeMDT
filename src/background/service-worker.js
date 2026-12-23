importScripts(
	'../shared/constants.js',
	'../shared/prompts.js',
	'../shared/report-parser.js',
	'../shared/ai-engine.js'
);

'use strict';

const {
	OPENROUTER_MODEL,
	MIN_INPUT_WORDS,
	MAX_HISTORY_ITEMS,
	DEFAULT_SETTINGS
} = globalThis.TKConstants;

const {
	normalizeTacs,
	buildChatMessages,
	getPromptTokenOverhead
} = globalThis.TKPrompts;

const {
	normalizeKeyList,
	resolveProviderMode,
	parseSelectedModel,
	createCooldownTracker,
	buildDirectAttemptQueue,
	extractErrorMessage,
	consumeSseResponse,
	executeDirectQueue,
	testSingleApiKey
} = globalThis.TKAiEngine;

const STORAGE_SETTINGS_KEY = 'tk_ext_settings';
const STORAGE_HISTORY_KEY = 'tk_ext_history';
const PROMPT_OVERHEAD = getPromptTokenOverhead();
const keyCooldowns = createCooldownTracker();

async function getSettings() {
	const data = await chrome.storage.local.get(STORAGE_SETTINGS_KEY);
	const stored = data?.[STORAGE_SETTINGS_KEY] || {};
	const apiKeys = normalizeKeyList(stored.apiKeys || []);
	const rawIdx = parseInt(stored.keyIndex ?? 0, 10);
	const keyIndex = apiKeys.length > 0 && Number.isFinite(rawIdx)
		? ((rawIdx % apiKeys.length) + apiKeys.length) % apiKeys.length
		: 0;

	return {
		...DEFAULT_SETTINGS,
		...stored,
		apiKeys,
		keyIndex,
		uiLang: stored.uiLang === 'en' ? 'en' : 'id',
		drawerDocked: stored.drawerDocked !== false,
		drawerWidth: Math.min(780, Math.max(420, parseInt(stored.drawerWidth, 10) || DEFAULT_SETTINGS.drawerWidth))
	};
}

async function saveSettings(partial) {
	const current = await getSettings();
	const merged = {
		...current,
		...partial
	};
	merged.apiKeys = normalizeKeyList(merged.apiKeys);
	if (!merged.apiKeys.length) {
		merged.keyIndex = 0;
	} else {
		const idx = parseInt(merged.keyIndex ?? 0, 10);
		merged.keyIndex = Number.isFinite(idx)
			? ((idx % merged.apiKeys.length) + merged.apiKeys.length) % merged.apiKeys.length
			: 0;
	}
	merged.phpProxyUrl = String(merged.phpProxyUrl || '').trim();
	merged.executionMode = merged.executionMode === 'php-proxy' ? 'php-proxy' : 'direct';
	merged.uiLang = merged.uiLang === 'en' ? 'en' : 'id';
	merged.drawerDocked = merged.drawerDocked !== false;
	merged.drawerWidth = Math.min(780, Math.max(420, parseInt(merged.drawerWidth, 10) || DEFAULT_SETTINGS.drawerWidth));

	await chrome.storage.local.set({ [STORAGE_SETTINGS_KEY]: merged });
	return merged;
}

async function rollKeyIndex(step = 1) {
	const settings = await getSettings();
	if (!settings.apiKeys.length) return settings;
	const nextIdx = (settings.keyIndex + step) % settings.apiKeys.length;
	return saveSettings({ keyIndex: nextIdx });
}

async function getHistory() {
	const data = await chrome.storage.local.get(STORAGE_HISTORY_KEY);
	return Array.isArray(data?.[STORAGE_HISTORY_KEY]) ? data[STORAGE_HISTORY_KEY] : [];
}

function pruneHistoryKeepingPinned(items) {
	if (items.length <= MAX_HISTORY_ITEMS) return items;
	const pinned = items.filter(it => it.pinned);
	const unpinned = items.filter(it => !it.pinned);
	const keepUnpinned = Math.max(0, MAX_HISTORY_ITEMS - pinned.length);
	const allowed = new Set([...pinned.slice(0, MAX_HISTORY_ITEMS), ...unpinned.slice(0, keepUnpinned)]);
	return items.filter(it => allowed.has(it));
}

async function saveHistoryItem(entry) {
	const list = await getHistory();
	const item = {
		id: entry.id || `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
		createdAt: entry.createdAt || new Date().toISOString(),
		incidentId: String(entry.incidentId || ''),
		incidentUrl: String(entry.incidentUrl || ''),
		incidentTitle: String(entry.incidentTitle || ''),
		reportMode: entry.reportMode === '90' ? '90' : 'standard',
		lang: String(entry.lang || 'auto'),
		model: String(entry.model || OPENROUTER_MODEL),
		input: String(entry.input || ''),
		output: String(entry.output || ''),
		pinned: Boolean(entry.pinned)
	};
	const next = pruneHistoryKeepingPinned([item, ...list]);
	await chrome.storage.local.set({ [STORAGE_HISTORY_KEY]: next });
	return next;
}

async function deleteHistoryItem(id) {
	const list = await getHistory();
	const next = list.filter(it => it.id !== id);
	await chrome.storage.local.set({ [STORAGE_HISTORY_KEY]: next });
	return next;
}

async function togglePinHistoryItem(id) {
	const list = await getHistory();
	const next = list.map(it => (it.id === id ? { ...it, pinned: !it.pinned } : it));
	await chrome.storage.local.set({ [STORAGE_HISTORY_KEY]: next });
	return next;
}

async function clearHistory() {
	await chrome.storage.local.set({ [STORAGE_HISTORY_KEY]: [] });
	return [];
}

function countWords(text) {
	const s = String(text || '').trim();
	return s ? s.split(/\s+/).length : 0;
}

async function checkProxyOriginPermission(urlStr) {
	let parsed;
	try {
		parsed = new URL(urlStr);
	} catch (_) {
		throw new Error('PHP Backend URL tidak valid. Gunakan format lengkap, misal http://localhost:8000/generate.php');
	}
	if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') {
		return;
	}
	const hasPerm = await chrome.permissions.contains({ origins: [`${parsed.origin}/*`] });
	if (!hasPerm) {
		throw new Error(`Izin akses host untuk ${parsed.origin} belum diberikan. Simpan atau Test URL melalui Popup / Full Options ekstensi terlebih dahulu.`);
	}
}

async function runPhpProxyGeneration(payload, settings, emit, signal) {
	const url = String(settings.phpProxyUrl || '').trim();
	if (!url) {
		throw new Error('PHP Backend URL is empty. Set it in Extension Settings or switch to Direct AI API mode.');
	}
	await checkProxyOriginPermission(url);

	const words = countWords(payload.wordSource);
	if (words < MIN_INPUT_WORDS) {
		throw new Error(`Minimal ${MIN_INPUT_WORDS} kata diperlukan untuk PHP backend generate.php (saat ini ${words} kata).`);
	}

	const activeKey = settings.apiKeys.length
		? settings.apiKeys[settings.keyIndex % settings.apiKeys.length]
		: '';

	const response = await fetch(url, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({
			input: payload.rawInput,
			reportMode: payload.reportMode,
			mainInput: payload.mainInput,
			tacs: payload.tacs,
			provider: payload.selectedCfg.provider,
			model: payload.selectedCfg.model,
			lang: payload.lang,
			apiKey: activeKey
		}),
		signal
	});

	if (!response.ok) {
		const errText = await response.text().catch(() => '');
		throw new Error(`HTTP ${response.status}: ${extractErrorMessage(errText, response.status)}`);
	}

	return consumeSseResponse({
		response,
		defaultModel: payload.selectedCfg.model,
		provider: 'php-proxy',
		onEvent: emit,
		signal
	});
}

async function runDirectGeneration(payload, settings, emit, signal) {
	const mode = resolveProviderMode(payload.selectedCfg.provider, payload.selectedCfg.model);
	if (!settings.apiKeys.length) {
		throw new Error('Belum ada API key. Tambahkan OpenRouter (sk-or-...) atau Groq (gsk_...) key di Settings / Popup ekstensi.');
	}

	const queue = buildDirectAttemptQueue(
		mode,
		settings.apiKeys,
		settings.keyIndex,
		payload.selectedCfg.model,
		{ cooldowns: keyCooldowns }
	);
	if (!queue.length) {
		if (mode === 'openrouter') {
			throw new Error('Tidak ada OpenRouter API key (sk-or-...) yang cocok untuk model yang dipilih. Pilih Auto atau tambahkan OpenRouter key.');
		}
		if (mode === 'groq') {
			throw new Error('Tidak ada Groq API key (gsk_...) yang cocok untuk model yang dipilih. Pilih Auto atau tambahkan Groq key.');
		}
		throw new Error('Tidak ada API key yang valid ditemukan.');
	}

	const promptInput = (payload.reportMode === '90' && payload.mainInput)
		? payload.mainInput
		: payload.rawInput;
	const messages = buildChatMessages(promptInput, payload.lang, payload.reportMode, payload.tacs);

	return executeDirectQueue({
		queue,
		messages,
		totalKeys: settings.apiKeys.length,
		onEvent: emit,
		onRotateKey: async (nextIdx) => {
			await saveSettings({ keyIndex: nextIdx });
		},
		cooldowns: keyCooldowns,
		signal
	});
}

chrome.runtime.onConnect.addListener(port => {
	if (port.name !== 'tk-generate') return;

	let activeController = null;
	let disconnected = false;

	const postSafe = (msg) => {
		if (disconnected) return;
		try {
			port.postMessage(msg);
		} catch (_) {}
	};

	port.onDisconnect.addListener(() => {
		disconnected = true;
		if (activeController) {
			activeController.abort();
			activeController = null;
		}
	});

	port.onMessage.addListener(async (msg) => {
		if (!msg || typeof msg !== 'object') return;
		if (msg.type === 'ABORT') {
			if (activeController) activeController.abort();
			return;
		}
		if (msg.type !== 'START') return;

		if (activeController) activeController.abort();
		activeController = new AbortController();

		try {
			const settings = await getSettings();
			const reportMode = msg.reportMode === '90' ? '90' : 'standard';
			const mainInput = String(msg.mainInput || '').trim();
			const rawInput = String(msg.input || mainInput || '').trim();
			const tacs = normalizeTacs(msg.tacs || []);
			const wordSource = reportMode === '90' && mainInput
				? [mainInput, ...tacs.map(t => t.text)].filter(Boolean).join(' ')
				: rawInput;

			if (!rawInput) {
				throw new Error('Incident narrative notes cannot be empty.');
			}
			if (reportMode === '90' && !mainInput) {
				throw new Error('Main Scene (90) notes cannot be empty.');
			}
			const words = countWords(wordSource);
			if (settings.strictMinWords && words < MIN_INPUT_WORDS) {
				throw new Error(`Minimal ${MIN_INPUT_WORDS} kata diperlukan untuk generate (saat ini ${words} kata).`);
			}

			const selectedCfg = parseSelectedModel(msg.model || settings.model);
			const payload = {
				rawInput,
				reportMode,
				mainInput,
				tacs,
				lang: String(msg.lang || settings.lang || 'auto'),
				wordSource,
				selectedCfg
			};

			const result = settings.executionMode === 'php-proxy'
				? await runPhpProxyGeneration(payload, settings, postSafe, activeController.signal)
				: await runDirectGeneration(payload, settings, postSafe, activeController.signal);

			const historyInput = reportMode === '90'
				? [`[MAIN SCENE / ROBBERY NOTES]\n${mainInput}`, ...tacs.map(t => `[POV TAC-${t.num} NOTES]\n${t.text}`)].join('\n\n')
				: rawInput;

			await saveHistoryItem({
				incidentId: msg.incidentId || '',
				incidentUrl: msg.incidentUrl || '',
				incidentTitle: msg.incidentTitle || '',
				reportMode,
				lang: payload.lang,
				model: result.model,
				input: historyInput,
				output: result.fullOutput
			});

			postSafe({
				type: 'done',
				fullOutput: result.fullOutput,
				model: result.model,
				provider: result.provider,
				usage: result.usage || null
			});
		} catch (err) {
			if (err?.name === 'AbortError') {
				postSafe({ type: 'aborted' });
			} else {
				postSafe({ type: 'error', message: err?.message || String(err) });
			}
		} finally {
			activeController = null;
		}
	});
});

async function testConnection(settings, testAll = false) {
	if (settings.executionMode === 'php-proxy') {
		const url = String(settings.phpProxyUrl || '').trim();
		if (!url) return { ok: false, message: 'PHP Backend URL is empty.' };
		await checkProxyOriginPermission(url);
		const res = await fetch(url, { method: 'GET' });
		if (res.status === 405 || res.ok) {
			return { ok: true, message: `PHP endpoint reachable (HTTP ${res.status}).` };
		}
		return { ok: false, message: `PHP endpoint returned HTTP ${res.status}.` };
	}

	if (!settings.apiKeys.length) {
		return { ok: false, message: 'No API key configured.', keyResults: [] };
	}

	if (testAll) {
		const keyResults = await Promise.all(
			settings.apiKeys.map((k, index) =>
				testSingleApiKey(k, fetch, keyCooldowns).then(r => ({ ...r, index }))
			)
		);
		const okCount = keyResults.filter(r => r.ok).length;
		const total = keyResults.length;
		return {
			ok: okCount > 0,
			message: okCount === total
				? `${okCount}/${total} key valid.`
				: `${okCount}/${total} key valid.`,
			keyResults
		};
	}

	const activeIdx = settings.keyIndex % settings.apiKeys.length;
	const single = await testSingleApiKey(settings.apiKeys[activeIdx], fetch, keyCooldowns);
	return {
		ok: single.ok,
		message: `${single.provider === 'groq' ? 'Groq' : 'OpenRouter'}: ${single.message}`,
		keyResults: [{ ...single, index: activeIdx }]
	};
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
	if (!msg || typeof msg !== 'object') return false;

	(async () => {
		try {
			switch (msg.type) {
				case 'GET_SETTINGS': {
					const settings = await getSettings();
					sendResponse({
						ok: true,
						settings,
						promptOverhead: PROMPT_OVERHEAD,
						cooldowns: keyCooldowns.snapshot()
					});
					break;
				}
				case 'SAVE_SETTINGS': {
					const settings = await saveSettings(msg.settings || {});
					sendResponse({
						ok: true,
						settings,
						promptOverhead: PROMPT_OVERHEAD,
						cooldowns: keyCooldowns.snapshot()
					});
					break;
				}
				case 'ROLL_KEY': {
					const settings = await rollKeyIndex(1);
					sendResponse({ ok: true, settings });
					break;
				}
				case 'SET_KEY_INDEX': {
					const settings = await saveSettings({ keyIndex: parseInt(msg.keyIndex, 10) || 0 });
					sendResponse({ ok: true, settings });
					break;
				}
				case 'TEST_CONNECTION': {
					const current = await getSettings();
					const candidate = msg.settings
						? {
							...current,
							...msg.settings,
							apiKeys: normalizeKeyList(msg.settings.apiKeys ?? current.apiKeys)
						}
						: current;
					const result = await testConnection(candidate, Boolean(msg.testAll));
					sendResponse(result);
					break;
				}
				case 'GET_HISTORY': {
					const history = await getHistory();
					sendResponse({ ok: true, history });
					break;
				}
				case 'DELETE_HISTORY_ITEM': {
					const history = await deleteHistoryItem(msg.id);
					sendResponse({ ok: true, history });
					break;
				}
				case 'TOGGLE_PIN_HISTORY': {
					const history = await togglePinHistoryItem(msg.id);
					sendResponse({ ok: true, history });
					break;
				}
				case 'CLEAR_HISTORY': {
					await clearHistory();
					sendResponse({ ok: true, history: [] });
					break;
				}
				case 'OPEN_OPTIONS': {
					await chrome.runtime.openOptionsPage();
					sendResponse({ ok: true });
					break;
				}
				default:
					sendResponse({ ok: false, message: `Unknown message type: ${msg.type}` });
			}
		} catch (err) {
			sendResponse({ ok: false, message: err?.message || String(err) });
		}
	})();

	return true;
});

if (chrome.commands?.onCommand) {
	chrome.commands.onCommand.addListener(async (command) => {
		try {
			const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
			if (!tab?.id || !tab.url || !tab.url.startsWith('https://mdt.imeroleplay.com/')) return;
			if (command === 'auto-complete') {
				chrome.tabs.sendMessage(tab.id, { type: 'POPUP_AUTO_COMPLETE' }).catch(() => {});
			} else if (command === 'toggle-panel') {
				chrome.tabs.sendMessage(tab.id, { type: 'POPUP_TOGGLE_DRAWER' }).catch(() => {});
			}
		} catch (_) {}
	});
}
