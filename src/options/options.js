(function () {
	'use strict';

	const Client = globalThis.TKClient;
	const $ = id => document.getElementById(id);

	let draftKeys = [];
	let keyIndex = 0;
	let uiLang = 'id';
	let revealKeys = false;
	const keyHealth = new Map();

	function setStatus(text, kind = '') {
		const pill = $('statusPill');
		pill.textContent = text;
		pill.className = `pill ${kind}`.trim();
	}

	function syncProxyVisibility() {
		$('proxyWrap').hidden = $('execMode').value !== 'php-proxy';
	}

	function updateActiveBadge() {
		const count = draftKeys.length;
		if (!count) {
			$('activeKeyBadge').textContent = 'no keys';
			return;
		}
		const idx = ((keyIndex % count) + count) % count;
		const masked = Client.maskApiKey(draftKeys[idx]);
		$('activeKeyBadge').textContent = `#${idx + 1}/${count} (${masked})`;
	}

	function renderKeyList() {
		const list = $('keyList');
		list.innerHTML = '';
		updateActiveBadge();

		if (!draftKeys.length) {
			list.innerHTML = '<div class="hint">No API keys configured yet. Paste an OpenRouter (<code>sk-or-...</code>) or Groq (<code>gsk_...</code>) key above.</div>';
			return;
		}

		const activeIdx = ((keyIndex % draftKeys.length) + draftKeys.length) % draftKeys.length;
		draftKeys.forEach((key, idx) => {
			const prov = Client.detectKeyProvider(key);
			const isActive = idx === activeIdx;
			const health = keyHealth.get(idx);

			const row = document.createElement('div');
			row.className = `key-row ${isActive ? 'active' : ''}`.trim();

			const left = document.createElement('div');
			left.className = 'row';
			left.style.minWidth = '0';

			const provTag = document.createElement('span');
			provTag.className = `tag ${prov === 'groq' ? 'groq' : 'or'}`;
			provTag.textContent = prov === 'groq' ? 'Groq' : (prov === 'openrouter' ? 'OpenRouter' : 'Key');

			const code = document.createElement('span');
			code.className = 'key-code';
			code.textContent = revealKeys ? key : Client.maskApiKey(key);

			left.appendChild(provTag);
			left.appendChild(code);

			if (isActive) {
				const actTag = document.createElement('span');
				actTag.className = 'tag ok';
				actTag.textContent = 'Active';
				left.appendChild(actTag);
			}

			if (health) {
				const hTag = document.createElement('span');
				hTag.className = `tag ${health.ok ? 'ok' : 'err'}`;
				hTag.textContent = `${health.ok ? '✓' : '✗'} ${health.message}`;
				left.appendChild(hTag);
			}

			const right = document.createElement('div');
			right.className = 'row';
			if (!isActive) {
				const setBtn = document.createElement('button');
				setBtn.type = 'button';
				setBtn.className = 'btn btn-sm';
				setBtn.textContent = 'Set Active';
				setBtn.addEventListener('click', async () => {
					keyIndex = idx;
					renderKeyList();
					await Client.sendBg({ type: 'SET_KEY_INDEX', keyIndex: idx });
				});
				right.appendChild(setBtn);
			}

			const rmBtn = document.createElement('button');
			rmBtn.type = 'button';
			rmBtn.className = 'btn btn-sm btn-danger';
			rmBtn.textContent = '×';
			rmBtn.title = 'Remove key';
			rmBtn.addEventListener('click', () => {
				draftKeys.splice(idx, 1);
				keyHealth.clear();
				if (keyIndex >= draftKeys.length) keyIndex = 0;
				renderKeyList();
			});
			right.appendChild(rmBtn);

			row.appendChild(left);
			row.appendChild(right);
			list.appendChild(row);
		});
	}

	function gatherSettings() {
		const pending = Client.normalizeKeyList($('addKeyInput').value);
		if (pending.length) {
			draftKeys = Client.normalizeKeyList([...draftKeys, ...pending]);
			$('addKeyInput').value = '';
		}
		return {
			executionMode: $('execMode').value,
			model: $('modelSelect').value,
			lang: $('langSelect').value,
			uiLang,
			phpProxyUrl: $('phpProxyUrl').value.trim(),
			apiKeys: draftKeys,
			keyIndex,
			autoJoinEditor: $('autoJoinChk').checked,
			autoApplyOnGenerate: $('autoApplyChk').checked,
			streamEditToMdt: $('streamEditChk').checked,
			drawerDocked: $('drawerDockedChk').checked,
			autoLeaveAfterApply: $('autoLeaveChk').checked,
			strictMinWords: $('strictMinChk').checked
		};
	}

	function applyToForm(s) {
		$('execMode').value = s.executionMode || 'direct';
		$('modelSelect').value = s.model || 'auto';
		$('langSelect').value = s.lang || 'auto';
		$('phpProxyUrl').value = s.phpProxyUrl || '';
		draftKeys = [...(s.apiKeys || [])];
		keyIndex = s.keyIndex || 0;
		uiLang = s.uiLang === 'en' ? 'en' : 'id';
		$('uiLangSeg').querySelectorAll('button').forEach(b => {
			b.classList.toggle('on', b.dataset.uilang === uiLang);
		});
		$('autoJoinChk').checked = s.autoJoinEditor !== false;
		$('autoApplyChk').checked = s.autoApplyOnGenerate !== false;
		$('streamEditChk').checked = s.streamEditToMdt !== false;
		$('drawerDockedChk').checked = s.drawerDocked !== false;
		$('autoLeaveChk').checked = Boolean(s.autoLeaveAfterApply);
		$('strictMinChk').checked = Boolean(s.strictMinWords);
		syncProxyVisibility();
		renderKeyList();
	}

	async function load() {
		const res = await Client.sendBg({ type: 'GET_SETTINGS' });
		if (res?.ok && res.settings) {
			applyToForm(res.settings);
			setStatus('ready', 'ok');
		}
	}

	$('execMode').addEventListener('change', syncProxyVisibility);

	$('uiLangSeg').addEventListener('click', (e) => {
		const btn = e.target.closest('[data-uilang]');
		if (!btn) return;
		uiLang = btn.dataset.uilang === 'en' ? 'en' : 'id';
		$('uiLangSeg').querySelectorAll('button').forEach(b => {
			b.classList.toggle('on', b.dataset.uilang === uiLang);
		});
	});

	const addKeyFromInput = () => {
		const incoming = Client.normalizeKeyList($('addKeyInput').value);
		if (!incoming.length) return;
		draftKeys = Client.normalizeKeyList([...draftKeys, ...incoming]);
		$('addKeyInput').value = '';
		keyHealth.clear();
		renderKeyList();
	};
	$('addKeyBtn').addEventListener('click', addKeyFromInput);
	$('addKeyInput').addEventListener('keydown', (e) => {
		if (e.key === 'Enter') {
			e.preventDefault();
			addKeyFromInput();
		}
	});
	$('addKeyInput').addEventListener('paste', (e) => {
		const pasted = e.clipboardData?.getData('text') || '';
		if (/[\r\n,]/.test(pasted)) {
			const incoming = Client.normalizeKeyList(pasted);
			if (incoming.length) {
				e.preventDefault();
				draftKeys = Client.normalizeKeyList([...draftKeys, ...incoming]);
				keyHealth.clear();
				renderKeyList();
				$('saveMsg').textContent = `+${incoming.length} key added (click Save Settings).`;
			}
		}
	});

	$('toggleRevealBtn').addEventListener('click', () => {
		revealKeys = !revealKeys;
		$('toggleRevealBtn').textContent = revealKeys ? 'Mask' : 'Reveal';
		$('addKeyInput').type = revealKeys ? 'text' : 'password';
		renderKeyList();
	});

	$('rollKeyBtn').addEventListener('click', async () => {
		if (!draftKeys.length) return;
		const res = await Client.sendBg({ type: 'ROLL_KEY' });
		if (res?.ok && res.settings) {
			applyToForm(res.settings);
			$('saveMsg').textContent = 'Rotated active key.';
		}
	});

	$('saveBtn').addEventListener('click', async () => {
		const candidate = gatherSettings();
		if (candidate.executionMode === 'php-proxy') {
			const granted = await Client.ensureHostPermissionIfProxy(candidate.executionMode, candidate.phpProxyUrl);
			if (!granted) {
				$('saveMsg').textContent = 'Host permission denied or invalid URL.';
				setStatus('error', 'err');
				return;
			}
		}
		const res = await Client.sendBg({ type: 'SAVE_SETTINGS', settings: candidate });
		if (res?.ok && res.settings) {
			applyToForm(res.settings);
			$('saveMsg').textContent = 'Settings saved.';
			setStatus('saved', 'ok');
		} else {
			$('saveMsg').textContent = res?.message || 'Save failed.';
			setStatus('error', 'err');
		}
	});

	$('testAllBtn').addEventListener('click', async () => {
		const candidate = gatherSettings();
		renderKeyList();
		$('saveMsg').textContent = 'Testing all API keys...';
		const res = await Client.sendBg({
			type: 'TEST_CONNECTION',
			settings: { ...candidate, executionMode: 'direct' },
			testAll: true
		});
		keyHealth.clear();
		if (Array.isArray(res?.keyResults)) {
			for (const kr of res.keyResults) {
				keyHealth.set(kr.index, kr);
			}
		}
		renderKeyList();
		$('saveMsg').textContent = res?.message || (res?.ok ? 'Connected.' : 'Failed.');
		setStatus(res?.ok ? 'connected' : 'error', res?.ok ? 'ok' : 'err');
	});

	$('testProxyBtn').addEventListener('click', async () => {
		const candidate = gatherSettings();
		$('saveMsg').textContent = 'Testing PHP endpoint...';
		const granted = await Client.ensureHostPermissionIfProxy('php-proxy', candidate.phpProxyUrl);
		if (!granted) {
			$('saveMsg').textContent = 'Host permission denied or invalid URL.';
			setStatus('error', 'err');
			return;
		}
		const res = await Client.sendBg({
			type: 'TEST_CONNECTION',
			settings: { ...candidate, executionMode: 'php-proxy' },
			testAll: false
		});
		$('saveMsg').textContent = res?.message || (res?.ok ? 'Connected.' : 'Failed.');
		setStatus(res?.ok ? 'connected' : 'error', res?.ok ? 'ok' : 'err');
	});

	document.addEventListener('DOMContentLoaded', load);
})();
