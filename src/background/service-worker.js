importScripts(
	'../shared/constants.js',
	'../shared/prompts.js',
	'../shared/report-parser.js',
	'../shared/ai-engine.js',
	'../shared/settings-policy.js'
);

'use strict';

const {
	OPENROUTER_MODEL,
	MIN_INPUT_WORDS,
	MAX_HISTORY_ITEMS,
	MAX_DRAFT_ITEMS,
	DEFAULT_SETTINGS
} = globalThis.TKConstants;

const {
	normalizeTacs,
	buildChatMessages,
	buildRefineMessages,
	getPromptTokenOverhead
} = globalThis.TKPrompts;

const {
	normalizeKeyList,
	computeMaxTokens,
	resolveProviderMode,
	parseSelectedModel,
	createCooldownTracker,
	buildDirectAttemptQueue,
	extractErrorMessage,
	consumeSseResponse,
	executeDirectQueue,
	testSingleApiKey
} = globalThis.TKAiEngine;

const Policy = globalThis.TKSettingsPolicy;

const STORAGE_SETTINGS_KEY = 'tk_ext_settings';
const STORAGE_KEY_STATE_KEY = 'tk_ext_key_state';
const STORAGE_HISTORY_KEY = 'tk_ext_history';
const STORAGE_DRAFTS_KEY = 'tk_ext_drafts';
const SESSION_COOLDOWNS_KEY = 'tk_cooldowns';
const SESSION_SIDEPANEL_INTENT_KEY = 'tk_sidepanel_intent';

function configureSidePanelBehavior() {
	try {
		chrome.sidePanel?.setPanelBehavior?.({ openPanelOnActionClick: true }).catch(() => {});
	} catch (_) {}
}
configureSidePanelBehavior();
chrome.runtime.onInstalled?.addListener?.(configureSidePanelBehavior);

const PROMPT_OVERHEAD = getPromptTokenOverhead();
const keyCooldowns = createCooldownTracker();
let cooldownsLoaded = false;

// R6: Serialize storage mutations through a promise queue to prevent read-modify-write races
let storageQueue = Promise.resolve();
function withStorageLock(fn) {
	const next = storageQueue.then(fn, fn);
	storageQueue = next.catch(() => {});
	return next;
}

async function ensureCooldownsLoaded() {
	if (cooldownsLoaded) return;
	cooldownsLoaded = true;
	try {
		if (chrome.storage?.session?.get) {
			const data = await chrome.storage.session.get(SESSION_COOLDOWNS_KEY);
			if (data?.[SESSION_COOLDOWNS_KEY]) {
				keyCooldowns.importState(data[SESSION_COOLDOWNS_KEY]);
			}
		}
	} catch (_) {}
}

async function persistCooldowns() {
	try {
		if (chrome.storage?.session?.set) {
			await chrome.storage.session.set({
				[SESSION_COOLDOWNS_KEY]: keyCooldowns.exportState()
			});
		}
	} catch (_) {}
}

function getCooldownSnapshotById(apiKeys) {
	const snap = keyCooldowns.snapshot();
	const byId = {};
	for (const key of (apiKeys || [])) {
		if (snap[key]) {
			byId[Policy.keyFingerprint(key)] = snap[key];
		}
	}
	return byId;
}

async function getRawSettingsAndKeyState() {
	const data = await chrome.storage.local.get([STORAGE_SETTINGS_KEY, STORAGE_KEY_STATE_KEY]);
	const stored = data?.[STORAGE_SETTINGS_KEY] || {};
	const storedKeyState = data?.[STORAGE_KEY_STATE_KEY] || {};
	const apiKeys = normalizeKeyList(stored.apiKeys || []);

	// Migrate legacy keyIndex from tk_ext_settings if tk_ext_key_state has not been initialized yet
	const mergedKeyState = {
		activeKeyId: storedKeyState.activeKeyId || '',
		keyIndex: storedKeyState.keyIndex ?? stored.keyIndex ?? 0
	};
	const resolvedIdx = Policy.resolveActiveKeyIndex(apiKeys, mergedKeyState);
	const resolvedId = apiKeys.length ? Policy.keyFingerprint(apiKeys[resolvedIdx]) : '';

	const settings = {
		...DEFAULT_SETTINGS,
		...stored,
		apiKeys,
		keyIndex: resolvedIdx,
		activeKeyId: resolvedId,
		uiLang: stored.uiLang === 'en' ? 'en' : 'id',
		drawerDocked: stored.drawerDocked !== false,
		drawerWidth: Math.min(780, Math.max(420, parseInt(stored.drawerWidth, 10) || DEFAULT_SETTINGS.drawerWidth)),
		officerProfile: Policy.normalizeOfficerProfile(stored.officerProfile)
	};

	return {
		settings,
		keyState: { activeKeyId: resolvedId, keyIndex: resolvedIdx }
	};
}

async function saveKeyState(apiKeys, nextState) {
	const idx = Policy.resolveActiveKeyIndex(apiKeys, nextState);
	const id = apiKeys.length ? Policy.keyFingerprint(apiKeys[idx]) : '';
	const keyState = { activeKeyId: id, keyIndex: idx };
	await chrome.storage.local.set({ [STORAGE_KEY_STATE_KEY]: keyState });
	return keyState;
}

async function saveSettingsLocked(partial, isPrivileged) {
	return withStorageLock(async () => {
		const { settings: current, keyState: currentKeyState } = await getRawSettingsAndKeyState();
		const filtered = Policy.filterSettingsPatchForSender(partial, isPrivileged);
		const merged = {
			...current,
			...filtered
		};
		merged.apiKeys = normalizeKeyList(merged.apiKeys);
		merged.phpProxyUrl = String(merged.phpProxyUrl || '').trim();
		merged.executionMode = merged.executionMode === 'php-proxy' ? 'php-proxy' : 'direct';
		merged.uiLang = merged.uiLang === 'en' ? 'en' : 'id';
		merged.drawerDocked = merged.drawerDocked !== false;
		merged.drawerWidth = Math.min(780, Math.max(420, parseInt(merged.drawerWidth, 10) || DEFAULT_SETTINGS.drawerWidth));
		merged.officerProfile = Policy.normalizeOfficerProfile(merged.officerProfile);

		// Keep keyIndex out of tk_ext_settings so rotation never triggers settings resets (B3)
		const nextKeyStateInput = {
			activeKeyId: typeof filtered.activeKeyId === 'string' ? filtered.activeKeyId : currentKeyState.activeKeyId,
			keyIndex: filtered.keyIndex !== undefined ? filtered.keyIndex : currentKeyState.keyIndex
		};
		delete merged.keyIndex;
		delete merged.activeKeyId;

		await chrome.storage.local.set({ [STORAGE_SETTINGS_KEY]: merged });
		const keyState = await saveKeyState(merged.apiKeys, nextKeyStateInput);

		return {
			settings: { ...merged, keyIndex: keyState.keyIndex, activeKeyId: keyState.activeKeyId },
			keyState
		};
	});
}

async function rotateKeyByIndex(nextIdx) {
	return withStorageLock(async () => {
		const { settings } = await getRawSettingsAndKeyState();
		if (!settings.apiKeys.length) return { settings, keyState: { activeKeyId: '', keyIndex: 0 } };
		const safeIdx = ((nextIdx % settings.apiKeys.length) + settings.apiKeys.length) % settings.apiKeys.length;
		const keyState = await saveKeyState(settings.apiKeys, {
			activeKeyId: Policy.keyFingerprint(settings.apiKeys[safeIdx]),
			keyIndex: safeIdx
		});
		return {
			settings: { ...settings, keyIndex: keyState.keyIndex, activeKeyId: keyState.activeKeyId },
			keyState
		};
	});
}

async function addKeysLocked(rawKeys) {
	return withStorageLock(async () => {
		const incoming = normalizeKeyList(rawKeys);
		const { settings: current, keyState: currentKeyState } = await getRawSettingsAndKeyState();
		if (!incoming.length) return { settings: current, keyState: currentKeyState, addedCount: 0 };

		const beforeCount = current.apiKeys.length;
		const mergedKeys = normalizeKeyList([...current.apiKeys, ...incoming]);
		const addedCount = mergedKeys.length - beforeCount;

		const stored = { ...current, apiKeys: mergedKeys };
		delete stored.keyIndex;
		delete stored.activeKeyId;
		await chrome.storage.local.set({ [STORAGE_SETTINGS_KEY]: stored });

		const keyState = await saveKeyState(mergedKeys, currentKeyState);
		return {
			settings: { ...stored, keyIndex: keyState.keyIndex, activeKeyId: keyState.activeKeyId },
			keyState,
			addedCount
		};
	});
}

async function removeKeyByIdLocked(keyId) {
	return withStorageLock(async () => {
		const { settings: current, keyState: currentKeyState } = await getRawSettingsAndKeyState();
		const targetId = String(keyId || '').trim();
		const nextKeys = current.apiKeys.filter(k => Policy.keyFingerprint(k) !== targetId);

		const stored = { ...current, apiKeys: nextKeys };
		delete stored.keyIndex;
		delete stored.activeKeyId;
		await chrome.storage.local.set({ [STORAGE_SETTINGS_KEY]: stored });

		// Preserves current activeKeyId automatically if another key was removed (fixes B4)
		const keyState = await saveKeyState(nextKeys, currentKeyState);
		return {
			settings: { ...stored, keyIndex: keyState.keyIndex, activeKeyId: keyState.activeKeyId },
			keyState
		};
	});
}

async function setActiveKeyByIdLocked(keyId) {
	return withStorageLock(async () => {
		const { settings: current } = await getRawSettingsAndKeyState();
		const targetId = String(keyId || '').trim();
		const idx = current.apiKeys.findIndex(k => Policy.keyFingerprint(k) === targetId);
		if (idx === -1) {
			return { settings: current, keyState: { activeKeyId: current.activeKeyId, keyIndex: current.keyIndex } };
		}
		const keyState = await saveKeyState(current.apiKeys, { activeKeyId: targetId, keyIndex: idx });
		return {
			settings: { ...current, keyIndex: keyState.keyIndex, activeKeyId: keyState.activeKeyId },
			keyState
		};
	});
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
	return withStorageLock(async () => {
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
	});
}

async function deleteHistoryItem(id) {
	return withStorageLock(async () => {
		const list = await getHistory();
		const next = list.filter(it => it.id !== id);
		await chrome.storage.local.set({ [STORAGE_HISTORY_KEY]: next });
		return next;
	});
}

async function togglePinHistoryItem(id) {
	return withStorageLock(async () => {
		const list = await getHistory();
		const next = list.map(it => (it.id === id ? { ...it, pinned: !it.pinned } : it));
		await chrome.storage.local.set({ [STORAGE_HISTORY_KEY]: next });
		return next;
	});
}

async function clearHistory() {
	return withStorageLock(async () => {
		await chrome.storage.local.set({ [STORAGE_HISTORY_KEY]: [] });
		return [];
	});
}

// F1: Per-incident drafts (LRU capped at MAX_DRAFT_ITEMS)
async function getDraft(incidentKey) {
	const key = String(incidentKey || '').trim();
	if (!key) return null;
	const data = await chrome.storage.local.get(STORAGE_DRAFTS_KEY);
	const map = data?.[STORAGE_DRAFTS_KEY] || {};
	return map[key] || null;
}

async function saveDraft(incidentKey, draft) {
	const key = String(incidentKey || '').trim();
	if (!key) return null;
	return withStorageLock(async () => {
		const data = await chrome.storage.local.get(STORAGE_DRAFTS_KEY);
		const map = { ...(data?.[STORAGE_DRAFTS_KEY] || {}) };
		map[key] = {
			reportMode: draft?.reportMode === '90' ? '90' : 'standard',
			standardText: String(draft?.standardText || ''),
			robberyMain: String(draft?.robberyMain || ''),
			tacs: Array.isArray(draft?.tacs)
				? draft.tacs.slice(0, 20).map((t, i) => ({
					num: Math.max(1, Math.min(99, parseInt(t?.num, 10) || (i + 1))),
					text: String(t?.text || '')
				}))
				: [],
			updatedAt: Date.now()
		};
		const keys = Object.keys(map);
		if (keys.length > MAX_DRAFT_ITEMS) {
			keys.sort((a, b) => (map[a]?.updatedAt || 0) - (map[b]?.updatedAt || 0));
			for (const oldKey of keys.slice(0, keys.length - MAX_DRAFT_ITEMS)) {
				delete map[oldKey];
			}
		}
		await chrome.storage.local.set({ [STORAGE_DRAFTS_KEY]: map });
		return map[key];
	});
}

async function deleteDraft(incidentKey) {
	const key = String(incidentKey || '').trim();
	if (!key) return;
	return withStorageLock(async () => {
		const data = await chrome.storage.local.get(STORAGE_DRAFTS_KEY);
		const map = { ...(data?.[STORAGE_DRAFTS_KEY] || {}) };
		delete map[key];
		await chrome.storage.local.set({ [STORAGE_DRAFTS_KEY]: map });
	});
}

function countWords(text) {
	const s = String(text || '').trim();
	return s ? s.split(/\s+/).length : 0;
}

function keepSwAlive() {
	try {
		chrome.runtime.getPlatformInfo?.(() => {});
	} catch (_) {}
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
		throw new Error('PHP Backend URL is empty. Set it in Full Options or switch to Direct AI API mode.');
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
		signal,
		onHeartbeat: keepSwAlive
	});
}

async function runDirectMessages({ messages, selectedCfg, settings, maxTokens, emit, signal }) {
	await ensureCooldownsLoaded();
	const mode = resolveProviderMode(selectedCfg.provider, selectedCfg.model);
	if (!settings.apiKeys.length) {
		throw new Error('Belum ada API key. Tambahkan OpenRouter (sk-or-...) atau Groq (gsk_...) key di Settings / Full Options.');
	}

	const queue = buildDirectAttemptQueue(
		mode,
		settings.apiKeys,
		settings.keyIndex,
		selectedCfg.model,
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

	return executeDirectQueue({
		queue,
		messages,
		totalKeys: settings.apiKeys.length,
		maxTokens,
		onEvent: emit,
		onRotateKey: async (nextIdx) => {
			await rotateKeyByIndex(nextIdx);
		},
		onCooldownChange: persistCooldowns,
		onHeartbeat: keepSwAlive,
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
		if (msg.type === 'PONG') {
			keepSwAlive();
			return;
		}
		if (msg.type === 'ABORT') {
			if (activeController) activeController.abort();
			return;
		}

		// F2: Single-section refine / regenerate
		if (msg.type === 'REFINE') {
			if (activeController) activeController.abort();
			activeController = new AbortController();
			const sectionKey = String(msg.sectionKey || '');
			try {
				const { settings } = await getRawSettingsAndKeyState();
				if (settings.executionMode !== 'direct') {
					throw new Error('Per-section refine membutuhkan Direct AI API mode.');
				}
				const selectedCfg = parseSelectedModel(msg.model || settings.model);
				const messages = buildRefineMessages({
					sectionLabel: String(msg.sectionLabel || sectionKey || 'Section'),
					currentText: String(msg.currentText || ''),
					instruction: String(msg.instruction || ''),
					originalNotes: String(msg.originalNotes || ''),
					preferredLang: String(msg.lang || settings.lang || 'auto'),
					context: {
						officerProfile: settings.officerProfile,
						templateMeta: msg.templateMeta || null
					}
				});

				const emitRefine = (ev) => {
					if (ev.type === 'chunk') {
						postSafe({ type: 'refine_chunk', sectionKey, delta: ev.delta, model: ev.model, provider: ev.provider });
					} else if (ev.type === 'ping') {
						postSafe({ type: 'ping' });
					} else if (ev.type === 'retry' || ev.type === 'reset') {
						postSafe({ ...ev, sectionKey });
					}
				};

				const result = await runDirectMessages({
					messages,
					selectedCfg,
					settings,
					maxTokens: computeMaxTokens('refine'),
					emit: emitRefine,
					signal: activeController.signal
				});

				postSafe({
					type: 'refine_done',
					sectionKey,
					text: result.fullOutput,
					model: result.model,
					provider: result.provider,
					usage: result.usage || null,
					truncated: Boolean(result.truncated)
				});
			} catch (err) {
				if (err?.name === 'AbortError') {
					postSafe({ type: 'aborted', sectionKey });
				} else {
					postSafe({ type: 'error', sectionKey, message: err?.message || String(err) });
				}
			} finally {
				activeController = null;
			}
			return;
		}

		if (msg.type !== 'START') return;

		if (activeController) activeController.abort();
		activeController = new AbortController();

		try {
			const { settings } = await getRawSettingsAndKeyState();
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

			let result;
			if (settings.executionMode === 'php-proxy') {
				result = await runPhpProxyGeneration(payload, settings, postSafe, activeController.signal);
			} else {
				const promptInput = (reportMode === '90' && mainInput) ? mainInput : rawInput;
				const messages = buildChatMessages(promptInput, payload.lang, reportMode, tacs, {
					officerProfile: settings.officerProfile,
					templateMeta: msg.templateMeta || null
				});
				result = await runDirectMessages({
					messages,
					selectedCfg,
					settings,
					maxTokens: computeMaxTokens(reportMode, tacs.length),
					emit: postSafe,
					signal: activeController.signal
				});
			}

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
				usage: result.usage || null,
				finishReason: result.finishReason || null,
				truncated: Boolean(result.truncated)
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
	await ensureCooldownsLoaded();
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
				testSingleApiKey(k, fetch, keyCooldowns).then(r => ({
					...r,
					index,
					id: Policy.keyFingerprint(k)
				}))
			)
		);
		const okCount = keyResults.filter(r => r.ok).length;
		const total = keyResults.length;
		return {
			ok: okCount > 0,
			message: `${okCount}/${total} key valid.`,
			keyResults
		};
	}

	const activeIdx = settings.keyIndex % settings.apiKeys.length;
	const activeKey = settings.apiKeys[activeIdx];
	const single = await testSingleApiKey(activeKey, fetch, keyCooldowns);
	return {
		ok: single.ok,
		message: `${single.provider === 'groq' ? 'Groq' : 'OpenRouter'}: ${single.message}`,
		keyResults: [{ ...single, index: activeIdx, id: Policy.keyFingerprint(activeKey) }]
	};
}

function formatSettingsResponse(settings, keyState, isPrivileged) {
	const cdById = getCooldownSnapshotById(settings.apiKeys);
	if (isPrivileged) {
		return {
			ok: true,
			settings: {
				...settings,
				keys: Policy.buildSanitizedKeySummaries(settings.apiKeys, keyState, cdById)
			},
			promptOverhead: PROMPT_OVERHEAD
		};
	}
	return {
		ok: true,
		settings: Policy.sanitizeSettingsForContent(settings, keyState, cdById),
		promptOverhead: PROMPT_OVERHEAD
	};
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
	if (!msg || typeof msg !== 'object') return false;

	// Must invoke chrome.sidePanel.open() SYNCHRONOUSLY before any await to preserve user gesture!
	if (msg.type === 'OPEN_SIDE_PANEL') {
		const target = sender.tab?.windowId
			? { windowId: sender.tab.windowId }
			: (sender.tab?.id ? { tabId: sender.tab.id } : null);
		const intent = {
			tab: msg.tab || 'editor',
			sync: msg.sync || null,
			ts: Date.now()
		};

		let openPromise = Promise.resolve();
		if (target && chrome.sidePanel?.open) {
			try {
				openPromise = chrome.sidePanel.open(target);
			} catch (err) {
				openPromise = Promise.reject(err);
			}
		}

		(async () => {
			try {
				if (chrome.storage?.session?.set) {
					await chrome.storage.session.set({ [SESSION_SIDEPANEL_INTENT_KEY]: intent });
				}
				await openPromise;
				chrome.runtime.sendMessage({ type: 'SIDEPANEL_INTENT', intent }).catch(() => {});
				sendResponse({ ok: true });
			} catch (err) {
				sendResponse({ ok: false, message: err?.message || String(err) });
			}
		})();
		return true;
	}

	const isPrivileged = Policy.isPrivilegedSender(sender, chrome.runtime.id);

	(async () => {
		try {
			await ensureCooldownsLoaded();
			switch (msg.type) {
				case 'GET_SETTINGS': {
					const { settings, keyState } = await getRawSettingsAndKeyState();
					sendResponse(formatSettingsResponse(settings, keyState, isPrivileged));
					break;
				}
				case 'SAVE_SETTINGS': {
					const { settings, keyState } = await saveSettingsLocked(msg.settings || {}, isPrivileged);
					sendResponse(formatSettingsResponse(settings, keyState, isPrivileged));
					break;
				}
				case 'ADD_KEYS': {
					const { settings, keyState, addedCount } = await addKeysLocked(msg.keys || []);
					sendResponse({
						...formatSettingsResponse(settings, keyState, isPrivileged),
						addedCount
					});
					break;
				}
				case 'REMOVE_KEY': {
					const { settings, keyState } = await removeKeyByIdLocked(msg.id);
					sendResponse(formatSettingsResponse(settings, keyState, isPrivileged));
					break;
				}
				case 'SET_ACTIVE_KEY': {
					const { settings, keyState } = await setActiveKeyByIdLocked(msg.id);
					sendResponse(formatSettingsResponse(settings, keyState, isPrivileged));
					break;
				}
				case 'ROLL_KEY': {
					const { settings: cur } = await getRawSettingsAndKeyState();
					const { settings, keyState } = await rotateKeyByIndex((cur.keyIndex || 0) + 1);
					sendResponse(formatSettingsResponse(settings, keyState, isPrivileged));
					break;
				}
				case 'SET_KEY_INDEX': {
					if (!isPrivileged) {
						sendResponse({ ok: false, message: 'Use SET_ACTIVE_KEY with key id.' });
						break;
					}
					const { settings, keyState } = await rotateKeyByIndex(parseInt(msg.keyIndex, 10) || 0);
					sendResponse(formatSettingsResponse(settings, keyState, isPrivileged));
					break;
				}
				case 'TEST_KEYS': {
					const { settings } = await getRawSettingsAndKeyState();
					const result = await testConnection({ ...settings, executionMode: 'direct' }, true);
					sendResponse(result);
					break;
				}
				case 'TEST_CONNECTION': {
					const { settings: current } = await getRawSettingsAndKeyState();
					// S3: Content scripts can ONLY test stored configuration (no arbitrary URL/key overrides)
					const candidate = (isPrivileged && msg.settings)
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
				case 'GET_DRAFT': {
					const draft = await getDraft(msg.incidentKey);
					sendResponse({ ok: true, draft });
					break;
				}
				case 'SAVE_DRAFT': {
					const draft = await saveDraft(msg.incidentKey, msg.draft);
					sendResponse({ ok: true, draft });
					break;
				}
				case 'DELETE_DRAFT': {
					await deleteDraft(msg.incidentKey);
					sendResponse({ ok: true });
					break;
				}
				case 'CONSUME_SIDEPANEL_INTENT': {
					if (!isPrivileged) {
						sendResponse({ ok: false, message: 'Forbidden' });
						break;
					}
					let intent = null;
					if (chrome.storage?.session?.get) {
						const data = await chrome.storage.session.get(SESSION_SIDEPANEL_INTENT_KEY);
						intent = data?.[SESSION_SIDEPANEL_INTENT_KEY] || null;
						await chrome.storage.session.remove(SESSION_SIDEPANEL_INTENT_KEY).catch(() => {});
					}
					sendResponse({ ok: true, intent });
					break;
				}
				case 'SYNC_SIDEPANEL_STATE': {
					const payload = msg.sync || null;
					if (payload) {
						chrome.runtime.sendMessage({ type: 'SIDEPANEL_SYNC', sync: payload }).catch(() => {});
					}
					sendResponse({ ok: true });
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
	chrome.commands.onCommand.addListener((command, tab) => {
		if (command === 'toggle-panel') {
			// Call synchronously using the tab argument to preserve user gesture for sidePanel.open
			const target = tab?.windowId
				? { windowId: tab.windowId }
				: (tab?.id ? { tabId: tab.id } : null);
			if (target && chrome.sidePanel?.open) {
				chrome.sidePanel.open(target).catch(() => {});
			}
			return;
		}
		if (command === 'auto-complete') {
			if (tab?.id && tab.url?.startsWith('https://mdt.imeroleplay.com/')) {
				chrome.tabs.sendMessage(tab.id, { type: 'POPUP_AUTO_COMPLETE' }).catch(() => {});
				return;
			}
			chrome.tabs.query({ active: true, currentWindow: true }).then(([active]) => {
				if (active?.id && active.url?.startsWith('https://mdt.imeroleplay.com/')) {
					chrome.tabs.sendMessage(active.id, { type: 'POPUP_AUTO_COMPLETE' }).catch(() => {});
				}
			}).catch(() => {});
		}
	});
}
