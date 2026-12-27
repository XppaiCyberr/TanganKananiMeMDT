(function () {
	'use strict';

	const Client = globalThis.TKClient;
	const Policy = globalThis.TKSettingsPolicy;
	const $ = id => document.getElementById(id);

	const ICONS = {
		check: '<svg class="tk-ico tk-ico-xs" viewBox="0 0 24 24" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>',
		x: '<svg class="tk-ico tk-ico-xs" viewBox="0 0 24 24" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>'
	};

	let draftKeys = [];
	let activeKeyId = '';
	let storedSummariesById = new Map();
	let uiLang = 'id';
	let revealKeys = false;
	let isDirty = false;
	const keyHealth = new Map(); // fingerprint id -> test result

	const tr = (key) => Client.t(uiLang, key);

	function setDirty(flag) {
		isDirty = Boolean(flag);
		$('unsavedPill').hidden = !isDirty;
		$('unsavedPill').textContent = tr('unsaved');
	}

	function applyTranslations() {
		$('keySectionTitle').textContent = tr('keyManagerTitle');
		$('toggleRevealBtn').textContent = revealKeys ? tr('hideKeys') : tr('revealKeys');
		$('rollKeyBtn').textContent = tr('rotateKey');
		$('testAllBtn').textContent = tr('testAllKeys');
		$('addKeyInput').placeholder = tr('addKeyPlaceholder');
		$('addKeyBtn').textContent = tr('addKeyBtn');
		$('profileSectionTitle').textContent = tr('officerProfileTitle');
		$('profileSectionHint').textContent = tr('officerProfileHint');
		$('behaviorSectionTitle').textContent = tr('behaviorTitle');
		$('lblAutoJoin').textContent = tr('optAutoJoin');
		$('lblAutoApply').textContent = tr('autoFillChk');
		$('lblStreamEdit').textContent = tr('optStreamEdit');
		$('lblAutoFillSuspects').textContent = tr('optAutoFillSuspects');
		$('lblCompactPrompt').textContent = tr('optCompactPrompt');
		$('lblAutoLeave').textContent = tr('optAutoLeave');
		$('lblStrictMin').textContent = tr('optStrictMin');
		$('saveBtn').textContent = tr('saveSettings');
		$('unsavedPill').textContent = tr('unsaved');
	}

	function setStatus(text, kind = '') {
		const pill = $('statusPill');
		pill.textContent = text;
		pill.className = `pill ${kind}`.trim();
	}

	function resolveEffectiveActiveId() {
		if (!draftKeys.length) return '';
		if (activeKeyId && draftKeys.some(k => Policy.keyFingerprint(k) === activeKeyId)) {
			return activeKeyId;
		}
		return Policy.keyFingerprint(draftKeys[0]);
	}

	function updateActiveBadge() {
		const count = draftKeys.length;
		if (!count) {
			$('activeKeyBadge').textContent = 'no keys';
			return;
		}
		const effId = resolveEffectiveActiveId();
		const idx = Math.max(0, draftKeys.findIndex(k => Policy.keyFingerprint(k) === effId));
		const masked = Client.maskApiKey(draftKeys[idx]);
		$('activeKeyBadge').textContent = `#${idx + 1}/${count} (${masked})`;
	}

	function renderKeyList() {
		const list = $('keyList');
		list.innerHTML = '';
		activeKeyId = resolveEffectiveActiveId();
		updateActiveBadge();

		if (!draftKeys.length) {
			list.innerHTML = `<div class="empty-box">${tr('noKeysYet')}</div>`;
			return;
		}

		draftKeys.forEach((key, idx) => {
			const id = Policy.keyFingerprint(key);
			const prov = Client.detectKeyProvider(key);
			const isActive = id === activeKeyId;
			const health = keyHealth.get(id);
			const summary = storedSummariesById.get(id);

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
				actTag.textContent = tr('keyActiveBadge');
				left.appendChild(actTag);
			}

			if (summary && summary.cooldownMs > 0) {
				const cdTag = document.createElement('span');
				cdTag.className = `tag ${summary.cooldownReason === 'invalid' ? 'err' : 'groq'}`;
				cdTag.textContent = `${summary.cooldownReason || 'cooldown'} ${Math.ceil(summary.cooldownMs / 1000)}s`;
				left.appendChild(cdTag);
			}

			if (health) {
				const hTag = document.createElement('span');
				hTag.className = `tag ${health.ok ? 'ok' : 'err'}`;
				hTag.innerHTML = health.ok ? ICONS.check : ICONS.x;
				const txt = document.createElement('span');
				txt.textContent = health.message;
				hTag.appendChild(txt);
				left.appendChild(hTag);
			}

			const right = document.createElement('div');
			right.className = 'row nowrap';
			if (!isActive) {
				const setBtn = document.createElement('button');
				setBtn.type = 'button';
				setBtn.className = 'btn btn-sm';
				setBtn.textContent = tr('setActive');
				// B4: Update draft activeKeyId safely by fingerprint; persists on Save (or immediate if clean)
				setBtn.addEventListener('click', async () => {
					activeKeyId = id;
					renderKeyList();
					if (!isDirty) {
						const res = await Client.sendBg({ type: 'SET_ACTIVE_KEY', id });
						if (res?.ok && res.settings) applyToForm(res.settings);
					} else {
						setDirty(true);
					}
				});
				right.appendChild(setBtn);
			}

			const rmBtn = document.createElement('button');
			rmBtn.type = 'button';
			rmBtn.className = 'btn btn-sm btn-icon btn-danger';
			rmBtn.setAttribute('aria-label', `Remove API key ${idx + 1}`);
			rmBtn.title = tr('remove');
			rmBtn.innerHTML = ICONS.x;
			rmBtn.addEventListener('click', () => {
				draftKeys.splice(idx, 1);
				keyHealth.delete(id);
				// B4: activeKeyId stays locked to the exact same key when removing another key
				activeKeyId = resolveEffectiveActiveId();
				setDirty(true);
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
		activeKeyId = resolveEffectiveActiveId();
		return {
			model: $('modelSelect').value,
			lang: $('langSelect').value,
			uiLang,
			apiKeys: draftKeys,
			activeKeyId,
			autoJoinEditor: $('autoJoinChk').checked,
			autoApplyOnGenerate: $('autoApplyChk').checked,
			streamEditToMdt: $('streamEditChk').checked,
			autoFillProcessedSuspects: $('autoFillSuspectsChk').checked,
			compactPrompt: $('compactPromptChk').checked,
			autoLeaveAfterApply: $('autoLeaveChk').checked,
			strictMinWords: $('strictMinChk').checked,
			officerProfile: {
				rank: $('profRank').value.trim(),
				name: $('profName').value.trim(),
				badge: $('profBadge').value.trim(),
				callsign: $('profCallsign').value.trim(),
				department: $('profDept').value.trim()
			}
		};
	}

	function applyToForm(s) {
		$('modelSelect').value = s.model || 'auto';
		$('langSelect').value = s.lang || 'auto';
		draftKeys = [...(s.apiKeys || [])];
		activeKeyId = s.activeKeyId || (draftKeys.length ? Policy.keyFingerprint(draftKeys[(s.keyIndex || 0) % draftKeys.length]) : '');
		storedSummariesById = new Map((s.keys || []).map(k => [k.id, k]));
		uiLang = s.uiLang === 'en' ? 'en' : 'id';
		$('uiLangSeg').querySelectorAll('button').forEach(b => {
			const isOn = b.dataset.uilang === uiLang;
			b.classList.toggle('on', isOn);
			b.setAttribute('aria-pressed', isOn ? 'true' : 'false');
		});
		const op = s.officerProfile || {};
		$('profRank').value = op.rank || '';
		$('profName').value = op.name || '';
		$('profBadge').value = op.badge || '';
		$('profCallsign').value = op.callsign || '';
		$('profDept').value = op.department || '';
		$('autoJoinChk').checked = s.autoJoinEditor !== false;
		$('autoApplyChk').checked = s.autoApplyOnGenerate !== false;
		$('streamEditChk').checked = s.streamEditToMdt !== false;
		$('autoFillSuspectsChk').checked = s.autoFillProcessedSuspects !== false;
		$('compactPromptChk').checked = s.compactPrompt !== false;
		$('autoLeaveChk').checked = Boolean(s.autoLeaveAfterApply);
		$('strictMinChk').checked = Boolean(s.strictMinWords);
		setDirty(false);
		applyTranslations();
		renderKeyList();
	}

	async function load() {
		const res = await Client.sendBg({ type: 'GET_SETTINGS' });
		if (res?.ok && res.settings) {
			applyToForm(res.settings);
			setStatus(tr('ready'), 'ok');
		}
	}

	for (const id of [
		'modelSelect', 'langSelect',
		'profRank', 'profName', 'profBadge', 'profCallsign', 'profDept',
		'autoJoinChk', 'autoApplyChk', 'streamEditChk', 'autoFillSuspectsChk', 'compactPromptChk', 'autoLeaveChk', 'strictMinChk'
	]) {
		$(id).addEventListener('change', () => setDirty(true));
		$(id).addEventListener('input', () => setDirty(true));
	}

	$('uiLangSeg').addEventListener('click', (e) => {
		const btn = e.target.closest('[data-uilang]');
		if (!btn) return;
		uiLang = btn.dataset.uilang === 'en' ? 'en' : 'id';
		$('uiLangSeg').querySelectorAll('button').forEach(b => {
			const isOn = b.dataset.uilang === uiLang;
			b.classList.toggle('on', isOn);
			b.setAttribute('aria-pressed', isOn ? 'true' : 'false');
		});
		setDirty(true);
		applyTranslations();
		renderKeyList();
	});

	const addKeyFromInput = () => {
		const incoming = Client.normalizeKeyList($('addKeyInput').value);
		if (!incoming.length) return;
		draftKeys = Client.normalizeKeyList([...draftKeys, ...incoming]);
		$('addKeyInput').value = '';
		setDirty(true);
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
				setDirty(true);
				renderKeyList();
				$('saveMsg').textContent = `+${incoming.length} key added (click Save Settings).`;
			}
		}
	});

	$('toggleRevealBtn').addEventListener('click', () => {
		revealKeys = !revealKeys;
		$('toggleRevealBtn').textContent = revealKeys ? tr('hideKeys') : tr('revealKeys');
		$('toggleRevealBtn').setAttribute('aria-pressed', revealKeys ? 'true' : 'false');
		$('addKeyInput').type = revealKeys ? 'text' : 'password';
		renderKeyList();
	});

	$('rollKeyBtn').addEventListener('click', async () => {
		if (!draftKeys.length) return;
		const curIdx = Math.max(0, draftKeys.findIndex(k => Policy.keyFingerprint(k) === activeKeyId));
		const nextIdx = (curIdx + 1) % draftKeys.length;
		activeKeyId = Policy.keyFingerprint(draftKeys[nextIdx]);
		renderKeyList();
		if (!isDirty) {
			const res = await Client.sendBg({ type: 'SET_ACTIVE_KEY', id: activeKeyId });
			if (res?.ok && res.settings) applyToForm(res.settings);
			$('saveMsg').textContent = 'Rotated active key.';
		} else {
			setDirty(true);
		}
	});

	$('saveBtn').addEventListener('click', async () => {
		const candidate = gatherSettings();
		const res = await Client.sendBg({ type: 'SAVE_SETTINGS', settings: candidate });
		if (res?.ok && res.settings) {
			applyToForm(res.settings);
			$('saveMsg').textContent = tr('settingsSaved');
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
			settings: candidate,
			testAll: true
		});
		keyHealth.clear();
		if (Array.isArray(res?.keyResults)) {
			for (const kr of res.keyResults) {
				if (kr.id) keyHealth.set(kr.id, kr);
			}
		}
		renderKeyList();
		$('saveMsg').textContent = res?.message || (res?.ok ? 'Connected.' : 'Failed.');
		setStatus(res?.ok ? 'connected' : 'error', res?.ok ? 'ok' : 'err');
	});

	document.addEventListener('DOMContentLoaded', load);
})();
