(function (root, factory) {
	const constants = typeof module === 'object' && module.exports && typeof require === 'function'
		? require('./constants.js')
		: root.TKConstants;
	const aiEngine = typeof module === 'object' && module.exports && typeof require === 'function'
		? require('./ai-engine.js')
		: root.TKAiEngine;
	const api = factory(constants, aiEngine);
	if (typeof module === 'object' && module.exports) {
		module.exports = api;
	}
	root.TKSettingsPolicy = api;
})(typeof globalThis !== 'undefined' ? globalThis : self, function (Constants, Engine) {
	'use strict';

	const CONTENT_SAFE_SETTING_KEYS = new Set([
		'model',
		'lang',
		'uiLang',
		'reportMode',
		'autoJoinEditor',
		'autoApplyOnGenerate',
		'streamEditToMdt',
		'autoFillProcessedSuspects',
		'strictMinWords',
		'autoLeaveAfterApply',
		'drawerDocked',
		'drawerWidth',
		'officerProfile'
	]);

	/**
	 * Deterministic non-reversible fingerprint for identifying an API key without exposing it.
	 */
	function keyFingerprint(key) {
		const s = String(key || '').trim();
		if (!s) return '';
		let h1 = 0x811c9dc5;
		let h2 = 0x9e3779b1;
		for (let i = 0; i < s.length; i++) {
			const c = s.charCodeAt(i);
			h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
			h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b) >>> 0;
		}
		return `k_${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
	}

	function isPrivilegedSender(sender, extensionId) {
		if (!sender || !extensionId) return false;
		const url = String(sender.url || sender.origin || '');
		const expectedPrefix = `chrome-extension://${extensionId}/`;
		return url === `chrome-extension://${extensionId}` || url.startsWith(expectedPrefix);
	}

	function normalizeOfficerProfile(raw) {
		const src = raw && typeof raw === 'object' ? raw : {};
		const clean = (v, max = 64) => String(v || '').trim().slice(0, max);
		return {
			rank: clean(src.rank, 32),
			name: clean(src.name, 64),
			badge: clean(src.badge, 24),
			callsign: clean(src.callsign, 32),
			department: clean(src.department, 48)
		};
	}

	function filterSettingsPatchForSender(patch, isPrivileged) {
		if (!patch || typeof patch !== 'object') return {};
		if (isPrivileged) return { ...patch };
		const safe = {};
		for (const [k, v] of Object.entries(patch)) {
			if (CONTENT_SAFE_SETTING_KEYS.has(k)) {
				safe[k] = k === 'officerProfile' ? normalizeOfficerProfile(v) : v;
			}
		}
		return safe;
	}

	function resolveActiveKeyIndex(apiKeys, keyState = {}) {
		const keys = Array.isArray(apiKeys) ? apiKeys : [];
		if (!keys.length) return 0;
		if (keyState && typeof keyState.activeKeyId === 'string' && keyState.activeKeyId) {
			const idx = keys.findIndex(k => keyFingerprint(k) === keyState.activeKeyId);
			if (idx !== -1) return idx;
		}
		const rawIdx = parseInt(keyState?.keyIndex ?? 0, 10);
		return Number.isFinite(rawIdx)
			? ((rawIdx % keys.length) + keys.length) % keys.length
			: 0;
	}

	function resolveActiveKeyId(apiKeys, keyState = {}) {
		const keys = Array.isArray(apiKeys) ? apiKeys : [];
		if (!keys.length) return '';
		const idx = resolveActiveKeyIndex(keys, keyState);
		return keyFingerprint(keys[idx]);
	}

	function buildSanitizedKeySummaries(apiKeys, keyState = {}, cooldownSnapshot = {}) {
		const keys = Array.isArray(apiKeys) ? apiKeys : [];
		const activeIdx = resolveActiveKeyIndex(keys, keyState);
		return keys.map((key, idx) => {
			const id = keyFingerprint(key);
			const cd = cooldownSnapshot?.[id] || cooldownSnapshot?.[key] || null;
			const cooldownMs = typeof cd === 'number' ? cd : (cd?.remainingMs || 0);
			const cooldownReason = typeof cd === 'object' && cd ? (cd.reason || '') : (cooldownMs > 0 ? 'rate-limited' : '');
			return {
				id,
				provider: Engine.detectKeyProvider(key),
				masked: Engine.maskApiKey(key),
				active: idx === activeIdx,
				cooldownMs,
				cooldownReason
			};
		});
	}

	/**
	 * Produce a content-script-safe settings view containing ZERO raw API keys.
	 */
	function sanitizeSettingsForContent(settings, keyState = {}, cooldownSnapshot = {}) {
		const s = settings && typeof settings === 'object' ? settings : {};
		const apiKeys = Array.isArray(s.apiKeys) ? s.apiKeys : [];
		const keys = buildSanitizedKeySummaries(apiKeys, keyState, cooldownSnapshot);
		const activeEntry = keys.find(k => k.active) || null;
		const proxyUrl = String(s.phpProxyUrl || '').trim();
		let proxyHost = '';
		if (proxyUrl) {
			try {
				proxyHost = new URL(proxyUrl).origin;
			} catch (_) {
				proxyHost = '(invalid URL)';
			}
		}

		return {
			executionMode: s.executionMode === 'php-proxy' ? 'php-proxy' : 'direct',
			hasPhpProxy: Boolean(proxyUrl),
			phpProxyHost: proxyHost,
			hasApiKeys: keys.length > 0,
			keyCount: keys.length,
			activeKeyId: activeEntry ? activeEntry.id : '',
			keys,
			model: s.model || Constants.DEFAULT_SETTINGS.model,
			lang: s.lang || Constants.DEFAULT_SETTINGS.lang,
			uiLang: s.uiLang === 'en' ? 'en' : 'id',
			reportMode: s.reportMode === '90' ? '90' : 'standard',
			autoJoinEditor: s.autoJoinEditor !== false,
			autoApplyOnGenerate: s.autoApplyOnGenerate !== false,
			streamEditToMdt: s.streamEditToMdt !== false,
			autoFillProcessedSuspects: s.autoFillProcessedSuspects !== false,
			strictMinWords: Boolean(s.strictMinWords),
			autoLeaveAfterApply: Boolean(s.autoLeaveAfterApply),
			drawerDocked: s.drawerDocked !== false,
			drawerWidth: Math.min(780, Math.max(420, parseInt(s.drawerWidth, 10) || Constants.DEFAULT_SETTINGS.drawerWidth)),
			officerProfile: normalizeOfficerProfile(s.officerProfile)
		};
	}

	return {
		CONTENT_SAFE_SETTING_KEYS,
		keyFingerprint,
		isPrivilegedSender,
		normalizeOfficerProfile,
		filterSettingsPatchForSender,
		resolveActiveKeyIndex,
		resolveActiveKeyId,
		buildSanitizedKeySummaries,
		sanitizeSettingsForContent
	};
});
