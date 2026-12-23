(function () {
	'use strict';

	const Constants = globalThis.TKConstants;
	const Policy = globalThis.TKSettingsPolicy;
	const Client = globalThis.TKClient;
	const Parser = globalThis.TKReportParser;
	const FactGuard = globalThis.TKFactGuard;

	const $ = (id) => document.getElementById(id);

	const REFINE_PRESETS = [
		{ id: 'concise', labelKey: 'refineConcise', instruction: 'Make this section tighter and more concise while keeping all 5W+1H facts.' },
		{ id: 'formal', labelKey: 'refineFormal', instruction: 'Elevate to formal police MDT legal phrasing while keeping every fact accurate.' },
		{ id: 'detail', labelKey: 'refineDetail', instruction: 'Include all relevant chronological details from the original notes without inventing any facts.' },
		{ id: 'fix', labelKey: 'refineFix', instruction: 'Fix grammar, spelling, and 5W+1H bold formatting cleanly.' }
	];

	const el = {
		statusDot: $('spStatusDot'),
		statusPill: $('spStatusPill'),
		openOptionsBtn: $('spOpenOptionsBtn'),
		mdtDot: $('spMdtDot'),
		mdtText: $('spMdtText'),
		quickAutoBtn: $('spQuickAutoBtn'),
		refreshTabBtn: $('spRefreshTabBtn'),
		tabEditor: $('spTabEditor'),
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
		modeSeg: $('spModeSeg'),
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
		stdWrap: $('spStandardInputWrap'),
		stdInput: $('spStandardInput'),
		robWrap: $('spRobberyInputWrap'),
		robMainInput: $('spRobberyMainInput'),
		tacList: $('spTacList'),
		addTacBtn: $('spAddTacBtn'),
		fiveWBar: $('sp5wBar'),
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
		outTacList: $('spOutTacList'),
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
		execModeLabel: $('spExecModeLabel'),
		setExecMode: $('spSetExecMode'),
		proxyWrap: $('spProxyWrap'),
		setProxyUrl: $('spSetProxyUrl'),
		testProxyBtn: $('spTestProxyBtn'),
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
		optAutoLeave: $('spOptAutoLeave'),
		optStrictMin: $('spOptStrictMin'),
		setAutoJoin: $('spSetAutoJoin'),
		setStreamEdit: $('spSetStreamEdit'),
		setAutoFillSuspects: $('spSetAutoFillSuspects'),
		setAutoLeave: $('spSetAutoLeave'),
		setStrictMin: $('spSetStrictMin'),
		saveSettingsBtn: $('spSaveSettingsBtn'),
		settingsMsg: $('spSettingsMsg')
	};

	const state = {
		activeTabId: null,
		mdtStatus: { onMdt: false, hasEditor: false, incidentId: '', incidentTitle: '', incidentUrl: '', isReadOnly: null, hasUndo: false },
		reportMode: 'standard',
		tacEntries: [{ num: 1, text: '' }, { num: 2, text: '' }, { num: 3, text: '' }],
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

	const renderedCache = { rs: null, pc: null, narrative: null, tacMap: new Map() };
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
		el.statusDot.className = `tk-dot ${kind}`.trim();
	}

	function showBanner(message, kind = '', actions = [], autoHideMs = 0) {
		if (bannerTimer) {
			clearTimeout(bannerTimer);
			bannerTimer = null;
		}
		el.banner.hidden = false;
		el.banner.className = `sp-banner ${kind}`.trim();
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
		closeBtn.className = 'tk-btn tk-btn-xs';
		closeBtn.textContent = '×';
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
		el.outputCard.classList.toggle('tk-output-expanded', state.inputCollapsed);
	}

	function getRawInputs() {
		if (state.reportMode === '90') {
			const main = el.robMainInput.value.trim();
			const tacs = state.tacEntries
				.map((t, i) => ({
					num: Math.max(1, Math.min(99, parseInt(t.num, 10) || (i + 1))),
					text: String(t.text || '').trim()
				}))
				.filter(t => t.text !== '');
			return {
				mode: '90',
				main,
				tacs,
				combined: [main, ...tacs.map(t => t.text)].filter(Boolean).join('\n\n')
			};
		}
		const text = el.stdInput.value.trim();
		return { mode: 'standard', main: text, tacs: [], combined: text };
	}

	function scheduleSaveDraft() {
		if (draftSaveTimer) clearTimeout(draftSaveTimer);
		const key = getCurrentIncidentDraftKey();
		const draft = {
			reportMode: state.reportMode,
			standardText: el.stdInput.value,
			robberyMain: el.robMainInput.value,
			tacs: state.tacEntries.map(t => ({ num: t.num, text: t.text }))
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
		const cur = getRawInputs();
		if (cur.combined) return;
		const key = getCurrentIncidentDraftKey();
		const res = await Client.sendBg({ type: 'GET_DRAFT', incidentKey: key });
		const draft = res?.ok ? res.draft : null;
		if (!draft) return;
		if (draft.reportMode === '90') {
			el.robMainInput.value = draft.robberyMain || '';
			if (Array.isArray(draft.tacs) && draft.tacs.length) {
				state.tacEntries = draft.tacs.map((t, i) => ({ num: t.num || (i + 1), text: t.text || '' }));
			}
			setReportMode('90');
		} else if (draft.standardText) {
			el.stdInput.value = draft.standardText;
			setReportMode('standard');
		}
		updateStats();
	}

	function update5W1H(text) {
		if (!FactGuard) return;
		const cov = FactGuard.check5W1H(text);
		el.fiveWBar.querySelectorAll('[data-5w]').forEach(pill => {
			const key = pill.dataset['5w'];
			const hit = Boolean(cov[key]);
			pill.classList.toggle('hit', hit);
			const base = key.charAt(0).toUpperCase() + key.slice(1);
			pill.textContent = hit ? `✓ ${base}` : base;
		});
	}

	function updateStats() {
		const active = getRawInputs();
		const words = Client.countWords(active.combined);
		const needStrict = state.settings.executionMode === 'php-proxy' || state.settings.strictMinWords;
		if (words < Constants.MIN_INPUT_WORDS) {
			el.wordStats.textContent = `${words}/${Constants.MIN_INPUT_WORDS}w${needStrict ? ' min' : ''}`;
			el.wordStats.classList.toggle('warn', needStrict);
		} else {
			el.wordStats.textContent = `${words}w`;
			el.wordStats.classList.remove('warn');
		}

		update5W1H(active.combined);

		const sel = el.modelSelect.value || 'auto';
		const modelId = sel === 'auto' ? Constants.OPENROUTER_MODEL : sel.split(':').slice(1).join(':') || sel;
		const pricing = Constants.MODEL_PRICING[modelId] || Constants.MODEL_PRICING[Constants.OPENROUTER_MODEL];
		if (!active.combined) {
			el.costEst.textContent = `${pricing.label}`;
		} else {
			const userTok = Math.ceil(active.combined.length / 4);
			const estLang = el.langSelect.value === 'auto' ? state.settings.uiLang : el.langSelect.value;
			const overhead = Client.computePromptOverhead(state.promptOverhead, active.mode, estLang);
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
			const missingMain = active.mode === '90' && !active.main;
			const tooShort = needStrict && words < Constants.MIN_INPUT_WORDS;
			el.generateBtn.disabled = !active.combined || missingMain || tooShort;
		}
	}

	function renderTacInputs() {
		el.tacList.innerHTML = '';
		state.tacEntries.forEach((entry, idx) => {
			const num = Math.max(1, Math.min(99, parseInt(entry.num, 10) || (idx + 1)));
			entry.num = num;

			const wrap = document.createElement('div');
			wrap.className = 'tk-stack-sm';
			const head = document.createElement('div');
			head.className = 'tk-tac-head';

			const lbl = document.createElement('label');
			lbl.style.cssText = 'display:inline-flex;align-items:center;gap:4px;font-size:11.5px;color:var(--soft);';
			lbl.textContent = 'POV TAC-';
			const numIn = document.createElement('input');
			numIn.type = 'number';
			numIn.min = '1';
			numIn.max = '99';
			numIn.className = 'tk-tac-num';
			numIn.value = String(num);
			numIn.addEventListener('change', () => {
				const n = parseInt(numIn.value, 10);
				entry.num = Number.isFinite(n) && n >= 1 && n <= 99 ? n : num;
				numIn.value = String(entry.num);
				scheduleSaveDraft();
			});
			lbl.appendChild(numIn);
			head.appendChild(lbl);

			if (state.tacEntries.length > 1) {
				const rm = document.createElement('button');
				rm.type = 'button';
				rm.className = 'tk-btn tk-btn-sm tk-btn-danger';
				rm.textContent = tr('remove');
				rm.addEventListener('click', () => {
					state.tacEntries.splice(idx, 1);
					renderTacInputs();
					updateStats();
					scheduleSaveDraft();
				});
				head.appendChild(rm);
			}

			const ta = document.createElement('textarea');
			ta.className = 'tk-textarea tk-textarea-sm';
			ta.spellcheck = false;
			ta.value = entry.text;
			ta.placeholder = `POV TAC-${num}...`;
			ta.addEventListener('input', () => {
				entry.text = ta.value;
				updateStats();
				scheduleSaveDraft();
			});
			ta.addEventListener('keydown', (e) => {
				if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
					e.preventDefault();
					triggerGenerate();
				}
			});

			wrap.appendChild(head);
			wrap.appendChild(ta);
			el.tacList.appendChild(wrap);
		});
	}

	function setReportMode(mode) {
		state.reportMode = mode === '90' ? '90' : 'standard';
		el.modeSeg.querySelectorAll('button').forEach(b => {
			b.classList.toggle('on', b.dataset.mode === state.reportMode);
		});
		el.stdWrap.hidden = state.reportMode === '90';
		el.robWrap.hidden = state.reportMode !== '90';
		if (state.reportMode === '90') renderTacInputs();
		updateStats();
	}

	function getSectionTextByKey(sectionKey) {
		if (sectionKey === 'rs') return state.sections.rs || '';
		if (sectionKey === 'pc') return state.sections.pc || '';
		if (sectionKey === 'narrative') return state.sections.narrative || '';
		if (sectionKey.startsWith('tac-')) {
			const num = parseInt(sectionKey.slice(4), 10);
			return (state.sections.tacs || []).find(t => t.num === num)?.text || '';
		}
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
				syncEditedOutputsToState();
				startSectionRefine({
					sectionKey,
					sectionLabel,
					currentText: getSectionTextByKey(sectionKey),
					instruction: preset.instruction,
					originalNotes: getRawInputs().combined
				});
			});
			barEl.appendChild(btn);
		}
	}

	function applyTranslations() {
		el.tabEditor.textContent = tr('tabEditor');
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
		el.robMainInput.placeholder = tr('robMainPlaceholder');
		el.addTacBtn.textContent = tr('addTac');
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
		const filterMap = { all: 'filterAll', standard: 'filterStd', 90: 'filter90', incident: 'filterIncident', pinned: 'filterPinned' };
		el.histFilters.querySelectorAll('[data-filter]').forEach(btn => {
			btn.textContent = tr(filterMap[btn.dataset.filter] || 'filterAll');
		});
		el.uiLangLabel.textContent = tr('uiLangLabel');
		el.execModeLabel.textContent = tr('execMode');
		el.setExecMode.options[0].textContent = tr('execDirect');
		el.setExecMode.options[1].textContent = tr('execProxy');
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
		const tacs = Array.isArray(sections?.tacs) ? sections.tacs : [];
		const steps = [
			{ id: 'rs', label: 'RS', has: Boolean(sections?.rs) },
			{ id: 'pc', label: 'PC', has: Boolean(sections?.pc) },
			{ id: 'narrative', label: 'Narrative', has: Boolean(sections?.narrative) },
			...tacs.map(t => ({ id: `tac-${t.num}`, label: `TAC-${t.num}`, has: Boolean(t.text) }))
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
			pill.textContent = `${isDone ? '✓ ' : (isActive ? '● ' : '')}${step.label}`;
			el.stepper.appendChild(pill);
		});
	}

	function renderDiffPane() {
		const base = state.baselineSections || { rs: '', pc: '', narrative: '', tacs: [] };
		const next = state.sections || { rs: '', pc: '', narrative: '', tacs: [] };
		const pairs = [
			{ label: 'Reasonable Suspicion:', oldTxt: base.rs || '', newTxt: Parser.stripMarkdownBold(next.rs || '') },
			{ label: 'Probable Cause:', oldTxt: base.pc || '', newTxt: Parser.stripMarkdownBold(next.pc || '') },
			{ label: 'Narrative:', oldTxt: base.narrative || '', newTxt: Parser.stripMarkdownBold(next.narrative || '') }
		];
		const baseTacMap = new Map((base.tacs || []).map(t => [t.num, t.text]));
		for (const tac of (next.tacs || [])) {
			pairs.push({
				label: `POV TAC-${tac.num}:`,
				oldTxt: baseTacMap.get(tac.num) || '',
				newTxt: Parser.stripMarkdownBold(tac.text || '')
			});
		}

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
		if (truncated) el.truncatedBanner.textContent = `⚠ ${tr('truncatedWarn')}`;
	}

	function setFactAudit(audit) {
		if (!audit) {
			el.factGuardBanner.hidden = true;
			return;
		}
		el.factGuardBanner.hidden = false;
		if (audit.ok) {
			el.factGuardBanner.className = 'tk-alert ok';
			el.factGuardBanner.textContent = `✓ ${tr('factGuardOk')}`;
			return;
		}
		el.factGuardBanner.className = 'tk-alert warn';
		const lines = [];
		if (audit.missing?.length) lines.push(`⚠ ${tr('factGuardMissing')} ${audit.missing.map(m => m.value).join(', ')}`);
		if (audit.added?.length) lines.push(`⚠ ${tr('factGuardAdded')} ${audit.added.map(a => a.value).join(', ')}`);
		el.factGuardBanner.textContent = lines.join('\n');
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
		for (const [num, entry] of renderedCache.tacMap.entries()) {
			const md = Parser.htmlBoldToMd(entry.box);
			const cur = (state.sections.tacs || []).find(t => t.num === num);
			if (cur) cur.text = md;
			entry.text = md;
		}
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
			if (isStreaming && sections.narrative && !(sections.tacs && sections.tacs.length)) {
				el.outNar.scrollTop = el.outNar.scrollHeight;
			}
		}

		const tacs = Array.isArray(sections.tacs) ? sections.tacs : [];
		const nextNums = new Set(tacs.map(t => t.num));
		for (const [num, entry] of renderedCache.tacMap.entries()) {
			if (!nextNums.has(num)) {
				entry.card.remove();
				renderedCache.tacMap.delete(num);
			}
		}
		for (const tac of tacs) {
			let entry = renderedCache.tacMap.get(tac.num);
			if (!entry) {
				const card = document.createElement('div');
				card.dataset.tacCard = String(tac.num);
				const row = document.createElement('div');
				row.className = 'tk-row tk-between';
				row.style.marginBottom = '4px';
				const lbl = document.createElement('span');
				lbl.className = 'tk-muted';
				lbl.textContent = `POV TAC-${tac.num}`;

				const rightActs = document.createElement('div');
				rightActs.className = 'tk-row';
				const refineToggle = document.createElement('button');
				refineToggle.type = 'button';
				refineToggle.className = 'tk-btn tk-btn-xs';
				refineToggle.textContent = '↻';
				const cp = document.createElement('button');
				cp.type = 'button';
				cp.className = 'tk-btn tk-btn-xs';
				cp.textContent = 'copy';
				cp.addEventListener('click', () => {
					const cur = (state.sections.tacs || []).find(t => t.num === tac.num);
					if (cur) copySectionToClipboard(cur.text, cp);
				});
				rightActs.appendChild(refineToggle);
				rightActs.appendChild(cp);
				row.appendChild(lbl);
				row.appendChild(rightActs);

				const refineBar = document.createElement('div');
				refineBar.className = 'tk-refine-bar';
				refineBar.hidden = true;
				populateRefineBar(refineBar, `tac-${tac.num}`, `POV TAC-${tac.num}`);
				refineToggle.addEventListener('click', () => { refineBar.hidden = !refineBar.hidden; });

				const box = document.createElement('div');
				box.className = 'tk-output-box';
				box.setAttribute('contenteditable', editableVal);
				box.spellcheck = false;
				box.addEventListener('blur', () => {
					const md = Parser.htmlBoldToMd(box);
					const cur = (state.sections.tacs || []).find(t => t.num === tac.num);
					if (cur) { cur.text = md; entry.text = md; }
				});

				card.appendChild(row);
				card.appendChild(refineBar);
				card.appendChild(box);
				el.outTacList.appendChild(card);
				entry = { card, box, text: null };
				renderedCache.tacMap.set(tac.num, entry);
			}
			entry.box.setAttribute('contenteditable', editableVal);
			if (entry.text !== tac.text) {
				entry.text = tac.text;
				entry.box.innerHTML = tac.text ? Parser.mdToHtmlBold(tac.text) : '';
				if (isStreaming) entry.box.scrollTop = entry.box.scrollHeight;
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
			el.mdtDot.className = 'tk-dot';
			el.mdtText.className = 'sp-mdt-text';
			el.mdtText.textContent = 'Standalone mode (Copy / Discord MD)';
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
			el.mdtDot.className = 'tk-dot warn';
			el.mdtText.className = 'sp-mdt-text';
			el.mdtText.textContent = tr('popupReloadHint');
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
			el.mdtDot.className = 'tk-dot';
			el.mdtText.className = `sp-mdt-text ${status.isReadOnly ? '' : 'live'}`.trim();
			el.mdtText.textContent = `${idPart}${status.incidentTitle ? ` · ${status.incidentTitle}` : ''} (${modePart})`;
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
			el.mdtDot.className = 'tk-dot warn';
			el.mdtText.className = 'sp-mdt-text';
			el.mdtText.textContent = 'iMe MDT · Open an incident';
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
			el.suspectList.innerHTML = `<div class="tk-hint">${Parser.escHtml(tr('suspectsEmpty'))}</div>`;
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
		if (pulled.tacNotes?.length) {
			el.robMainInput.value = pulled.narrativeText;
			state.tacEntries = pulled.tacNotes.map(t => ({ num: t.num, text: t.text }));
			setReportMode('90');
		} else {
			el.stdInput.value = pulled.narrativeText;
			setReportMode('standard');
		}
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
		const active = getRawInputs();
		if (!active.combined) return;

		if (state.settings.executionMode === 'direct' && (!state.settings.apiKeys || !state.settings.apiKeys.length)) {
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
		const tacHints = Array.isArray(active.tacs) ? active.tacs : [];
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
				const partial = Parser.parseUnifiedToSections(streamedOutput, true, tacHints);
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
				const parsed = Parser.parseUnifiedToSections(finalRaw, false, tacHints);
				const hasValid = Parser.hasAnySection(parsed);
				const truncated = Boolean(msg.truncated);
				const usageSummary = Client.formatUsageText(finalModel, msg.usage, startTime);

				renderSectionsOutput(parsed, { isStreaming: false, parseFailed: !hasValid });
				el.actualCost.textContent = usageSummary;
				setTruncatedWarning(truncated);

				if (hasValid && FactGuard) {
					setFactAudit(FactGuard.auditReportFacts(active.combined, finalRaw));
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
			input: active.combined,
			reportMode: active.mode,
			mainInput: active.main,
			tacs: tacHints,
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
			const next = {
				...state.sections,
				tacs: Array.isArray(state.sections.tacs) ? state.sections.tacs.map(t => ({ ...t })) : []
			};
			if (sectionKey === 'rs') next.rs = mdText;
			else if (sectionKey === 'pc') next.pc = mdText;
			else if (sectionKey === 'narrative') next.narrative = mdText;
			else if (sectionKey.startsWith('tac-')) {
				const num = parseInt(sectionKey.slice(4), 10);
				const found = next.tacs.find(t => t.num === num);
				if (found) found.text = mdText;
			}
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
			if (state.histFilter === 'standard' && it.reportMode === '90') return false;
			if (state.histFilter === '90' && it.reportMode !== '90') return false;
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
			el.histList.innerHTML = `<div class="tk-hint">${Parser.escHtml(tr('emptyHistory'))}</div>`;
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
			meta.className = 'tk-muted';
			meta.textContent = `${item.pinned ? '★ ' : ''}${Number.isNaN(d.getTime()) ? '' : d.toLocaleString()}`;
			metaWrap.appendChild(meta);
			if (item.incidentId) {
				const tag = document.createElement('span');
				tag.className = 'tk-tag';
				tag.textContent = `#${item.incidentId}`;
				metaWrap.appendChild(tag);
			}
			if (item.reportMode === '90') {
				const tag = document.createElement('span');
				tag.className = 'tk-tag groq';
				tag.textContent = '90';
				metaWrap.appendChild(tag);
			}

			const acts = document.createElement('div');
			acts.className = 'tk-row';
			const isExp = state.expandedHistIds.has(item.id);
			const prevBtn = document.createElement('button');
			prevBtn.type = 'button';
			prevBtn.className = 'tk-btn tk-btn-xs';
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
			applyBtn.className = 'tk-btn tk-btn-xs tk-btn-primary';
			applyBtn.textContent = tr('applyMdt');
			applyBtn.disabled = !state.mdtStatus.hasEditor;
			applyBtn.addEventListener('click', () => {
				const parsed = Parser.parseUnifiedToSections(item.output, false);
				renderSectionsOutput(parsed, { isStreaming: false, parseFailed: !Parser.hasAnySection(parsed) });
				applySectionsToActiveMdt(parsed);
			});

			const pinBtn = document.createElement('button');
			pinBtn.type = 'button';
			pinBtn.className = 'tk-btn tk-btn-xs';
			pinBtn.textContent = item.pinned ? '★' : '☆';
			pinBtn.addEventListener('click', async () => {
				const res = await Client.sendBg({ type: 'TOGGLE_PIN_HISTORY', id: item.id });
				if (res?.ok && Array.isArray(res.history)) { state.history = res.history; renderHistory(); }
			});

			const delBtn = document.createElement('button');
			delBtn.type = 'button';
			delBtn.className = 'tk-btn tk-btn-xs tk-btn-danger';
			delBtn.textContent = '×';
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
		const is90 = item.reportMode === '90' || /\[MAIN SCENE \/ ROBBERY NOTES\]/i.test(rawIn);
		if (is90) {
			const mainM = rawIn.match(/\[MAIN SCENE \/ ROBBERY NOTES\]\s*([\s\S]*?)(?=\n\s*\[POV TAC-\d+ NOTES\]|$)/i);
			const tacMatches = [...rawIn.matchAll(/\[POV TAC-(\d+) NOTES\]\s*([\s\S]*?)(?=\n\s*\[POV TAC-\d+ NOTES\]|$)/gi)];
			el.robMainInput.value = mainM ? mainM[1].trim() : rawIn;
			state.tacEntries = tacMatches.length
				? tacMatches.map((m, idx) => ({ num: parseInt(m[1], 10) || (idx + 1), text: m[2].trim() }))
				: [{ num: 1, text: '' }];
			setReportMode('90');
		} else {
			el.stdInput.value = rawIn;
			setReportMode('standard');
		}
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
			el.keyList.innerHTML = `<div class="tk-hint">${Parser.escHtml(tr('noKeysYet'))}</div>`;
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
				hTag.textContent = `${health.ok ? '✓' : '✗'} ${health.message}`;
				left.appendChild(hTag);
			}

			const right = document.createElement('div');
			right.className = 'tk-row';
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
			rmBtn.className = 'tk-btn tk-btn-xs tk-btn-danger';
			rmBtn.textContent = '×';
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
			el.setExecMode.value = state.settings.executionMode || 'direct';
			el.setProxyUrl.value = state.settings.phpProxyUrl || '';
			el.proxyWrap.hidden = el.setExecMode.value !== 'php-proxy';
			state.draftKeys = [...(state.settings.apiKeys || [])];
			state.activeKeyId = state.settings.activeKeyId || (state.draftKeys.length ? Policy.keyFingerprint(state.draftKeys[(state.settings.keyIndex || 0) % state.draftKeys.length]) : '');
			el.setAutoJoin.checked = state.settings.autoJoinEditor !== false;
			el.setStreamEdit.checked = state.settings.streamEditToMdt !== false;
			el.setAutoFillSuspects.checked = state.settings.autoFillProcessedSuspects !== false;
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
			b.classList.toggle('on', b.dataset.uilang === state.settings.uiLang);
		});
		el.onboardBanner.hidden = !(
			state.settings.executionMode === 'direct' &&
			(!state.settings.apiKeys || !state.settings.apiKeys.length)
		);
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
		if (sync.reportMode === '90' && sync.mainInput) {
			el.robMainInput.value = sync.mainInput;
			if (Array.isArray(sync.tacs) && sync.tacs.length) {
				state.tacEntries = sync.tacs.map((t, i) => ({ num: t.num || (i + 1), text: t.text || '' }));
			}
			setReportMode('90');
		} else if (typeof sync.standardInput === 'string' && sync.standardInput) {
			el.stdInput.value = sync.standardInput;
			setReportMode('standard');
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

	document.querySelectorAll('.tk-tab-btn').forEach(btn => {
		btn.addEventListener('click', () => switchTab(btn.dataset.tab));
	});
	el.modeSeg.addEventListener('click', (e) => {
		const btn = e.target.closest('button[data-mode]');
		if (!btn || state.isGenerating) return;
		setReportMode(btn.dataset.mode);
		scheduleSaveDraft();
	});
	el.stdInput.addEventListener('input', () => { updateStats(); scheduleSaveDraft(); });
	el.robMainInput.addEventListener('input', () => { updateStats(); scheduleSaveDraft(); });
	for (const ta of [el.stdInput, el.robMainInput]) {
		ta.addEventListener('keydown', (e) => {
			if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
				e.preventDefault();
				triggerGenerate();
			}
		});
	}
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
	el.addTacBtn.addEventListener('click', () => {
		const maxN = state.tacEntries.reduce((m, t) => Math.max(m, Number(t.num) || 0), 0);
		state.tacEntries.push({ num: Math.min(99, maxN + 1), text: '' });
		renderTacInputs();
		updateStats();
		scheduleSaveDraft();
	});
	el.pullMdtBtn.addEventListener('click', handlePullFromMdt);
	el.presetIdBtn.addEventListener('click', () => {
		if (state.reportMode === '90') {
			el.robMainInput.value = Constants.PRESET_90_ID.main;
			state.tacEntries = Constants.PRESET_90_ID.tacs.map((t, i) => ({ num: i + 1, text: t }));
			renderTacInputs();
		} else {
			el.stdInput.value = Constants.PRESET_ID_USER;
		}
		setInputCollapsed(false);
		updateStats();
		scheduleSaveDraft();
	});
	el.presetEnBtn.addEventListener('click', () => {
		if (state.reportMode === '90') {
			el.robMainInput.value = Constants.PRESET_90_EN.main;
			state.tacEntries = Constants.PRESET_90_EN.tacs.map((t, i) => ({ num: i + 1, text: t }));
			renderTacInputs();
		} else {
			el.stdInput.value = Constants.PRESET_EN_USER;
		}
		setInputCollapsed(false);
		updateStats();
		scheduleSaveDraft();
	});
	el.clearInBtn.addEventListener('click', () => {
		if (state.reportMode === '90') {
			el.robMainInput.value = '';
			state.tacEntries = [{ num: 1, text: '' }, { num: 2, text: '' }, { num: 3, text: '' }];
			renderTacInputs();
		} else {
			el.stdInput.value = '';
		}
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
			if (bar) bar.hidden = !bar.hidden;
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
		el.histFilters.querySelectorAll('.tk-chip').forEach(c => c.classList.toggle('on', c === chip));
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
		el.uiLangSeg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.uilang === state.settings.uiLang));
		applyTranslations();
		renderKeyManager();
		renderHistory();
		Client.sendBg({ type: 'SAVE_SETTINGS', settings: { uiLang: state.settings.uiLang } });
	});
	el.setExecMode.addEventListener('change', () => {
		el.proxyWrap.hidden = el.setExecMode.value !== 'php-proxy';
		setSettingsDirty(true);
	});
	for (const inputEl of [
		el.setProxyUrl, el.setAutoJoin, el.setStreamEdit, el.setAutoFillSuspects, el.setAutoLeave, el.setStrictMin,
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
			executionMode: el.setExecMode.value,
			phpProxyUrl: el.setProxyUrl.value.trim(),
			apiKeys: state.draftKeys,
			activeKeyId: state.activeKeyId,
			autoJoinEditor: el.setAutoJoin.checked,
			streamEditToMdt: el.setStreamEdit.checked,
			autoFillProcessedSuspects: el.setAutoFillSuspects.checked,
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
		if (candidate.executionMode === 'php-proxy') {
			const granted = await Client.ensureHostPermissionIfProxy('php-proxy', candidate.phpProxyUrl);
			if (!granted) {
				el.settingsMsg.textContent = 'Host permission denied or invalid URL.';
				return;
			}
		}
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
			settings: { ...candidate, executionMode: 'direct' },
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

	el.testProxyBtn.addEventListener('click', async () => {
		const candidate = gatherSettingsForm();
		const granted = await Client.ensureHostPermissionIfProxy('php-proxy', candidate.phpProxyUrl);
		if (!granted) {
			el.settingsMsg.textContent = 'Host permission denied or invalid URL.';
			return;
		}
		el.settingsMsg.textContent = 'Testing PHP endpoint...';
		const res = await Client.sendBg({
			type: 'TEST_CONNECTION',
			settings: { ...candidate, executionMode: 'php-proxy' },
			testAll: false
		});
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
