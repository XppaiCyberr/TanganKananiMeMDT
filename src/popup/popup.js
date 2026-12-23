(function () {
	'use strict';

	const Client = globalThis.TKClient;
	const $ = id => document.getElementById(id);
	let activeTabId = null;
	let currentSettings = null;
	let uiLang = 'id';

	const tr = (key) => Client.t(uiLang, key);

	function applyPopupTranslations() {
		const activeTitle = document.querySelector('#activeTabTitle');
		const quickTitle = document.querySelector('#quickControlsTitle');
		if (activeTitle) activeTitle.textContent = tr('popupActiveTab');
		if (quickTitle) quickTitle.textContent = tr('popupQuickControls');
		$('openOptionsBtn').textContent = tr('popupFullOptions');
		$('openDrawerSettingsBtn').textContent = tr('popupKeyManager');
		$('quickAddKeyBtn').textContent = tr('popupSaveKey');
		$('quickTestBtn').textContent = tr('popupTest');
	}

	function setStatus(text, kind = '') {
		const pill = $('statusPill');
		pill.textContent = text;
		pill.className = `pill ${kind}`.trim();
		const dot = $('headDot');
		if (dot) dot.className = `dot ${kind === 'err' ? 'warn' : ''}`.trim();
	}

	function sendTab(tabId, msg) {
		return new Promise(resolve => {
			chrome.tabs.sendMessage(tabId, msg, res => {
				if (chrome.runtime.lastError) {
					resolve(null);
				} else {
					resolve(res || null);
				}
			});
		});
	}

	function renderProviderBox(s) {
		currentSettings = s;
		uiLang = s.uiLang === 'en' ? 'en' : 'id';
		applyPopupTranslations();

		$('modelSelect').value = s.model || 'auto';
		$('langSelect').value = s.lang || 'auto';

		if (s.executionMode === 'php-proxy') {
			$('quickOnboard').hidden = true;
			$('providerSummary').hidden = false;
			$('provBadge').textContent = 'PHP Proxy';
			$('provBadge').className = 'tag groq';
			$('maskedKeyText').textContent = s.phpProxyUrl || '(URL not set)';
			$('keyCountText').textContent = '';
			setStatus(s.phpProxyUrl ? 'proxy' : 'set URL', s.phpProxyUrl ? 'ok' : 'err');
			return;
		}

		const keys = Array.isArray(s.apiKeys) ? s.apiKeys : [];
		if (!keys.length) {
			$('providerSummary').hidden = true;
			$('quickOnboard').hidden = false;
			setStatus('add key', 'err');
			return;
		}

		$('quickOnboard').hidden = true;
		$('providerSummary').hidden = false;
		const idx = (s.keyIndex || 0) % keys.length;
		const activeKey = keys[idx];
		const prov = Client.detectKeyProvider(activeKey);
		$('provBadge').textContent = prov === 'groq' ? 'Groq' : (prov === 'openrouter' ? 'OpenRouter' : 'Key');
		$('provBadge').className = `tag ${prov === 'groq' ? 'groq' : 'or'}`;
		$('maskedKeyText').textContent = Client.maskApiKey(activeKey);
		$('keyCountText').textContent = keys.length > 1 ? `(${idx + 1}/${keys.length})` : '';
		setStatus(tr('ready'), 'ok');
	}

	async function loadActiveTab() {
		const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
		if (!tab || !tab.id || !tab.url || !tab.url.startsWith('https://mdt.imeroleplay.com/')) {
			$('tabMeta').textContent = tr('popupNotOnMdt');
			$('tabHint').textContent = tr('popupOpenMdtHint');
			$('autoCompleteBtn').disabled = true;
			$('toggleDrawerBtn').disabled = true;
			return;
		}

		activeTabId = tab.id;
		const status = await sendTab(tab.id, { type: 'POPUP_GET_STATUS' });
		if (!status) {
			$('tabMeta').textContent = tr('popupReloadTab');
			$('tabHint').textContent = tr('popupReloadHint');
			return;
		}

		$('toggleDrawerBtn').disabled = false;
		if (status.hasEditor) {
			const label = [status.incidentId ? `#${status.incidentId}` : '', status.incidentTitle].filter(Boolean).join(' · ') || 'MDT Editor ready';
			$('tabMeta').textContent = label;
			$('autoCompleteBtn').disabled = false;
			$('autoCompleteBtn').textContent = status.isBusy ? tr('stop') : `${tr('inlineAutoComplete')} MDT`;
			$('tabHint').textContent = status.isReadOnly ? tr('popupReadOnlyHint') : tr('popupLiveHint');
		} else {
			$('tabMeta').textContent = tr('popupNoEditor');
			$('autoCompleteBtn').disabled = true;
			$('tabHint').textContent = tr('popupOpenIncidentHint');
		}
	}

	async function loadSettings() {
		const res = await Client.sendBg({ type: 'GET_SETTINGS' });
		if (res?.ok && res.settings) {
			renderProviderBox(res.settings);
		}
	}

	$('modelSelect').addEventListener('change', async () => {
		const res = await Client.sendBg({ type: 'SAVE_SETTINGS', settings: { model: $('modelSelect').value } });
		if (res?.ok && res.settings) {
			renderProviderBox(res.settings);
			$('feedbackMsg').textContent = 'Model updated.';
		}
	});

	$('langSelect').addEventListener('change', async () => {
		const res = await Client.sendBg({ type: 'SAVE_SETTINGS', settings: { lang: $('langSelect').value } });
		if (res?.ok && res.settings) {
			renderProviderBox(res.settings);
			$('feedbackMsg').textContent = 'Language updated.';
		}
	});

	$('quickAddKeyBtn').addEventListener('click', async () => {
		const incoming = Client.normalizeKeyList($('quickKeyInput').value);
		if (!incoming.length) return;
		const res = await Client.sendBg({ type: 'ADD_KEYS', keys: incoming });
		if (res?.ok && res.settings) {
			$('quickKeyInput').value = '';
			renderProviderBox(res.settings);
			$('feedbackMsg').textContent = 'API key saved (masked). Testing...';
			const testRes = await Client.sendBg({ type: 'TEST_CONNECTION', testAll: true });
			$('feedbackMsg').textContent = testRes?.message || (testRes?.ok ? 'Connected' : 'Invalid key');
			setStatus(testRes?.ok ? 'connected' : 'error', testRes?.ok ? 'ok' : 'err');
		}
	});

	$('quickKeyInput').addEventListener('keydown', (e) => {
		if (e.key === 'Enter') {
			e.preventDefault();
			$('quickAddKeyBtn').click();
		}
	});
	$('quickKeyInput').addEventListener('paste', (e) => {
		const pasted = e.clipboardData?.getData('text') || '';
		if (/[\r\n,]/.test(pasted)) {
			const incoming = Client.normalizeKeyList(pasted);
			if (incoming.length) {
				e.preventDefault();
				$('quickKeyInput').value = incoming.join(',');
			}
		}
	});

	$('quickTestBtn').addEventListener('click', async () => {
		$('feedbackMsg').textContent = 'Testing...';
		const isProxy = currentSettings?.executionMode === 'php-proxy';
		if (isProxy) {
			const granted = await Client.ensureHostPermissionIfProxy('php-proxy', currentSettings.phpProxyUrl);
			if (!granted) {
				$('feedbackMsg').textContent = 'Host permission denied or invalid URL.';
				setStatus('error', 'err');
				return;
			}
		}
		const res = await Client.sendBg({ type: 'TEST_CONNECTION', testAll: !isProxy });
		$('feedbackMsg').textContent = res?.message || (res?.ok ? 'OK' : 'Failed');
		setStatus(res?.ok ? 'connected' : 'error', res?.ok ? 'ok' : 'err');
	});

	$('autoCompleteBtn').addEventListener('click', async () => {
		if (!activeTabId) return;
		await sendTab(activeTabId, { type: 'POPUP_AUTO_COMPLETE' });
		window.close();
	});

	$('toggleDrawerBtn').addEventListener('click', async () => {
		if (!activeTabId) return;
		await sendTab(activeTabId, { type: 'POPUP_TOGGLE_DRAWER' });
		window.close();
	});

	$('openOptionsBtn').addEventListener('click', () => {
		chrome.runtime.openOptionsPage();
	});

	$('openDrawerSettingsBtn').addEventListener('click', async () => {
		if (activeTabId) {
			await sendTab(activeTabId, { type: 'POPUP_TOGGLE_DRAWER', tab: 'settings' });
			window.close();
		} else {
			chrome.runtime.openOptionsPage();
		}
	});

	document.addEventListener('DOMContentLoaded', async () => {
		await loadSettings();
		await loadActiveTab();
	});
})();
