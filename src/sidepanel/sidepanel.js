(function () {
	'use strict';

	const Constants = globalThis.TKConstants;
	const Policy = globalThis.TKSettingsPolicy;
	const Client = globalThis.TKClient;
	const Parser = globalThis.TKReportParser;
	const FactGuard = globalThis.TKFactGuard;

	const $ = (id) => document.getElementById(id);

	const ICONS = {
		check: '<svg class="tk-ico tk-ico-xs" viewBox="0 0 24 24" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>',
		x: '<svg class="tk-ico tk-ico-xs" viewBox="0 0 24 24" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
		alert: '<svg class="tk-ico tk-ico-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
		sparkle: '<svg class="tk-ico tk-ico-xs" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2Z"/></svg>',
		starOutline: '<svg class="tk-ico tk-ico-xs" viewBox="0 0 24 24" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
		starFilled: '<svg class="tk-ico tk-ico-xs tk-ico-fill" viewBox="0 0 24 24" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>'
	};

	const REFINE_PRESETS = [
		{ id: 'concise', labelKey: 'refineConcise', instruction: 'Make this section tighter and more concise while keeping all 5W+1H facts.' },
		{ id: 'formal', labelKey: 'refineFormal', instruction: 'Elevate to formal police MDT legal phrasing while keeping every fact accurate.' },
		{ id: 'detail', labelKey: 'refineDetail', instruction: 'Include all relevant chronological details from the original notes without inventing any facts.' },
		{ id: 'fix', labelKey: 'refineFix', instruction: 'Fix grammar, spelling, and 5W+1H bold formatting cleanly.' }
	];

	const el = {
		statusPill: $('spStatusPill'),
		supportLink: $('spSupportLink'),
		supportLbl: $('spSupportLbl'),
		openOptionsBtn: $('spOpenOptionsBtn'),
		mdtText: $('spMdtText'),
		quickAutoBtn: $('spQuickAutoBtn'),
		refreshTabBtn: $('spRefreshTabBtn'),
		tabEditor: $('spTabEditor'),
		tabEditorLbl: $('spTabEditorLbl'),
		tabHistoryLbl: $('spTabHistoryLbl'),
		tabSettingsLbl: $('spTabSettingsLbl'),
		histBadge: $('spHistBadge'),
		unsavedPill: $('spUnsavedPill'),
		banner: $('spBanner'),
		bannerMsg: $('spBannerMsg'),
		bannerActions: $('spBannerActions'),
		onboardBanner: $('spOnboardBanner'),
		onboardTitle: $('spOnboardTitle'),
		onboardDesc: $('spOnboardDesc'),
		onboardCta: $('spOnboardCta'),
		modelSelect: $('spModelSelect'),
		langSelect: $('spLangSelect'),
		notesTitle: $('spNotesTitle'),
		wordStats: $('spWordStats'),
		draftBadge: $('spDraftBadge'),
		pullMdtBtn: $('spPullMdtBtn'),
		presetIdBtn: $('spPresetIdBtn'),
		presetEnBtn: $('spPresetEnBtn'),
		clearInBtn: $('spClearInBtn'),
		collapseInBtn: $('spCollapseInBtn'),
		inputBody: $('spInputBody'),
		stdInput: $('spStandardInput'),
		fiveWBar: $('sp5wBar'),
		fiveWScore: $('sp5wScore'),
		autoApplyChk: $('spAutoApplyChk'),
		autoFillLbl: $('spAutoFillLbl'),
		costEst: $('spCostEst'),
		generateBtn: $('spGenerateBtn'),
		outputCard: $('spOutputCard'),
		outputTitle: $('spOutputTitle'),
		actualCost: $('spActualCost'),
		applyMdtBtn: $('spApplyMdtBtn'),
		undoMdtBtn: $('spUndoMdtBtn'),
		diffToggleBtn: $('spDiffToggleBtn'),
		copyAllBtn: $('spCopyAllBtn'),
		copyDiscordBtn: $('spCopyDiscordBtn'),
		stepper: $('spStepper'),
		truncatedBanner: $('spTruncatedBanner'),
		factGuardBanner: $('spFactGuardBanner'),
		rawFallbackWrap: $('spRawFallbackWrap'),
		rawFallbackTitle: $('spRawFallbackTitle'),
		rawFallbackPre: $('spRawFallbackPre'),
		copyRawBtn: $('spCopyRawBtn'),
		previewPane: $('spPreviewPane'),
		editableHint: $('spEditableHint'),
		diffPane: $('spDiffPane'),
		outRs: $('spOutRs'),
		outPc: $('spOutPc'),
		outNar: $('spOutNar'),
		suspectsCard: $('spSuspectsCard'),
		suspectsTitle: $('spSuspectsTitle'),
		suspectsCount: $('spSuspectsCount'),
		refreshSuspectsBtn: $('spRefreshSuspectsBtn'),
		fillSuspectsBtn: $('spFillSuspectsBtn'),
		processedByLbl: $('spProcessedByLbl'),
		processedByInput: $('spProcessedByInput'),
		onlyProcessedChk: $('spOnlyProcessedChk'),
		onlyProcessedLbl: $('spOnlyProcessedLbl'),
		suspectList: $('spSuspectList'),
		histSearch: $('spHistSearch'),
		clearHistBtn: $('spClearHistBtn'),
		histFilters: $('spHistFilters'),
		histList: $('spHistList'),
		uiLangLabel: $('spUiLangLabel'),
		uiLangSeg: $('spUiLangSeg'),
		keyManagerTitle: $('spKeyManagerTitle'),
		toggleRevealBtn: $('spToggleRevealBtn'),
		testAllKeysBtn: $('spTestAllKeysBtn'),
		addKeyInput: $('spAddKeyInput'),
		addKeyBtn: $('spAddKeyBtn'),
		keyList: $('spKeyList'),
		keyHint: $('spKeyHint'),
		officerProfileTitle: $('spOfficerProfileTitle'),
		officerProfileHint: $('spOfficerProfileHint'),
		profRank: $('spProfRank'),
		profName: $('spProfName'),
		profBadge: $('spProfBadge'),
		profCallsign: $('spProfCallsign'),
		profDept: $('spProfDept'),
		behaviorTitle: $('spBehaviorTitle'),
		optAutoJoin: $('spOptAutoJoin'),
		optStreamEdit: $('spOptStreamEdit'),
		optAutoFillSuspects: $('spOptAutoFillSuspects'),
		optCompactPrompt: $('spOptCompactPrompt'),
		optAutoLeave: $('spOptAutoLeave'),
		optStrictMin: $('spOptStrictMin'),
		setAutoJoin: $('spSetAutoJoin'),
		setStreamEdit: $('spSetStreamEdit'),
		setAutoFillSuspects: $('spSetAutoFillSuspects'),
		setCompactPrompt: $('spSetCompactPrompt'),
		setAutoLeave: $('spSetAutoLeave'),
		setStrictMin: $('spSetStrictMin'),
		saveSettingsBtn: $('spSaveSettingsBtn'),
		settingsMsg: $('spSettingsMsg')
	};

	const state = {
		activeTabId: null,
		mdtStatus: { onMdt: false, hasEditor: false, incidentId: '', incidentTitle: '', incidentUrl: '', isReadOnly: null, hasUndo: false },
		sections: { rs: '', pc: '', narrative: '', tacs: [], raw: '' },
		baselineSections: null,
		templateMeta: null,
		criminals: [],
		selectedSuspectNames: new Set(),
		processedByUserEdited: false,
		isStreaming: false,
		isGenerating: false,
		parseFailed: false,
		inputCollapsed: false,
		diffMode: false,
		settingsDirty: false,
		settings: { ...Constants.DEFAULT_SETTINGS },
		promptOverhead: null,
		draftKeys: [],
		activeKeyId: '',
		storedKeySummaries: new Map(),
		revealKeys: false,
		keyHealth: new Map(),
		history: [],
		histFilter: 'all',
		expandedHistIds: new Set()
	};

	const renderedCache = { rs: null, pc: null, narrative: null };
	let activePort = null;
	let outputRaf = null;
	let bannerTimer = null;
	let draftSaveTimer = null;
	let draftBadgeTimer = null;
	let histSearchTimer = null;
	let clearConfirmTimer = null;
	let clearConfirmArmed = false;
	let mdtStreamPushTimer = null;
	let pendingMdtStreamSections = null;

	const tr = (key) => Client.t(state.settings.uiLang, key);

	function sendTab(tabId, msg) {
		if (!tabId) return Promise.resolve(null);
		return new Promise((resolve) => {
			try {
				chrome.tabs.sendMessage(tabId, msg, (res) => {
					if (chrome.runtime.lastError) resolve(null);
					else resolve(res || null);
				});
			} catch (_) {
				resolve(null);
			}
		});
	}

	function getCurrentIncidentDraftKey() {
		if (state.mdtStatus.incidentId) return `incident_${state.mdtStatus.incidentId}`;
		if (state.mdtStatus.incidentUrl) {
			try {
				return new URL(state.mdtStatus.incidentUrl).pathname.replace(/\/+$/, '') || 'standalone';
			} catch (_) {}
		}
		return 'standalone';
	}

	function setStatus(text, kind = '') {
		el.statusPill.textContent = text;
		el.statusPill.className = `tk-pill ${kind}`.trim();
	}

	function showBanner(message, kind = '', actions = [], autoHideMs = 0) {
		if (bannerTimer) {
			clearTimeout(bannerTimer);
			bannerTimer = null;
		}
		el.banner.hidden = false;
		el.banner.className = `sp-banner ${kind}`.trim();
		el.banner.setAttribute('role', kind === 'err' ? 'alert' : 'status');
		el.bannerMsg.textContent = message;
		el.bannerActions.innerHTML = '';
		for (const act of actions) {
			const btn = document.createElement('button');
			btn.type = 'button';
			btn.className = `tk-btn tk-btn-xs ${act.primary ? 'tk-btn-primary' : ''} ${act.danger ? 'tk-btn-danger' : ''}`.trim();
			btn.textContent = act.label;
			btn.addEventListener('click', act.onClick);
			el.bannerActions.appendChild(btn);
		}
		const closeBtn = document.createElement('button');
		closeBtn.type = 'button';
		closeBtn.className = 'tk-btn tk-btn-xs tk-btn-icon tk-btn-ghost';
		closeBtn.setAttribute('aria-label', 'Dismiss notification');
		closeBtn.innerHTML = ICONS.x;
		closeBtn.addEventListener('click', hideBanner);
		el.bannerActions.appendChild(closeBtn);
		if (autoHideMs > 0) {
			bannerTimer = setTimeout(hideBanner, autoHideMs);
		}
	}

	function hideBanner() {
		if (bannerTimer) {
			clearTimeout(bannerTimer);
			bannerTimer = null;
		}
		el.banner.hidden = true;
	}

	function setSettingsDirty(flag) {
		state.settingsDirty = Boolean(flag);
		el.unsavedPill.hidden = !state.settingsDirty;
		el.unsavedPill.textContent = tr('unsaved');
	}

	function switchTab(tabName) {
		document.querySelectorAll('.tk-tab-btn').forEach(b => {
			const match = b.dataset.tab === tabName;
			b.classList.toggle('active', match);
			b.setAttribute('aria-selected', match ? 'true' : 'false');
			b.setAttribute('tabindex', match ? '0' : '-1');
		});
		document.querySelectorAll('.tk-view').forEach(v => {
			v.hidden = v.dataset.view !== tabName;
		});
		if (tabName === 'history') refreshHistory();
		if (tabName === 'settings') refreshSettings({ fromStorageEvent: false });
	}

	function setInputCollapsed(collapsed) {
		state.inputCollapsed = Boolean(collapsed);
		el.inputBody.hidden = state.inputCollapsed;
		el.collapseInBtn.textContent = state.inputCollapsed ? tr('expand') : tr('collapse');
		el.collapseInBtn.setAttribute('aria-expanded', state.inputCollapsed ? 'false' : 'true');
		el.outputCard.classList.toggle('tk-output-expanded', state.inputCollapsed);
	}

	function getRawInput() {
		return el.stdInput.value.trim();
	}

	function scheduleSaveDraft() {
		if (draftSaveTimer) clearTimeout(draftSaveTimer);
		const key = getCurrentIncidentDraftKey();
		const draft = {
			standardText: el.stdInput.value
		};
		draftSaveTimer = setTimeout(() => {
			draftSaveTimer = null;
			Client.sendBg({ type: 'SAVE_DRAFT', incidentKey: key, draft }).then((res) => {
				if (res?.ok) {
					el.draftBadge.textContent = `· ${tr('draftSaved')}`;
					el.draftBadge.hidden = false;
					if (draftBadgeTimer) clearTimeout(draftBadgeTimer);
					draftBadgeTimer = setTimeout(() => { el.draftBadge.hidden = true; }, 2200);
				}
			});
		}, 500);
	}

	async function loadDraftForActiveIncident() {
		if (getRawInput()) return;
		const key = getCurrentIncidentDraftKey();
		const res = await Client.sendBg({ type: 'GET_DRAFT', incidentKey: key });
		const draft = res?.ok ? res.draft : null;
		if (!draft) return;
		const restored = draft.standardText || draft.robberyMain || '';
		if (restored) {
			el.stdInput.value = restored;
			updateStats();
		}
	}

	function update5W1H(text) {
		if (!FactGuard) return;
		const cov = FactGuard.check5W1H(text);
		let hits = 0;
		el.fiveWBar.querySelectorAll('[data-5w]').forEach(pill => {
			const key = pill.dataset['5w'];
			const hit = Boolean(cov[key]);
			if (hit) hits++;
			pill.classList.toggle('hit', hit);
			const base = key.charAt(0).toUpperCase() + key.slice(1);
			pill.innerHTML = hit ? `${ICONS.check}<span>${base}</span>` : `<span>${base}</span>`;
		});
		if (el.fiveWScore) {
			el.fiveWScore.textContent = `${hits}/6`;
			el.fiveWScore.classList.toggle('ok', hits === 6);
		}
	}

	function updateStats() {
		const inputText = getRawInput();
		const words = Client.countWords(inputText);
		const needStrict = Boolean(state.settings.strictMinWords);
		if (words < Constants.MIN_INPUT_WORDS) {
			el.wordStats.textContent = `${words}/${Constants.MIN_INPUT_WORDS}w${needStrict ? ' min' : ''}`;
			el.wordStats.classList.toggle('warn', needStrict);
		} else {
			el.wordStats.textContent = `${words}w`;
			el.wordStats.classList.remove('warn');
		}

		update5W1H(inputText);

		const sel = el.modelSelect.value || 'auto';
		const modelId = sel === 'auto' ? Constants.OPENROUTER_MODEL : sel.split(':').slice(1).join(':') || sel;
		const pricing = Constants.MODEL_PRICING[modelId] || Constants.MODEL_PRICING[Constants.OPENROUTER_MODEL];
		if (!inputText) {
			el.costEst.textContent = `${pricing.label}`;
		} else {
			const userTok = Math.ceil(inputText.length / 4);
			const estLang = el.langSelect.value === 'auto' ? state.settings.uiLang : el.langSelect.value;
			const overhead = Client.computePromptOverhead(state.promptOverhead, estLang, state.settings.compactPrompt !== false);
			const estIn = overhead + userTok;
			const estOut = Math.max(280, Math.round(userTok * 2.5));
			const usd = (estIn / 1e6) * pricing.input + (estOut / 1e6) * pricing.output;
			el.costEst.textContent = `~$${usd.toFixed(4)}`;
		}

		const canFillMdt = state.mdtStatus.hasEditor && el.autoApplyChk.checked;
		if (state.isGenerating) {
			el.generateBtn.textContent = tr('stop');
			el.generateBtn.className = 'tk-btn tk-btn-stop';
			el.generateBtn.disabled = false;
		} else {
			el.generateBtn.textContent = canFillMdt ? tr('generateFill') : tr('generateOnly');
			el.generateBtn.className = 'tk-btn tk-btn-primary';
			const tooShort = needStrict && words < Constants.MIN_INPUT_WORDS;
			el.generateBtn.disabled = !inputText || tooShort;
		}
	}

	function getSectionTextByKey(sectionKey) {
		if (sectionKey === 'rs') return state.sections.rs || '';
		if (sectionKey === 'pc') return state.sections.pc || '';
		if (sectionKey === 'narrative') return state.sections.narrative || '';
		return '';
	}

	function populateRefineBar(barEl, sectionKey, sectionLabel) {
		barEl.innerHTML = '';
		for (const preset of REFINE_PRESETS) {
			const btn = document.createElement('button');
			btn.type = 'button';
			btn.className = 'tk-btn tk-btn-xs';
			btn.textContent = tr(preset.labelKey);
			btn.addEventListener('click', () => {
				barEl.hidden = true;
				const toggle = document.querySelector(`[data-refine-toggle="${sectionKey}"]`) || barEl.previousElementSibling?.querySelector('[aria-expanded]');
				if (toggle) toggle.setAttribute('aria-expanded', 'false');
				syncEditedOutputsToState();
				startSectionRefine({
					sectionKey,
					sectionLabel,
					currentText: getSectionTextByKey(sectionKey),
					instruction: preset.instruction,
					originalNotes: getRawInput()
				});
			});
			barEl.appendChild(btn);
		}
	}

	function applyTranslations() {
		if (el.supportLbl) el.supportLbl.textContent = tr('supportLabel');
		if (el.supportLink) {
			el.supportLink.title = tr('supportTitle');
			el.supportLink.setAttribute('aria-label', tr('supportTitle'));
		}
		if (el.tabEditorLbl) el.tabEditorLbl.textContent = tr('tabEditor');
		el.tabHistoryLbl.textContent = tr('tabHistory');
		el.tabSettingsLbl.textContent = tr('tabSettings');
		el.unsavedPill.textContent = tr('unsaved');
		el.onboardTitle.textContent = tr('onboardTitle');
		el.onboardDesc.textContent = tr('onboardDesc');
		el.onboardCta.textContent = tr('onboardCta');
		el.notesTitle.textContent = tr('notesTitle');
		el.pullMdtBtn.textContent = tr('pullMdt');
		el.pullMdtBtn.title = tr('pullMdtTitle');
		el.presetIdBtn.textContent = tr('sampleId');
		el.presetEnBtn.textContent = tr('sampleEn');
		el.clearInBtn.textContent = tr('clear');
		el.collapseInBtn.textContent = state.inputCollapsed ? tr('expand') : tr('collapse');
		el.stdInput.placeholder = tr('stdPlaceholder');
		el.autoFillLbl.textContent = tr('autoFillChk');
		el.outputTitle.textContent = tr('outputTitle');
		el.applyMdtBtn.textContent = tr('applyMdt');
		el.undoMdtBtn.textContent = tr('undoMdt');
		el.diffToggleBtn.textContent = state.diffMode ? tr('previewView') : tr('diffView');
		el.copyAllBtn.textContent = tr('copyRich');
		el.copyDiscordBtn.textContent = tr('copyDiscord');
		el.rawFallbackTitle.textContent = tr('rawFallbackTitle');
		el.editableHint.textContent = tr('editableHint');
		el.outRs.dataset.placeholder = tr('rsPlaceholder');
		el.outPc.dataset.placeholder = tr('pcPlaceholder');
		el.outNar.dataset.placeholder = tr('narPlaceholder');
		el.histSearch.placeholder = tr('searchHistory');
		el.clearHistBtn.textContent = clearConfirmArmed ? tr('confirmClearHistory') : tr('clearHistory');
		const filterMap = { all: 'filterAll', incident: 'filterIncident', pinned: 'filterPinned' };
		el.histFilters.querySelectorAll('[data-filter]').forEach(btn => {
			btn.textContent = tr(filterMap[btn.dataset.filter] || 'filterAll');
		});
		el.uiLangLabel.textContent = tr('uiLangLabel');
		el.keyManagerTitle.textContent = tr('keyManagerTitle');
		el.toggleRevealBtn.textContent = state.revealKeys ? tr('hideKeys') : tr('revealKeys');
		el.testAllKeysBtn.textContent = tr('testAllKeys');
		el.addKeyInput.placeholder = tr('addKeyPlaceholder');
		el.addKeyBtn.textContent = tr('addKeyBtn');
		el.keyHint.textContent = 'Keys are masked by default for stream safety.';
		el.officerProfileTitle.textContent = tr('officerProfileTitle');
		el.officerProfileHint.textContent = tr('officerProfileHint');
		el.behaviorTitle.textContent = tr('behaviorTitle');
		el.optAutoJoin.textContent = tr('optAutoJoin');
		el.optStreamEdit.textContent = tr('optStreamEdit');
		el.optAutoFillSuspects.textContent = tr('optAutoFillSuspects');
		el.optCompactPrompt.textContent = tr('optCompactPrompt');
		el.optAutoLeave.textContent = tr('optAutoLeave');
		el.optStrictMin.textContent = tr('optStrictMin');
		el.suspectsTitle.textContent = tr('suspectsTitle');
		el.processedByLbl.textContent = tr('suspectsProcessedBy');
		el.fillSuspectsBtn.textContent = tr('suspectsFillBtn');
		el.onlyProcessedLbl.textContent = tr('suspectsOnlyProcessed');
		el.saveSettingsBtn.textContent = tr('saveSettings');

		populateRefineBar(document.querySelector('[data-refine-bar="rs"]'), 'rs', 'Reasonable Suspicion');
		populateRefineBar(document.querySelector('[data-refine-bar="pc"]'), 'pc', 'Probable Cause');
		populateRefineBar(document.querySelector('[data-refine-bar="narrative"]'), 'narrative', 'Narrative');
		updateStats();
	}

	function updateStepper(sections, isStreaming) {
		const steps = [
			{ id: 'rs', label: 'RS', has: Boolean(sections?.rs) },
			{ id: 'pc', label: 'PC', has: Boolean(sections?.pc) },
			{ id: 'narrative', label: 'Narrative', has: Boolean(sections?.narrative) }
		];
		let activeIdx = -1;
		if (isStreaming) {
			for (let i = steps.length - 1; i >= 0; i--) {
				if (steps[i].has) { activeIdx = i; break; }
			}
			if (activeIdx === -1) activeIdx = 0;
		}
		el.stepper.innerHTML = '';
		steps.forEach((step, idx) => {
			const pill = document.createElement('span');
			const isDone = step.has && (!isStreaming || idx < activeIdx);
			const isActive = isStreaming && idx === activeIdx;
			pill.className = `tk-step-pill ${isDone ? 'done' : (isActive ? 'active' : '')}`.trim();
			const prefix = isDone ? ICONS.check : '';
			pill.innerHTML = `${prefix}<span>${Parser.escHtml(step.label)}</span>`;
			el.stepper.appendChild(pill);
		});
	}

	function renderDiffPane() {
		const base = state.baselineSections || { rs: '', pc: '', narrative: '' };
		const next = state.sections || { rs: '', pc: '', narrative: '' };
		const pairs = [
			{ label: 'Reasonable Suspicion:', oldTxt: base.rs || '', newTxt: Parser.stripMarkdownBold(next.rs || '') },
			{ label: 'Probable Cause:', oldTxt: base.pc || '', newTxt: Parser.stripMarkdownBold(next.pc || '') },
			{ label: 'Narrative:', oldTxt: base.narrative || '', newTxt: Parser.stripMarkdownBold(next.narrative || '') }
		];

		el.diffPane.innerHTML = '';
		const nonEmpty = pairs.filter(p => p.oldTxt || p.newTxt);
		if (!nonEmpty.length) {
			el.diffPane.innerHTML = `<div class="tk-hint">${Parser.escHtml(tr('diffEmpty'))}</div>`;
			return;
		}
		for (const p of nonEmpty) {
			const sec = document.createElement('div');
			sec.className = 'tk-diff-sec';
			const head = document.createElement('div');
			head.className = 'tk-diff-head';
			head.textContent = p.label;
			sec.appendChild(head);
			if (p.oldTxt) {
				const oldDiv = document.createElement('div');
				oldDiv.className = 'tk-diff-old';
				oldDiv.textContent = `− ${p.oldTxt}`;
				sec.appendChild(oldDiv);
			}
			if (p.newTxt) {
				const newDiv = document.createElement('div');
				newDiv.className = 'tk-diff-new';
				newDiv.textContent = `+ ${p.newTxt}`;
				sec.appendChild(newDiv);
			}
			el.diffPane.appendChild(sec);
		}
	}

	function setTruncatedWarning(truncated) {
		el.truncatedBanner.hidden = !truncated;
		if (truncated) {
			el.truncatedBanner.innerHTML = `${ICONS.alert}<span>${Parser.escHtml(tr('truncatedWarn'))}</span>`;
		}
	}

	function setFactAudit(audit) {
		if (!audit) {
			el.factGuardBanner.hidden = true;
			return;
		}
		el.factGuardBanner.hidden = false;
		if (audit.ok) {
			el.factGuardBanner.className = 'tk-alert ok';
			el.factGuardBanner.innerHTML = `${ICONS.check}<span>${Parser.escHtml(tr('factGuardOk'))}</span>`;
			return;
		}
		el.factGuardBanner.className = 'tk-alert warn';
		const lines = [];
		if (audit.missing?.length) lines.push(`${tr('factGuardMissing')} ${audit.missing.map(m => m.value).join(', ')}`);
		if (audit.added?.length) lines.push(`${tr('factGuardAdded')} ${audit.added.map(a => a.value).join(', ')}`);
		el.factGuardBanner.innerHTML = `${ICONS.alert}<span>${Parser.escHtml(lines.join('\n'))}</span>`;
	}

	function syncEditedOutputsToState() {
		if (state.isStreaming) return;
		const rsMd = Parser.htmlBoldToMd(el.outRs);
		const pcMd = Parser.htmlBoldToMd(el.outPc);
		const narMd = Parser.htmlBoldToMd(el.outNar);
		state.sections.rs = rsMd;
		state.sections.pc = pcMd;
		state.sections.narrative = narMd;
		renderedCache.rs = rsMd;
		renderedCache.pc = pcMd;
		renderedCache.narrative = narMd;
	}

	function flushOutputDom() {
		outputRaf = null;
		const sections = state.sections || { rs: '', pc: '', narrative: '', tacs: [], raw: '' };
		const isStreaming = state.isStreaming;

		const showRaw = state.parseFailed && Boolean(sections.raw);
		el.rawFallbackWrap.hidden = !showRaw;
		if (showRaw) el.rawFallbackPre.textContent = sections.raw;

		const editableVal = isStreaming ? 'false' : 'true';
		el.outRs.setAttribute('contenteditable', editableVal);
		el.outPc.setAttribute('contenteditable', editableVal);
		el.outNar.setAttribute('contenteditable', editableVal);

		if (sections.rs !== renderedCache.rs) {
			renderedCache.rs = sections.rs;
			el.outRs.innerHTML = sections.rs ? Parser.mdToHtmlBold(sections.rs) : '';
			if (isStreaming && sections.rs && !sections.pc) el.outRs.scrollTop = el.outRs.scrollHeight;
		}
		if (sections.pc !== renderedCache.pc) {
			renderedCache.pc = sections.pc;
			el.outPc.innerHTML = sections.pc ? Parser.mdToHtmlBold(sections.pc) : '';
			if (isStreaming && sections.pc && !sections.narrative) el.outPc.scrollTop = el.outPc.scrollHeight;
		}
		if (sections.narrative !== renderedCache.narrative) {
			renderedCache.narrative = sections.narrative;
			el.outNar.innerHTML = sections.narrative ? Parser.mdToHtmlBold(sections.narrative) : '';
			if (isStreaming && sections.narrative) {
				el.outNar.scrollTop = el.outNar.scrollHeight;
			}
		}

		updateStepper(sections, isStreaming);
		if (state.diffMode) renderDiffPane();

		const hasAny = Parser.hasAnySection(sections);
		el.applyMdtBtn.disabled = !hasAny || state.isGenerating || !state.mdtStatus.hasEditor;
		el.copyAllBtn.disabled = !hasAny;
		el.copyDiscordBtn.disabled = !hasAny;
		el.diffToggleBtn.disabled = !hasAny;
	}

	function renderSectionsOutput(sections, { isStreaming = false, parseFailed = false } = {}) {
		state.sections = sections;
		state.isStreaming = Boolean(isStreaming);
		state.parseFailed = Boolean(parseFailed);
		if (!isStreaming) {
			if (outputRaf) { cancelAnimationFrame(outputRaf); outputRaf = null; }
			flushOutputDom();
			return;
		}
		if (!outputRaf) outputRaf = requestAnimationFrame(flushOutputDom);
	}

	async function copySectionToClipboard(mdText, btn) {
		if (!mdText) return;
		const plain = Parser.stripMarkdownBold(mdText);
		const html = Parser.mdToHtmlBold(mdText).replace(/\n/g, '<br>');
		try {
			if (window.ClipboardItem && navigator.clipboard?.write) {
				await navigator.clipboard.write([
					new ClipboardItem({
						'text/plain': new Blob([plain], { type: 'text/plain' }),
						'text/html': new Blob([html], { type: 'text/html' })
					})
				]);
			} else {
				await navigator.clipboard.writeText(plain);
			}
		} catch (_) {
			await navigator.clipboard.writeText(plain).catch(() => {});
		}
		if (btn) {
			const old = btn.textContent;
			btn.textContent = tr('copied');
			setTimeout(() => { btn.textContent = old; }, 1200);
		}
	}

	// Active MDT Tab awareness
	async function refreshActiveTabStatus() {
		const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
		if (!tab?.id || !tab.url || !tab.url.startsWith('https://mdt.imeroleplay.com/')) {
			state.activeTabId = null;
			state.mdtStatus = { onMdt: false, hasEditor: false, incidentId: '', incidentTitle: '', incidentUrl: '', isReadOnly: null, hasUndo: false };
			el.mdtText.className = 'sp-mdt-text';
			el.mdtText.textContent = 'Standalone mode (Copy / Discord MD)';
			el.mdtText.title = el.mdtText.textContent;
			el.quickAutoBtn.hidden = true;
			el.pullMdtBtn.disabled = true;
			el.applyMdtBtn.disabled = true;
			el.undoMdtBtn.hidden = true;
			el.suspectsCard.hidden = true;
			updateStats();
			return;
		}

		state.activeTabId = tab.id;
		const prevIncident = state.mdtStatus.incidentId;
		const status = await sendTab(tab.id, { type: 'MDT_GET_STATUS' });
		if (!status) {
			state.mdtStatus = { onMdt: true, hasEditor: false, incidentId: '', incidentTitle: '', incidentUrl: tab.url, isReadOnly: null, hasUndo: false };
			el.mdtText.className = 'sp-mdt-text';
			el.mdtText.textContent = tr('popupReloadHint');
			el.mdtText.title = el.mdtText.textContent;
			el.quickAutoBtn.hidden = true;
			el.pullMdtBtn.disabled = true;
			el.applyMdtBtn.disabled = true;
			el.undoMdtBtn.hidden = true;
			el.suspectsCard.hidden = true;
			updateStats();
			return;
		}

		state.mdtStatus = {
			onMdt: true,
			hasEditor: Boolean(status.hasEditor),
			incidentId: status.incidentId || '',
			incidentTitle: status.incidentTitle || '',
			incidentUrl: status.incidentUrl || tab.url,
			isReadOnly: status.isReadOnly,
			hasUndo: Boolean(status.hasUndo)
		};

		if (status.hasEditor) {
			const idPart = status.incidentId ? `#${status.incidentId}` : 'Incident';
			const modePart = status.isReadOnly ? 'Read-only' : 'LIVE';
			el.mdtText.className = `sp-mdt-text ${status.isReadOnly ? '' : 'live'}`.trim();
			el.mdtText.textContent = `${idPart}${status.incidentTitle ? ` · ${status.incidentTitle}` : ''} (${modePart})`;
			el.mdtText.title = el.mdtText.textContent;
			el.quickAutoBtn.hidden = false;
			el.quickAutoBtn.textContent = status.isBusy ? tr('stop') : tr('inlineAutoComplete');
			el.pullMdtBtn.disabled = false;
			el.applyMdtBtn.disabled = !Parser.hasAnySection(state.sections) || state.isGenerating;
			el.undoMdtBtn.hidden = !status.hasUndo;
			refreshCriminalsFromMdt();
			if (status.incidentId !== prevIncident) {
				state.processedByUserEdited = false;
				loadDraftForActiveIncident();
			}
		} else {
			el.mdtText.className = 'sp-mdt-text';
			el.mdtText.textContent = 'iMe MDT · Open an incident';
			el.mdtText.title = el.mdtText.textContent;
			el.quickAutoBtn.hidden = true;
			el.pullMdtBtn.disabled = true;
			el.applyMdtBtn.disabled = true;
			el.undoMdtBtn.hidden = true;
			el.suspectsCard.hidden = true;
		}
		updateStats();
	}

	function renderSuspectsCard() {
		if (!state.mdtStatus.hasEditor) {
			el.suspectsCard.hidden = true;
			return;
		}
		el.suspectsCard.hidden = false;
		const onlyProc = el.onlyProcessedChk.checked;
		const visible = onlyProc ? state.criminals.filter(c => c.processed) : state.criminals;
		el.suspectsCount.textContent = `(${visible.length}/${state.criminals.length})`;
		el.suspectList.innerHTML = '';

		if (!visible.length) {
			el.suspectList.innerHTML = `<div class="tk-empty">${Parser.escHtml(tr('suspectsEmpty'))}</div>`;
			el.fillSuspectsBtn.disabled = true;
			return;
		}

		let selectedCount = 0;
		for (const crim of visible) {
			const checked = state.selectedSuspectNames.has(crim.name);
			if (checked) selectedCount++;

			const row = document.createElement('label');
			row.className = 'sp-suspect-row';

			const left = document.createElement('span');
			left.className = 'tk-row';
			const chk = document.createElement('input');
			chk.type = 'checkbox';
			chk.checked = checked;
			chk.addEventListener('change', () => {
				if (chk.checked) state.selectedSuspectNames.add(crim.name);
				else state.selectedSuspectNames.delete(crim.name);
				renderSuspectsCard();
			});
			const nameEl = document.createElement('span');
			nameEl.className = 'sp-suspect-name';
			nameEl.textContent = crim.name;
			left.append(chk, nameEl);

			const right = document.createElement('span');
			right.className = 'tk-row';
			if (crim.citizenId) {
				const idTag = document.createElement('span');
				idTag.className = 'tk-tag';
				idTag.textContent = crim.citizenId;
				right.appendChild(idTag);
			}
			if (crim.processed) {
				const pTag = document.createElement('span');
				pTag.className = 'tk-tag ok';
				pTag.textContent = 'Processed';
				right.appendChild(pTag);
			}
			if (crim.warrant) {
				const wTag = document.createElement('span');
				wTag.className = 'tk-tag warn';
				wTag.textContent = 'Warrant';
				right.appendChild(wTag);
			}

			row.append(left, right);
			el.suspectList.appendChild(row);
		}
		el.fillSuspectsBtn.disabled = selectedCount === 0 || state.isGenerating;
	}

	async function refreshCriminalsFromMdt() {
		if (!state.activeTabId || !state.mdtStatus.hasEditor) {
			el.suspectsCard.hidden = true;
			return;
		}
		const res = await sendTab(state.activeTabId, { type: 'MDT_READ_CRIMINALS' });
		if (!res?.ok) return;
		const prevSet = new Set(state.criminals.map(c => c.name));
		state.criminals = Array.isArray(res.criminals) ? res.criminals : [];
		// Auto-select newly detected suspects while preserving user unchecks on existing ones
		for (const c of state.criminals) {
			if (!prevSet.has(c.name)) state.selectedSuspectNames.add(c.name);
		}
		for (const name of [...state.selectedSuspectNames]) {
			if (!state.criminals.some(c => c.name === name)) state.selectedSuspectNames.delete(name);
		}
		if (!state.processedByUserEdited && res.defaultProcessedBy) {
			el.processedByInput.value = res.defaultProcessedBy;
		}
		renderSuspectsCard();
	}

	async function handleFillSuspectsFromSidebar() {
		if (!state.activeTabId || !state.mdtStatus.hasEditor) return;
		const onlyProc = el.onlyProcessedChk.checked;
		const chosen = state.criminals.filter(c => (!onlyProc || c.processed) && state.selectedSuspectNames.has(c.name));
		if (!chosen.length) return;
		const officerLabel = el.processedByInput.value.trim() || '#XXX Officer/Deputy Name';
		const lines = Parser.formatProcessedSuspectLines(chosen, officerLabel);
		const res = await sendTab(state.activeTabId, { type: 'MDT_APPLY_SUSPECTS', lines });
		if (res?.ok) {
			el.undoMdtBtn.hidden = !res.canUndo;
			setStatus(tr('appliedMdt'), 'ok');
			showBanner(
				`${tr('toastSuspectsFilled')} (${lines.length})`,
				'ok',
				[{ label: tr('inlineUndo'), danger: true, onClick: handleUndoMdt }],
				6000
			);
		} else {
			showBanner(res?.message || 'Failed to update Processed Suspect.', 'err', [], 5000);
		}
	}

	async function handlePullFromMdt() {
		if (!state.activeTabId) return;
		const pulled = await sendTab(state.activeTabId, { type: 'MDT_PULL_NARRATIVE' });
		if (!pulled?.found) {
			showBanner(tr('toastNoEditor'), 'err', [], 4000);
			return;
		}
		if (pulled.existingSections) state.baselineSections = pulled.existingSections;
		if (pulled.templateMeta) state.templateMeta = pulled.templateMeta;
		if (!pulled.narrativeText) {
			showBanner(tr('toastEmptyNarrative'), '', [], 4000);
			return;
		}
		el.stdInput.value = pulled.narrativeText;
		updateStats();
		scheduleSaveDraft();
		setStatus(tr('pulledMdt'), 'ok');
	}

	async function applySectionsToActiveMdt(sections, usageSummary = '', truncated = false) {
		if (!state.activeTabId || !state.mdtStatus.hasEditor) {
			showBanner(tr('toastNoEditor'), 'err', [], 4000);
			return;
		}
		const res = await sendTab(state.activeTabId, {
			type: 'MDT_APPLY_SECTIONS',
			sections,
			templateMeta: state.templateMeta,
			usageSummary,
			truncated
		});
		if (res?.ok) {
			el.undoMdtBtn.hidden = !res.canUndo;
			setStatus(truncated ? tr('truncatedPill') : tr('appliedMdt'), truncated ? 'busy' : 'ok');
			showBanner(
				usageSummary ? `${tr('toastUpdated')} (${usageSummary})` : tr('toastUpdated'),
				truncated ? 'busy' : 'ok',
				[{ label: tr('inlineUndo'), danger: true, onClick: handleUndoMdt }],
				7000
			);
		} else {
			setStatus('apply error', 'err');
			showBanner(res?.message || 'Failed to fill MDT.', 'err', [], 6000);
		}
	}

	async function handleUndoMdt() {
		if (!state.activeTabId) return;
		const res = await sendTab(state.activeTabId, { type: 'MDT_UNDO' });
		if (res?.ok) {
			el.undoMdtBtn.hidden = true;
			setStatus(tr('undone'), 'ok');
			showBanner(tr('toastUndone'), 'ok', [], 3500);
		} else {
			showBanner(res?.message || 'Undo failed.', 'err', [], 5000);
		}
	}

	function flushStreamPushToMdt(tabId) {
		mdtStreamPushTimer = null;
		if (!tabId || !pendingMdtStreamSections) return;
		const snap = pendingMdtStreamSections;
		pendingMdtStreamSections = null;
		sendTab(tabId, { type: 'MDT_STREAM_PUSH', sections: snap });
	}

	function triggerGenerate() {
		if (state.isGenerating) {
			if (activePort) {
				try { activePort.postMessage({ type: 'ABORT' }); } catch (_) {}
			}
			return;
		}
		const inputText = getRawInput();
		if (!inputText) return;

		if (!state.settings.apiKeys || !state.settings.apiKeys.length) {
			showBanner(tr('toastNoKey'), 'err', [
				{ label: tr('toastSetupKey'), primary: true, onClick: () => { hideBanner(); switchTab('settings'); } }
			]);
			return;
		}

		const targetTabId = state.mdtStatus.hasEditor ? state.activeTabId : null;
		const autoApply = Boolean(el.autoApplyChk.checked && targetTabId);
		const streamToMdt = Boolean(autoApply && state.settings.streamEditToMdt !== false);

		// Capture baseline & template meta before streaming
		if (targetTabId) {
			sendTab(targetTabId, { type: 'MDT_PULL_NARRATIVE' }).then((pulled) => {
				if (pulled?.existingSections) state.baselineSections = pulled.existingSections;
				if (pulled?.templateMeta) state.templateMeta = pulled.templateMeta;
			});
		}
		if (streamToMdt) {
			sendTab(targetTabId, { type: 'MDT_STREAM_BEGIN' }).then((res) => {
				if (res?.canUndo) el.undoMdtBtn.hidden = false;
			});
		}

		const startTime = performance.now();
		let streamedOutput = '';
		let isTerminal = false;
		let usedModel = el.modelSelect.value || state.settings.model;

		state.isGenerating = true;
		updateStats();
		setStatus(streamToMdt ? tr('streamingMdt') : tr('generating'), 'busy');
		el.actualCost.textContent = '';
		setFactAudit(null);
		setTruncatedWarning(false);
		renderSectionsOutput({ rs: '', pc: '', narrative: '', tacs: [], raw: '' }, { isStreaming: true, parseFailed: false });

		const port = chrome.runtime.connect({ name: 'tk-generate' });
		activePort = port;

		const cleanup = () => {
			if (activePort === port) activePort = null;
			if (mdtStreamPushTimer) { clearTimeout(mdtStreamPushTimer); mdtStreamPushTimer = null; }
			pendingMdtStreamSections = null;
			state.isGenerating = false;
			updateStats();
			el.applyMdtBtn.disabled = !Parser.hasAnySection(state.sections) || !state.mdtStatus.hasEditor;
			try { port.disconnect(); } catch (_) {}
		};

		port.onMessage.addListener(async (msg) => {
			if (!msg || typeof msg !== 'object') return;
			if (msg.type === 'ping') {
				try { port.postMessage({ type: 'PONG' }); } catch (_) {}
				return;
			}
			if (msg.type === 'meta') {
				if (msg.model) usedModel = msg.model;
				return;
			}
			if (msg.type === 'retry') {
				setStatus(`Failover → ${msg.toProvider || 'backup'}...`, 'busy');
				return;
			}
			if (msg.type === 'reset') {
				streamedOutput = '';
				if (streamToMdt) sendTab(targetTabId, { type: 'MDT_STREAM_RESET' });
				setStatus(`Retry → ${msg.toProvider || 'backup'}...`, 'busy');
				renderSectionsOutput({ rs: '', pc: '', narrative: '', tacs: [], raw: '' }, { isStreaming: true, parseFailed: false });
				return;
			}
			if (msg.type === 'chunk') {
				if (isTerminal) return;
				if (msg.model) usedModel = msg.model;
				if (typeof msg.delta === 'string') streamedOutput += msg.delta;
				else if (typeof msg.fullOutput === 'string') streamedOutput = msg.fullOutput;
				const partial = Parser.parseUnifiedToSections(streamedOutput, true);
				renderSectionsOutput(partial, { isStreaming: true, parseFailed: false });
				if (streamToMdt && Parser.hasAnySection(partial)) {
					pendingMdtStreamSections = partial;
					if (!mdtStreamPushTimer) {
						mdtStreamPushTimer = setTimeout(() => flushStreamPushToMdt(targetTabId), 140);
					}
				}
				return;
			}
			if (msg.type === 'done') {
				isTerminal = true;
				const finalModel = msg.model || usedModel;
				const finalRaw = typeof msg.fullOutput === 'string' ? msg.fullOutput : streamedOutput;
				const parsed = Parser.parseUnifiedToSections(finalRaw, false);
				const hasValid = Parser.hasAnySection(parsed);
				const truncated = Boolean(msg.truncated);
				const usageSummary = Client.formatUsageText(finalModel, msg.usage, startTime);

				renderSectionsOutput(parsed, { isStreaming: false, parseFailed: !hasValid });
				el.actualCost.textContent = usageSummary;
				setTruncatedWarning(truncated);

				if (hasValid && FactGuard) {
					setFactAudit(FactGuard.auditReportFacts(inputText, finalRaw));
				}

				refreshHistory();
				cleanup();

				if (!hasValid) {
					if (streamToMdt) sendTab(targetTabId, { type: 'MDT_STREAM_ABORT' });
					setStatus(tr('parseError'), 'err');
					showBanner(tr('toastParseFailed'), 'err', [], 7000);
					return;
				}

				if (streamToMdt) {
					setStatus(tr('finalizingMdt'), 'busy');
					const res = await sendTab(targetTabId, {
						type: 'MDT_STREAM_FINISH',
						sections: parsed,
						templateMeta: state.templateMeta,
						usageSummary,
						truncated
					});
					if (res?.ok) {
						el.undoMdtBtn.hidden = !res.canUndo;
						setStatus(truncated ? tr('truncatedPill') : tr('appliedMdt'), truncated ? 'busy' : 'ok');
					} else {
						setStatus('apply error', 'err');
						showBanner(res?.message || 'Failed to finalize MDT.', 'err', [], 6000);
					}
				} else if (autoApply) {
					await applySectionsToActiveMdt(parsed, usageSummary, truncated);
				} else {
					setStatus(truncated ? tr('truncatedPill') : tr('generated'), truncated ? 'busy' : 'ok');
				}
				return;
			}
			if (msg.type === 'aborted') {
				isTerminal = true;
				if (streamToMdt) sendTab(targetTabId, { type: 'MDT_STREAM_ABORT' });
				cleanup();
				setStatus(tr('stopped'), 'err');
				return;
			}
			if (msg.type === 'error') {
				isTerminal = true;
				if (streamToMdt) sendTab(targetTabId, { type: 'MDT_STREAM_ABORT' });
				cleanup();
				setStatus('error', 'err');
				showBanner(msg.message || 'Generation failed.', 'err', [
					{ label: tr('tabSettings'), onClick: () => { hideBanner(); switchTab('settings'); } }
				]);
			}
		});

		port.onDisconnect.addListener(() => {
			if (activePort === port) {
				isTerminal = true;
				if (streamToMdt) sendTab(targetTabId, { type: 'MDT_STREAM_ABORT' });
				cleanup();
			}
		});

		port.postMessage({
			type: 'START',
			input: inputText,
			model: el.modelSelect.value,
			lang: el.langSelect.value,
			incidentId: state.mdtStatus.incidentId || '',
			incidentUrl: state.mdtStatus.incidentUrl || '',
			incidentTitle: state.mdtStatus.incidentTitle || '',
			templateMeta: state.templateMeta
		});
	}

	function startSectionRefine({ sectionKey, sectionLabel, currentText, instruction, originalNotes }) {
		if (state.isGenerating) return;
		const startTime = performance.now();
		let buf = '';
		state.isGenerating = true;
		updateStats();
		setStatus(tr('refining'), 'busy');

		const port = chrome.runtime.connect({ name: 'tk-generate' });
		activePort = port;

		const cleanup = () => {
			if (activePort === port) activePort = null;
			state.isGenerating = false;
			updateStats();
			el.applyMdtBtn.disabled = !Parser.hasAnySection(state.sections) || !state.mdtStatus.hasEditor;
			try { port.disconnect(); } catch (_) {}
		};

		const applySec = (mdText, streaming) => {
			const next = { ...state.sections, tacs: [] };
			if (sectionKey === 'rs') next.rs = mdText;
			else if (sectionKey === 'pc') next.pc = mdText;
			else if (sectionKey === 'narrative') next.narrative = mdText;
			renderSectionsOutput(next, { isStreaming: streaming, parseFailed: false });
		};

		port.onMessage.addListener((msg) => {
			if (!msg || typeof msg !== 'object') return;
			if (msg.type === 'ping') { try { port.postMessage({ type: 'PONG' }); } catch (_) {} return; }
			if (msg.type === 'reset') { buf = ''; return; }
			if (msg.type === 'refine_chunk') {
				buf += msg.delta || '';
				applySec(Parser.sanitizeSectionBody(buf), true);
				return;
			}
			if (msg.type === 'refine_done') {
				applySec(Parser.sanitizeSectionBody(msg.text || buf), false);
				el.actualCost.textContent = Client.formatUsageText(msg.model || state.settings.model, msg.usage, startTime);
				setStatus(msg.truncated ? tr('truncatedPill') : tr('generated'), msg.truncated ? 'busy' : 'ok');
				if (FactGuard) {
					setFactAudit(FactGuard.auditReportFacts(originalNotes || '', Parser.buildFullReportPlain(state.sections, true)));
				}
				cleanup();
				return;
			}
			if (msg.type === 'error' || msg.type === 'aborted') {
				setStatus(msg.type === 'aborted' ? tr('stopped') : 'error', 'err');
				if (msg.message) showBanner(msg.message, 'err', [], 6000);
				cleanup();
			}
		});

		port.postMessage({
			type: 'REFINE',
			sectionKey,
			sectionLabel,
			currentText,
			instruction,
			originalNotes,
			model: el.modelSelect.value,
			lang: el.langSelect.value,
			templateMeta: state.templateMeta
		});
	}

	// History rendering
	async function refreshHistory() {
		const res = await Client.sendBg({ type: 'GET_HISTORY' });
		if (res?.ok && Array.isArray(res.history)) {
			state.history = res.history;
			renderHistory();
		}
	}

	function renderHistory() {
		el.histBadge.textContent = String(state.history.length);
		const qText = el.histSearch.value.trim().toLowerCase();
		const filtered = state.history.filter(it => {
			if (state.histFilter === 'pinned' && !it.pinned) return false;
			if (state.histFilter === 'incident') {
				if (!state.mdtStatus.incidentId || it.incidentId !== state.mdtStatus.incidentId) return false;
			}
			if (!qText) return true;
			return (
				(it.input || '').toLowerCase().includes(qText) ||
				(it.output || '').toLowerCase().includes(qText) ||
				(it.incidentTitle || '').toLowerCase().includes(qText) ||
				(it.incidentId || '').toLowerCase().includes(qText)
			);
		});
		filtered.sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));

		if (!filtered.length) {
			el.histList.innerHTML = `<div class="tk-empty">${Parser.escHtml(tr('emptyHistory'))}</div>`;
			return;
		}
		el.histList.innerHTML = '';
		for (const item of filtered) {
			const card = document.createElement('div');
			card.className = `tk-hist-item ${item.pinned ? 'pinned' : ''}`.trim();

			const top = document.createElement('div');
			top.className = 'tk-row tk-between';
			const metaWrap = document.createElement('div');
			metaWrap.className = 'tk-row';
			const d = new Date(item.createdAt);
			const meta = document.createElement('span');
			meta.className = 'tk-muted tk-num';
			meta.textContent = Number.isNaN(d.getTime()) ? '' : d.toLocaleString();
			if (item.pinned) {
				const pinTag = document.createElement('span');
				pinTag.className = 'tk-tag warn';
				pinTag.innerHTML = `${ICONS.starFilled}<span>Pin</span>`;
				metaWrap.appendChild(pinTag);
			}
			metaWrap.appendChild(meta);
			if (item.incidentId) {
				const tag = document.createElement('span');
				tag.className = 'tk-tag';
				tag.textContent = `#${item.incidentId}`;
				metaWrap.appendChild(tag);
			}

			const acts = document.createElement('div');
			acts.className = 'tk-row tk-nowrap';
			const isExp = state.expandedHistIds.has(item.id);
			const prevBtn = document.createElement('button');
			prevBtn.type = 'button';
			prevBtn.className = 'tk-btn tk-btn-xs';
			prevBtn.setAttribute('aria-expanded', isExp ? 'true' : 'false');
			prevBtn.textContent = isExp ? tr('hide') : tr('preview');
			prevBtn.addEventListener('click', () => {
				if (state.expandedHistIds.has(item.id)) state.expandedHistIds.delete(item.id);
				else state.expandedHistIds.add(item.id);
				renderHistory();
			});

			const loadBtn = document.createElement('button');
			loadBtn.type = 'button';
			loadBtn.className = 'tk-btn tk-btn-xs';
			loadBtn.textContent = tr('load');
			loadBtn.addEventListener('click', () => {
				loadHistoryItem(item);
				switchTab('editor');
			});

			const applyBtn = document.createElement('button');
			applyBtn.type = 'button';
			applyBtn.className = 'tk-btn tk-btn-xs tk-btn-accent';
			applyBtn.textContent = tr('applyMdt');
			applyBtn.disabled = !state.mdtStatus.hasEditor;
			applyBtn.addEventListener('click', () => {
				const parsed = Parser.parseUnifiedToSections(item.output, false);
				renderSectionsOutput(parsed, { isStreaming: false, parseFailed: !Parser.hasAnySection(parsed) });
				applySectionsToActiveMdt(parsed);
			});

			const pinBtn = document.createElement('button');
			pinBtn.type = 'button';
			pinBtn.className = `tk-btn tk-btn-xs tk-btn-icon ${item.pinned ? 'tk-btn-active' : ''}`.trim();
			pinBtn.setAttribute('aria-pressed', item.pinned ? 'true' : 'false');
			pinBtn.setAttribute('aria-label', item.pinned ? 'Unpin report' : 'Pin report');
			pinBtn.title = item.pinned ? 'Unpin report' : 'Pin report';
			pinBtn.innerHTML = item.pinned ? ICONS.starFilled : ICONS.starOutline;
			pinBtn.addEventListener('click', async () => {
				const res = await Client.sendBg({ type: 'TOGGLE_PIN_HISTORY', id: item.id });
				if (res?.ok && Array.isArray(res.history)) { state.history = res.history; renderHistory(); }
			});

			const delBtn = document.createElement('button');
			delBtn.type = 'button';
			delBtn.className = 'tk-btn tk-btn-xs tk-btn-icon tk-btn-danger';
			delBtn.setAttribute('aria-label', 'Delete history entry');
			delBtn.title = tr('remove');
			delBtn.innerHTML = ICONS.x;
			delBtn.addEventListener('click', async () => {
				const res = await Client.sendBg({ type: 'DELETE_HISTORY_ITEM', id: item.id });
				if (res?.ok && Array.isArray(res.history)) { state.history = res.history; renderHistory(); }
			});

			acts.append(prevBtn, loadBtn, applyBtn, pinBtn, delBtn);
			top.append(metaWrap, acts);

			const prev = document.createElement('div');
			prev.className = 'tk-hist-preview';
			prev.textContent = item.incidentTitle ? `${item.incidentTitle} — ${item.input}` : item.input;
			card.append(top, prev);

			if (isExp && item.output) {
				const outDiv = document.createElement('div');
				outDiv.className = 'tk-hist-out';
				outDiv.innerHTML = Parser.mdToHtmlBold(item.output);
				card.appendChild(outDiv);
			}
			el.histList.appendChild(card);
		}
	}

	function loadHistoryItem(item) {
		const rawIn = String(item.input || '');
		const rawOut = String(item.output || '');
		el.stdInput.value = rawIn;
		const parsed = Parser.parseUnifiedToSections(rawOut, false);
		renderSectionsOutput(parsed, { isStreaming: false, parseFailed: !Parser.hasAnySection(parsed) });
		updateStats();
	}

	// Privileged Settings + Key Manager (safe inside chrome-extension:// sidepanel)
	function resolveEffectiveActiveId() {
		if (!state.draftKeys.length) return '';
		if (state.activeKeyId && state.draftKeys.some(k => Policy.keyFingerprint(k) === state.activeKeyId)) {
			return state.activeKeyId;
		}
		return Policy.keyFingerprint(state.draftKeys[0]);
	}

	function renderKeyManager() {
		el.keyList.innerHTML = '';
		state.activeKeyId = resolveEffectiveActiveId();
		if (!state.draftKeys.length) {
			el.keyList.innerHTML = `<div class="tk-empty">${Parser.escHtml(tr('noKeysYet'))}</div>`;
			return;
		}
		state.draftKeys.forEach((key, idx) => {
			const id = Policy.keyFingerprint(key);
			const prov = Client.detectKeyProvider(key);
			const isActive = id === state.activeKeyId;
			const health = state.keyHealth.get(id);
			const summary = state.storedKeySummaries.get(id);

			const row = document.createElement('div');
			row.className = `tk-key-row ${isActive ? 'active' : ''}`.trim();

			const left = document.createElement('div');
			left.className = 'tk-row';
			left.style.minWidth = '0';

			const provTag = document.createElement('span');
			provTag.className = `tk-tag ${prov === 'groq' ? 'groq' : 'or'}`;
			provTag.textContent = prov === 'groq' ? 'Groq' : (prov === 'openrouter' ? 'OpenRouter' : 'Key');
			const code = document.createElement('span');
			code.className = 'tk-key-code';
			code.textContent = state.revealKeys ? key : Client.maskApiKey(key);
			left.append(provTag, code);

			if (isActive) {
				const aTag = document.createElement('span');
				aTag.className = 'tk-tag ok';
				aTag.textContent = tr('keyActiveBadge');
				left.appendChild(aTag);
			}
			if (summary?.cooldownMs > 0) {
				const cTag = document.createElement('span');
				cTag.className = `tk-tag ${summary.cooldownReason === 'invalid' ? 'err' : 'warn'}`;
				cTag.textContent = `${summary.cooldownReason || 'cooldown'} ${Math.ceil(summary.cooldownMs / 1000)}s`;
				left.appendChild(cTag);
			}
			if (health) {
				const hTag = document.createElement('span');
				hTag.className = `tk-tag ${health.ok ? 'ok' : 'err'}`;
				hTag.innerHTML = `${health.ok ? ICONS.check : ICONS.x}<span>${Parser.escHtml(health.message)}</span>`;
				left.appendChild(hTag);
			}

			const right = document.createElement('div');
			right.className = 'tk-row tk-nowrap';
			if (!isActive) {
				const useBtn = document.createElement('button');
				useBtn.type = 'button';
				useBtn.className = 'tk-btn tk-btn-xs';
				useBtn.textContent = tr('setActive');
				useBtn.addEventListener('click', async () => {
					state.activeKeyId = id;
					renderKeyManager();
					if (!state.settingsDirty) {
						const res = await Client.sendBg({ type: 'SET_ACTIVE_KEY', id });
						if (res?.ok && res.settings) applySettingsToUi(res.settings, res.promptOverhead);
					} else {
						setSettingsDirty(true);
					}
				});
				right.appendChild(useBtn);
			}
			const rmBtn = document.createElement('button');
			rmBtn.type = 'button';
			rmBtn.className = 'tk-btn tk-btn-xs tk-btn-icon tk-btn-danger';
			rmBtn.setAttribute('aria-label', `Remove API key ${idx + 1}`);
			rmBtn.title = tr('remove');
			rmBtn.innerHTML = ICONS.x;
			rmBtn.addEventListener('click', () => {
				state.draftKeys.splice(idx, 1);
				state.keyHealth.delete(id);
				state.activeKeyId = resolveEffectiveActiveId();
				setSettingsDirty(true);
				renderKeyManager();
			});
			right.appendChild(rmBtn);

			row.append(left, right);
			el.keyList.appendChild(row);
		});
	}

	function applySettingsToUi(s, overhead = null, { fromStorageEvent = false } = {}) {
		state.settings = { ...Constants.DEFAULT_SETTINGS, ...s };
		if (overhead) state.promptOverhead = overhead;

		el.modelSelect.value = state.settings.model || 'auto';
		el.langSelect.value = state.settings.lang || 'auto';
		el.autoApplyChk.checked = state.settings.autoApplyOnGenerate !== false;
		state.storedKeySummaries = new Map((state.settings.keys || []).map(k => [k.id, k]));

		if (!fromStorageEvent || !state.settingsDirty) {
			state.draftKeys = [...(state.settings.apiKeys || [])];
			state.activeKeyId = state.settings.activeKeyId || (state.draftKeys.length ? Policy.keyFingerprint(state.draftKeys[(state.settings.keyIndex || 0) % state.draftKeys.length]) : '');
			el.setAutoJoin.checked = state.settings.autoJoinEditor !== false;
			el.setStreamEdit.checked = state.settings.streamEditToMdt !== false;
			el.setAutoFillSuspects.checked = state.settings.autoFillProcessedSuspects !== false;
			el.setCompactPrompt.checked = state.settings.compactPrompt !== false;
			el.setAutoLeave.checked = Boolean(state.settings.autoLeaveAfterApply);
			el.setStrictMin.checked = Boolean(state.settings.strictMinWords);
			const op = state.settings.officerProfile || {};
			el.profRank.value = op.rank || '';
			el.profName.value = op.name || '';
			el.profBadge.value = op.badge || '';
			el.profCallsign.value = op.callsign || '';
			el.profDept.value = op.department || '';
			setSettingsDirty(false);
		}

		el.uiLangSeg.querySelectorAll('button').forEach(b => {
			const isOn = b.dataset.uilang === state.settings.uiLang;
			b.classList.toggle('on', isOn);
			b.setAttribute('aria-pressed', isOn ? 'true' : 'false');
		});
		el.onboardBanner.hidden = Boolean(state.settings.apiKeys && state.settings.apiKeys.length);
		applyTranslations();
		renderKeyManager();
	}

	async function refreshSettings({ fromStorageEvent = false } = {}) {
		const res = await Client.sendBg({ type: 'GET_SETTINGS' });
		if (res?.ok && res.settings) {
			applySettingsToUi(res.settings, res.promptOverhead, { fromStorageEvent });
		}
	}

	function applyIncomingSync(sync) {
		if (!sync || typeof sync !== 'object') return;
		if (typeof sync.standardInput === 'string' && sync.standardInput) {
			el.stdInput.value = sync.standardInput;
			updateStats();
		}
		if (sync.baselineSections) state.baselineSections = sync.baselineSections;
		if (sync.sections) {
			renderSectionsOutput(sync.sections, {
				isStreaming: Boolean(sync.isStreaming),
				parseFailed: Boolean(sync.parseFailed)
			});
		}
		if (sync.usageSummary !== undefined) el.actualCost.textContent = sync.usageSummary;
		if (sync.truncated !== undefined) setTruncatedWarning(Boolean(sync.truncated));
		if (sync.factAudit !== undefined) setFactAudit(sync.factAudit);
		if (sync.statusText) setStatus(sync.statusText, sync.statusKind || '');
		if (sync.canUndo !== undefined) el.undoMdtBtn.hidden = !sync.canUndo;
	}

	// Event wiring
	el.openOptionsBtn.addEventListener('click', () => chrome.runtime.openOptionsPage());
	el.refreshTabBtn.addEventListener('click', () => refreshActiveTabStatus());
	el.refreshSuspectsBtn.addEventListener('click', () => refreshCriminalsFromMdt());
	el.fillSuspectsBtn.addEventListener('click', () => handleFillSuspectsFromSidebar());
	el.onlyProcessedChk.addEventListener('change', () => renderSuspectsCard());
	el.processedByInput.addEventListener('input', () => { state.processedByUserEdited = true; });
	el.quickAutoBtn.addEventListener('click', () => {
		if (state.activeTabId) sendTab(state.activeTabId, { type: 'POPUP_AUTO_COMPLETE' });
	});
	el.onboardCta.addEventListener('click', () => switchTab('settings'));

	const tabButtons = [...document.querySelectorAll('.tk-tab-btn')];
	tabButtons.forEach((btn, idx) => {
		btn.addEventListener('click', () => switchTab(btn.dataset.tab));
		btn.addEventListener('keydown', (e) => {
			let nextIdx = -1;
			if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabButtons.length;
			else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabButtons.length) % tabButtons.length;
			else if (e.key === 'Home') nextIdx = 0;
			else if (e.key === 'End') nextIdx = tabButtons.length - 1;
			if (nextIdx >= 0) {
				e.preventDefault();
				switchTab(tabButtons[nextIdx].dataset.tab);
				tabButtons[nextIdx].focus();
			}
		});
	});
	el.stdInput.addEventListener('input', () => { updateStats(); scheduleSaveDraft(); });
	el.stdInput.addEventListener('keydown', (e) => {
		if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
			e.preventDefault();
			triggerGenerate();
		}
	});
	el.modelSelect.addEventListener('change', () => {
		updateStats();
		Client.sendBg({ type: 'SAVE_SETTINGS', settings: { model: el.modelSelect.value } });
	});
	el.langSelect.addEventListener('change', () => {
		updateStats();
		Client.sendBg({ type: 'SAVE_SETTINGS', settings: { lang: el.langSelect.value } });
	});
	el.autoApplyChk.addEventListener('change', () => {
		updateStats();
		Client.sendBg({ type: 'SAVE_SETTINGS', settings: { autoApplyOnGenerate: el.autoApplyChk.checked } });
	});
	el.collapseInBtn.addEventListener('click', () => setInputCollapsed(!state.inputCollapsed));
	el.pullMdtBtn.addEventListener('click', handlePullFromMdt);
	el.presetIdBtn.addEventListener('click', () => {
		el.stdInput.value = Constants.PRESET_ID_USER;
		setInputCollapsed(false);
		updateStats();
		scheduleSaveDraft();
	});
	el.presetEnBtn.addEventListener('click', () => {
		el.stdInput.value = Constants.PRESET_EN_USER;
		setInputCollapsed(false);
		updateStats();
		scheduleSaveDraft();
	});
	el.clearInBtn.addEventListener('click', () => {
		el.stdInput.value = '';
		updateStats();
		scheduleSaveDraft();
	});
	el.generateBtn.addEventListener('click', triggerGenerate);
	el.applyMdtBtn.addEventListener('click', () => {
		syncEditedOutputsToState();
		applySectionsToActiveMdt(state.sections);
	});
	el.undoMdtBtn.addEventListener('click', handleUndoMdt);

	el.outRs.addEventListener('blur', syncEditedOutputsToState);
	el.outPc.addEventListener('blur', syncEditedOutputsToState);
	el.outNar.addEventListener('blur', syncEditedOutputsToState);

	document.querySelectorAll('[data-refine-toggle]').forEach(btn => {
		btn.addEventListener('click', () => {
			const bar = document.querySelector(`[data-refine-bar="${btn.dataset.refineToggle}"]`);
			if (bar) {
				bar.hidden = !bar.hidden;
				btn.setAttribute('aria-expanded', bar.hidden ? 'false' : 'true');
			}
		});
	});
	document.querySelectorAll('[data-copy-sec]').forEach(btn => {
		btn.addEventListener('click', () => {
			syncEditedOutputsToState();
			copySectionToClipboard(state.sections[btn.dataset.copySec], btn);
		});
	});
	el.copyRawBtn.addEventListener('click', () => {
		if (state.sections.raw) {
			navigator.clipboard?.writeText(state.sections.raw).catch(() => {});
			const old = el.copyRawBtn.textContent;
			el.copyRawBtn.textContent = tr('copied');
			setTimeout(() => { el.copyRawBtn.textContent = old; }, 1200);
		}
	});
	el.diffToggleBtn.addEventListener('click', () => {
		syncEditedOutputsToState();
		state.diffMode = !state.diffMode;
		el.previewPane.hidden = state.diffMode;
		el.diffPane.hidden = !state.diffMode;
		el.diffToggleBtn.textContent = state.diffMode ? tr('previewView') : tr('diffView');
		el.diffToggleBtn.classList.toggle('tk-btn-active', state.diffMode);
		el.diffToggleBtn.setAttribute('aria-pressed', state.diffMode ? 'true' : 'false');
		if (state.diffMode) renderDiffPane();
	});
	el.copyAllBtn.addEventListener('click', () => {
		syncEditedOutputsToState();
		const plain = Parser.buildFullReportPlain(state.sections, false);
		const html = Parser.buildFullReportHtml(state.sections);
		if (!plain) return;
		if (window.ClipboardItem && navigator.clipboard?.write) {
			navigator.clipboard.write([
				new ClipboardItem({
					'text/plain': new Blob([plain], { type: 'text/plain' }),
					'text/html': new Blob([html], { type: 'text/html' })
				})
			]).catch(() => navigator.clipboard?.writeText(plain));
		} else {
			navigator.clipboard?.writeText(plain);
		}
		const old = el.copyAllBtn.textContent;
		el.copyAllBtn.textContent = tr('copied');
		setTimeout(() => { el.copyAllBtn.textContent = old; }, 1200);
	});
	el.copyDiscordBtn.addEventListener('click', () => {
		syncEditedOutputsToState();
		const md = Parser.buildFullReportPlain(state.sections, true);
		if (!md) return;
		navigator.clipboard?.writeText(md).catch(() => {});
		const old = el.copyDiscordBtn.textContent;
		el.copyDiscordBtn.textContent = tr('copied');
		setTimeout(() => { el.copyDiscordBtn.textContent = old; }, 1200);
	});

	// History controls
	el.histSearch.addEventListener('input', () => {
		if (histSearchTimer) clearTimeout(histSearchTimer);
		histSearchTimer = setTimeout(() => { histSearchTimer = null; renderHistory(); }, 150);
	});
	el.histFilters.addEventListener('click', (e) => {
		const chip = e.target.closest('[data-filter]');
		if (!chip) return;
		state.histFilter = chip.dataset.filter;
		el.histFilters.querySelectorAll('.tk-chip').forEach(c => {
			const isOn = c === chip;
			c.classList.toggle('on', isOn);
			c.setAttribute('aria-pressed', isOn ? 'true' : 'false');
		});
		renderHistory();
	});
	el.clearHistBtn.addEventListener('click', async () => {
		if (!clearConfirmArmed) {
			clearConfirmArmed = true;
			el.clearHistBtn.textContent = tr('confirmClearHistory');
			clearConfirmTimer = setTimeout(() => {
				clearConfirmArmed = false;
				el.clearHistBtn.textContent = tr('clearHistory');
			}, 4000);
			return;
		}
		clearConfirmArmed = false;
		if (clearConfirmTimer) clearTimeout(clearConfirmTimer);
		el.clearHistBtn.textContent = tr('clearHistory');
		await Client.sendBg({ type: 'CLEAR_HISTORY' });
		refreshHistory();
	});

	// Settings controls
	el.uiLangSeg.addEventListener('click', (e) => {
		const btn = e.target.closest('[data-uilang]');
		if (!btn) return;
		state.settings.uiLang = btn.dataset.uilang === 'en' ? 'en' : 'id';
		el.uiLangSeg.querySelectorAll('button').forEach(b => {
			const isOn = b.dataset.uilang === state.settings.uiLang;
			b.classList.toggle('on', isOn);
			b.setAttribute('aria-pressed', isOn ? 'true' : 'false');
		});
		applyTranslations();
		renderKeyManager();
		renderHistory();
		Client.sendBg({ type: 'SAVE_SETTINGS', settings: { uiLang: state.settings.uiLang } });
	});
	for (const inputEl of [
		el.setAutoJoin, el.setStreamEdit, el.setAutoFillSuspects, el.setCompactPrompt, el.setAutoLeave, el.setStrictMin,
		el.profRank, el.profName, el.profBadge, el.profCallsign, el.profDept
	]) {
		inputEl.addEventListener('input', () => setSettingsDirty(true));
		inputEl.addEventListener('change', () => setSettingsDirty(true));
	}

	const addKeysDraft = (rawText) => {
		const incoming = Client.normalizeKeyList(rawText);
		if (!incoming.length) return;
		state.draftKeys = Client.normalizeKeyList([...state.draftKeys, ...incoming]);
		el.addKeyInput.value = '';
		setSettingsDirty(true);
		renderKeyManager();
	};
	el.addKeyBtn.addEventListener('click', () => addKeysDraft(el.addKeyInput.value));
	el.addKeyInput.addEventListener('keydown', (e) => {
		if (e.key === 'Enter') { e.preventDefault(); addKeysDraft(el.addKeyInput.value); }
	});
	el.addKeyInput.addEventListener('paste', (e) => {
		const pasted = e.clipboardData?.getData('text') || '';
		if (/[\r\n,]/.test(pasted)) {
			const incoming = Client.normalizeKeyList(pasted);
			if (incoming.length) {
				e.preventDefault();
				addKeysDraft(pasted);
				el.settingsMsg.textContent = `+${incoming.length} key added (click Save).`;
			}
		}
	});
	el.toggleRevealBtn.addEventListener('click', () => {
		state.revealKeys = !state.revealKeys;
		el.toggleRevealBtn.textContent = state.revealKeys ? tr('hideKeys') : tr('revealKeys');
		el.toggleRevealBtn.setAttribute('aria-pressed', state.revealKeys ? 'true' : 'false');
		el.addKeyInput.type = state.revealKeys ? 'text' : 'password';
		renderKeyManager();
	});

	const gatherSettingsForm = () => {
		const pending = Client.normalizeKeyList(el.addKeyInput.value);
		if (pending.length) {
			state.draftKeys = Client.normalizeKeyList([...state.draftKeys, ...pending]);
			el.addKeyInput.value = '';
		}
		state.activeKeyId = resolveEffectiveActiveId();
		return {
			apiKeys: state.draftKeys,
			activeKeyId: state.activeKeyId,
			autoJoinEditor: el.setAutoJoin.checked,
			streamEditToMdt: el.setStreamEdit.checked,
			autoFillProcessedSuspects: el.setAutoFillSuspects.checked,
			compactPrompt: el.setCompactPrompt.checked,
			autoLeaveAfterApply: el.setAutoLeave.checked,
			strictMinWords: el.setStrictMin.checked,
			model: el.modelSelect.value,
			lang: el.langSelect.value,
			uiLang: state.settings.uiLang,
			officerProfile: {
				rank: el.profRank.value.trim(),
				name: el.profName.value.trim(),
				badge: el.profBadge.value.trim(),
				callsign: el.profCallsign.value.trim(),
				department: el.profDept.value.trim()
			}
		};
	};

	el.saveSettingsBtn.addEventListener('click', async () => {
		const candidate = gatherSettingsForm();
		const res = await Client.sendBg({ type: 'SAVE_SETTINGS', settings: candidate });
		if (res?.ok && res.settings) {
			applySettingsToUi(res.settings, res.promptOverhead, { fromStorageEvent: false });
			el.settingsMsg.textContent = tr('settingsSaved');
		} else {
			el.settingsMsg.textContent = res?.message || 'Save failed.';
		}
	});

	el.testAllKeysBtn.addEventListener('click', async () => {
		const candidate = gatherSettingsForm();
		renderKeyManager();
		el.settingsMsg.textContent = 'Testing all keys...';
		const res = await Client.sendBg({
			type: 'TEST_CONNECTION',
			settings: candidate,
			testAll: true
		});
		state.keyHealth.clear();
		if (Array.isArray(res?.keyResults)) {
			for (const kr of res.keyResults) {
				if (kr.id) state.keyHealth.set(kr.id, kr);
			}
		}
		renderKeyManager();
		el.settingsMsg.textContent = res?.message || (res?.ok ? 'Connected' : 'Failed');
	});

	// Listen for tab changes, storage changes, and content script sync/intents
	chrome.tabs?.onActivated?.addListener(() => refreshActiveTabStatus());
	chrome.tabs?.onUpdated?.addListener((tabId, changeInfo) => {
		if (tabId === state.activeTabId && (changeInfo.status === 'complete' || changeInfo.url)) {
			refreshActiveTabStatus();
		}
	});

	chrome.runtime.onMessage.addListener((msg) => {
		if (!msg || typeof msg !== 'object') return;
		if (msg.type === 'SIDEPANEL_INTENT' && msg.intent) {
			if (msg.intent.sync) applyIncomingSync(msg.intent.sync);
			if (msg.intent.tab) switchTab(msg.intent.tab);
		} else if (msg.type === 'SIDEPANEL_SYNC' && msg.sync) {
			applyIncomingSync(msg.sync);
			refreshActiveTabStatus();
		} else if (msg.type === 'MDT_ROUTE_CHANGED') {
			refreshActiveTabStatus();
		}
	});

	chrome.storage.onChanged.addListener((changes, areaName) => {
		if (areaName !== 'local') return;
		if (changes.tk_ext_settings || changes.tk_ext_key_state) {
			refreshSettings({ fromStorageEvent: true });
		}
		if (changes.tk_ext_history?.newValue) {
			state.history = changes.tk_ext_history.newValue;
			renderHistory();
		}
	});

	async function bootstrap() {
		await refreshSettings({ fromStorageEvent: false });
		await refreshHistory();
		await refreshActiveTabStatus();

		// Consume any pending intent from clicking inline TK Panel / Setup Key / View Raw
		const intentRes = await Client.sendBg({ type: 'CONSUME_SIDEPANEL_INTENT' });
		if (intentRes?.ok && intentRes.intent && Date.now() - (intentRes.intent.ts || 0) < 15_000) {
			if (intentRes.intent.sync) applyIncomingSync(intentRes.intent.sync);
			if (intentRes.intent.tab) switchTab(intentRes.intent.tab);
		}
	}

	document.addEventListener('DOMContentLoaded', bootstrap);
})();
