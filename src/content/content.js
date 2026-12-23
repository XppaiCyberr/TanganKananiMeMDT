(function () {
	'use strict';

	if (window.__TK_CONTENT_LOADED__) return;
	window.__TK_CONTENT_LOADED__ = true;

	const Constants = globalThis.TKConstants;
	const Client = globalThis.TKClient;
	const Parser = globalThis.TKReportParser;
	const MdtDom = globalThis.TKMdtDom;
	const DrawerUI = globalThis.TKDrawerUI;

	let activePort = null;
	let activeStreamSession = null;
	let currentSettings = { ...Constants.DEFAULT_SETTINGS };
	let promptOverhead = null;
	let isBusy = false;
	let inlineBarRef = null;
	let drawer = null;
	let lastObservedUrl = '';
	const boundEditors = new WeakSet();
	let badgeTimer = null;
	let scanTimer = null;

	const tr = (key) => Client.t(currentSettings.uiLang, key);

	function hasProviderConfigured(settings = currentSettings) {
		if (settings.executionMode === 'php-proxy') {
			return Boolean(String(settings.phpProxyUrl || '').trim());
		}
		return Array.isArray(settings.apiKeys) && settings.apiKeys.length > 0;
	}

	function setInlineBusy(busy, stageLabel = '') {
		isBusy = busy;
		if (!inlineBarRef || !inlineBarRef.isConnected) return;
		const autoBtn = inlineBarRef.querySelector('[data-tk-action="auto"]');
		const dot = inlineBarRef.querySelector('.tk-mdt-dot');
		const undoBtn = inlineBarRef.querySelector('[data-tk-action="undo"]');
		const langSel = inlineBarRef.querySelector('[data-tk-action="lang"]');
		const badge = inlineBarRef.querySelector('[data-tk-role="badge"]');

		if (autoBtn) {
			autoBtn.disabled = false; // Allow 1-click Stop while generating
			autoBtn.classList.toggle('tk-mdt-btn-primary', !busy);
			autoBtn.classList.toggle('tk-mdt-btn-stop', busy);
			const lbl = autoBtn.querySelector('.tk-btn-label');
			if (lbl) lbl.textContent = busy ? tr('inlineStop') : tr('inlineAutoComplete');
		}
		if (langSel) langSel.disabled = busy;
		if (dot) {
			dot.classList.toggle('busy', busy);
			dot.classList.toggle('warn', !busy && !hasProviderConfigured());
		}
		if (undoBtn) {
			undoBtn.hidden = !MdtDom.hasUndoSnapshot();
			undoBtn.textContent = tr('inlineUndo');
		}
		if (badge && busy && stageLabel) {
			badge.textContent = stageLabel;
			badge.className = 'tk-mdt-badge busy';
		} else if (!busy) {
			scheduleBadgeRefresh(80);
		}
	}

	function setInlineStage(stageLabel) {
		if (!isBusy || !inlineBarRef?.isConnected) return;
		const badge = inlineBarRef.querySelector('[data-tk-role="badge"]');
		if (badge) {
			badge.textContent = stageLabel;
			badge.className = 'tk-mdt-badge busy';
		}
	}

	function flashAppliedFeedback() {
		if (inlineBarRef?.isConnected) {
			inlineBarRef.classList.add('tk-mdt-applied');
			setTimeout(() => inlineBarRef?.classList?.remove('tk-mdt-applied'), 1200);
		}
		const ctx = MdtDom.findActiveDescriptionCard();
		if (ctx?.containerEl?.isConnected) {
			ctx.containerEl.classList.add('tk-mdt-editor-flash');
			setTimeout(() => ctx.containerEl?.classList?.remove('tk-mdt-editor-flash'), 1200);
		}
	}

	function refreshInlineBarContext() {
		if (!inlineBarRef || !inlineBarRef.isConnected || isBusy) return;
		const badge = inlineBarRef.querySelector('[data-tk-role="badge"]');
		const dot = inlineBarRef.querySelector('.tk-mdt-dot');
		const undoBtn = inlineBarRef.querySelector('[data-tk-action="undo"]');
		const langSel = inlineBarRef.querySelector('[data-tk-action="lang"]');
		const panelBtn = inlineBarRef.querySelector('[data-tk-action="panel"]');
		const autoBtnLbl = inlineBarRef.querySelector('[data-tk-action="auto"] .tk-btn-label');

		if (undoBtn) {
			undoBtn.hidden = !MdtDom.hasUndoSnapshot();
			undoBtn.textContent = tr('inlineUndo');
		}
		if (langSel && langSel.value !== (currentSettings.lang || 'auto')) {
			langSel.value = currentSettings.lang || 'auto';
		}
		if (panelBtn) panelBtn.textContent = tr('inlinePanel');
		if (autoBtnLbl) autoBtnLbl.textContent = tr('inlineAutoComplete');

		const configured = hasProviderConfigured();
		if (dot) {
			dot.classList.remove('busy');
			dot.classList.toggle('warn', !configured);
		}
		if (!badge) return;

		if (!configured) {
			badge.textContent = `⚠ ${tr('inlineNeedKey')}`;
			badge.className = 'tk-mdt-badge warn';
			badge.dataset.tkAction = 'setup-key';
			return;
		}

		delete badge.dataset.tkAction;
		const ctx = MdtDom.findActiveDescriptionCard();
		if (!ctx?.editorEl) {
			badge.textContent = tr('ready');
			badge.className = 'tk-mdt-badge';
			return;
		}
		const rawText = String(ctx.editorEl.innerText || ctx.editorEl.textContent || '');
		const extracted = Parser.extractNarrativeNotes(rawText);
		const words = Client.countWords(
			[extracted.narrativeText, ...(extracted.tacNotes || []).map(t => t.text)].filter(Boolean).join(' ')
		);
		if (!words) {
			badge.textContent = tr('inlineEmpty');
			badge.className = 'tk-mdt-badge';
		} else if (extracted.tacNotes?.length) {
			badge.textContent = `90 · ${extracted.tacNotes.length} TAC · ${words}w`;
			badge.className = 'tk-mdt-badge ok';
		} else {
			badge.textContent = `${words}w · ${tr('ready')}`;
			badge.className = 'tk-mdt-badge ok';
		}
	}

	function scheduleBadgeRefresh(delayMs = 250) {
		if (badgeTimer) clearTimeout(badgeTimer);
		badgeTimer = setTimeout(() => {
			badgeTimer = null;
			refreshInlineBarContext();
		}, delayMs);
	}

	async function refreshSettings() {
		const res = await Client.sendBg({ type: 'GET_SETTINGS' });
		if (res?.ok && res.settings) {
			currentSettings = res.settings;
			if (res.promptOverhead) promptOverhead = res.promptOverhead;
			drawer?.applySettingsToUi(currentSettings, promptOverhead);
			refreshInlineBarContext();
		}
	}

	async function refreshHistory() {
		const res = await Client.sendBg({ type: 'GET_HISTORY' });
		if (res?.ok && Array.isArray(res.history)) {
			const ctx = MdtDom.findActiveDescriptionCard();
			drawer?.renderHistory(res.history, ctx?.incidentId || '');
		}
	}

	function deriveStreamStage(partial) {
		if (!partial) return 'Thinking...';
		if (partial.tacs?.length) {
			const last = partial.tacs[partial.tacs.length - 1];
			return `POV TAC-${last.num}...`;
		}
		if (partial.narrative) return 'Narrative...';
		if (partial.pc) return 'Probable Cause...';
		if (partial.rs) return 'Reasonable Suspicion...';
		return 'Thinking...';
	}

	async function applySectionsWithFeedback(sections, showSuccessToast = true, streamSession = null) {
		try {
			const res = streamSession
				? await streamSession.finish(sections)
				: await MdtDom.applySectionsToMdt(sections, currentSettings);
			drawer.setUndoVisible(res.canUndo);
			setInlineBusy(false);
			drawer.setStatus(tr('appliedMdt'), 'ok');
			flashAppliedFeedback();
			if (showSuccessToast) {
				drawer.showToast(
					tr('toastUpdated'),
					'ok',
					[
						{ label: tr('inlineUndo'), danger: true, onClick: () => handleUndoMdt() },
						{ label: tr('preview'), onClick: () => drawer.openDrawer('editor') }
					],
					8000
				);
			}
		} catch (err) {
			const msg = err?.message || String(err);
			drawer.setUndoVisible(MdtDom.hasUndoSnapshot());
			setInlineBusy(false);
			drawer.setStatus('apply error', 'err');
			drawer.showToast(`Gagal mengisi MDT: ${msg}`, 'err', [
				{ label: tr('inlinePanel'), onClick: () => drawer.openDrawer('editor') }
			]);
		}
	}

	async function handleUndoMdt() {
		try {
			await MdtDom.undoLastMdtEdit();
			drawer.setUndoVisible(false);
			setInlineBusy(false);
			drawer.setStatus(tr('undone'), 'ok');
			drawer.showToast(tr('toastUndone'), 'ok', [], 4000);
		} catch (err) {
			drawer.showToast(`Undo gagal: ${err?.message || err}`, 'err', [], 5000);
		}
	}

	function abortActiveGeneration() {
		if (activePort) {
			try { activePort.postMessage({ type: 'ABORT' }); } catch (_) {}
		}
	}

	function startGeneration(params, { fromInline = false } = {}) {
		if (isBusy) {
			abortActiveGeneration();
			return;
		}

		if (currentSettings.executionMode === 'direct' && (!currentSettings.apiKeys || !currentSettings.apiKeys.length)) {
			drawer.showToast(tr('toastNoKey'), 'err', [
				{ label: tr('toastSetupKey'), primary: true, onClick: () => { drawer.hideToast(); drawer.openDrawer('settings'); } }
			]);
			return;
		}
		if (currentSettings.executionMode === 'php-proxy' && !currentSettings.phpProxyUrl) {
			drawer.showToast(tr('toastNoProxy'), 'err', [
				{ label: tr('toastOpenSettings'), primary: true, onClick: () => { drawer.hideToast(); drawer.openDrawer('settings'); } }
			]);
			return;
		}

		const meta = MdtDom.findActiveDescriptionCard();
		const shouldStreamToMdt = Boolean(
			params.autoApply &&
			currentSettings.streamEditToMdt !== false &&
			meta
		);

		// Capture baseline MDT sections for Diff preview before editing
		MdtDom.readExistingSectionsFromPage()
			.then((baseline) => {
				if (baseline) drawer?.setBaselineSections(baseline);
			})
			.catch(() => {});

		if (activeStreamSession) {
			activeStreamSession.abort().catch(() => {});
			activeStreamSession = null;
		}
		const streamSession = shouldStreamToMdt
			? MdtDom.createStreamApplySession(currentSettings)
			: null;
		if (streamSession) {
			activeStreamSession = streamSession;
			streamSession.prepare()
				.then((info) => {
					if (!isTerminal && info?.canUndo) {
						drawer.setUndoVisible(true);
					}
				})
				.catch(() => {});
		}

		const startTime = performance.now();
		let isTerminal = false;
		let streamedOutput = '';
		setInlineBusy(true, streamSession ? 'Joining...' : 'Connecting...');
		drawer.setGenerating(true);
		drawer.setStatus(streamSession ? tr('streamingMdt') : tr('generating'), 'busy');
		drawer.setActualCost('');
		drawer.renderSectionsOutput({ rs: '', pc: '', narrative: '', tacs: [], raw: '' }, { isStreaming: true });

		if (fromInline) {
			drawer.showToast(
				streamSession ? tr('toastStreaming') : tr('toastGenerating'),
				'busy',
				[
					{ label: tr('stop'), danger: true, onClick: abortActiveGeneration },
					{ label: tr('inlinePanel'), onClick: () => drawer.openDrawer('editor') }
				]
			);
		}

		const port = chrome.runtime.connect({ name: 'tk-generate' });
		activePort = port;
		const tacHints = Array.isArray(params.tacs) ? params.tacs : [];
		let usedModel = params.model || currentSettings.model;

		const cleanup = () => {
			if (activePort === port) activePort = null;
			setInlineBusy(false);
			drawer.setGenerating(false);
			try { port.disconnect(); } catch (_) {}
		};

		port.onMessage.addListener(async (msg) => {
			if (!msg || typeof msg !== 'object') return;
			if (msg.type === 'ping') return;
			if (msg.type === 'meta') {
				if (msg.model) usedModel = msg.model;
				setInlineStage('Thinking...');
				return;
			}
			if (msg.type === 'retry') {
				const lbl = `Failover → ${msg.toProvider || 'backup'}...`;
				setInlineStage(lbl);
				drawer.setStatus(lbl, 'busy');
				return;
			}
			if (msg.type === 'reset') {
				streamedOutput = '';
				streamSession?.reset();
				const lbl = `Retry → ${msg.toProvider || 'backup'}...`;
				setInlineStage(lbl);
				drawer.setStatus(lbl, 'busy');
				drawer.renderSectionsOutput({ rs: '', pc: '', narrative: '', tacs: [], raw: '' }, { isStreaming: true });
				return;
			}
			if (msg.type === 'chunk') {
				if (isTerminal) return;
				if (msg.model) usedModel = msg.model;
				if (typeof msg.delta === 'string') {
					streamedOutput += msg.delta;
				} else if (typeof msg.fullOutput === 'string') {
					streamedOutput = msg.fullOutput;
				}
				const partial = Parser.parseUnifiedToSections(streamedOutput, true, tacHints);
				setInlineStage(deriveStreamStage(partial));
				drawer.renderSectionsOutput(partial, { isStreaming: true });
				streamSession?.push(partial);
				return;
			}
			if (msg.type === 'done') {
				isTerminal = true;
				if (activeStreamSession === streamSession) activeStreamSession = null;
				const finalModel = msg.model || usedModel;
				const finalRaw = typeof msg.fullOutput === 'string' ? msg.fullOutput : streamedOutput;
				const parsed = Parser.parseUnifiedToSections(finalRaw, false, tacHints);
				drawer.renderSectionsOutput(parsed, { isStreaming: false });
				drawer.setActualCost(Client.formatUsageText(finalModel, msg.usage, startTime));
				drawer.setStatus(params.autoApply ? tr('finalizingMdt') : tr('generated'), 'ok');
				refreshHistory();
				cleanup();

				if (streamSession) {
					await applySectionsWithFeedback(parsed, true, streamSession);
				} else if (params.autoApply) {
					await applySectionsWithFeedback(parsed, true);
				} else if (fromInline) {
					drawer.showToast(tr('toastDoneNoApply'), 'ok', [
						{ label: tr('applyMdt'), primary: true, onClick: () => applySectionsWithFeedback(parsed, true) },
						{ label: tr('preview'), onClick: () => drawer.openDrawer('editor') }
					], 10000);
				}
				return;
			}
			if (msg.type === 'aborted') {
				isTerminal = true;
				if (streamSession) {
					await streamSession.abort();
					if (activeStreamSession === streamSession) activeStreamSession = null;
				}
				cleanup();
				drawer.setUndoVisible(MdtDom.hasUndoSnapshot());
				drawer.setStatus(tr('stopped'), 'err');
				const abortActions = MdtDom.hasUndoSnapshot()
					? [{ label: tr('undoMdt'), danger: true, onClick: () => handleUndoMdt() }]
					: [];
				drawer.showToast(tr('toastStopped'), '', abortActions, 5000);
				return;
			}
			if (msg.type === 'error') {
				isTerminal = true;
				if (streamSession) {
					await streamSession.abort();
					if (activeStreamSession === streamSession) activeStreamSession = null;
				}
				cleanup();
				drawer.setUndoVisible(MdtDom.hasUndoSnapshot());
				const errText = msg.message || 'Unknown generation error.';
				drawer.setStatus('error', 'err');
				const errActions = [
					{ label: tr('tabSettings'), onClick: () => { drawer.hideToast(); drawer.openDrawer('settings'); } }
				];
				if (MdtDom.hasUndoSnapshot()) {
					errActions.unshift({ label: tr('undoMdt'), danger: true, onClick: () => handleUndoMdt() });
				}
				drawer.showToast(errText, 'err', errActions);
			}
		});

		port.onDisconnect.addListener(() => {
			if (activePort === port) {
				isTerminal = true;
				if (activeStreamSession === streamSession && streamSession) {
					streamSession.abort().catch(() => {});
					activeStreamSession = null;
				}
				activePort = null;
				setInlineBusy(false);
				drawer.setGenerating(false);
			}
		});

		port.postMessage({
			type: 'START',
			input: params.input,
			reportMode: params.reportMode || 'standard',
			mainInput: params.mainInput || '',
			tacs: tacHints,
			model: params.model || currentSettings.model,
			lang: params.lang || currentSettings.lang,
			incidentId: meta?.incidentId || '',
			incidentUrl: meta?.incidentUrl || window.location.href,
			incidentTitle: meta?.incidentTitle || ''
		});
	}

	async function handleInlineAutoComplete() {
		if (isBusy) {
			abortActiveGeneration();
			return;
		}
		const pulled = await MdtDom.readNarrativeFromPage();
		if (!pulled.found) {
			drawer.showToast(tr('toastNoEditor'), 'err', [], 4000);
			return;
		}

		if (pulled.existingSections) {
			drawer.setBaselineSections(pulled.existingSections);
		}

		if (!pulled.narrativeText) {
			drawer.openDrawer('editor');
			drawer.showToast(tr('toastEmptyNarrative'), 'busy', [], 5000);
			return;
		}

		const inlineLangSel = inlineBarRef?.querySelector('[data-tk-action="lang"]');
		const effectiveLang = inlineLangSel?.value || currentSettings.lang || 'auto';

		if (pulled.tacNotes && pulled.tacNotes.length > 0) {
			drawer.setCode90Inputs(pulled.narrativeText, pulled.tacNotes);
			startGeneration({
				input: [pulled.narrativeText, ...pulled.tacNotes.map(t => t.text)].join('\n\n'),
				reportMode: '90',
				mainInput: pulled.narrativeText,
				tacs: pulled.tacNotes,
				model: currentSettings.model,
				lang: effectiveLang,
				autoApply: true
			}, { fromInline: true });
			return;
		}

		drawer.setStandardInput(pulled.narrativeText);
		startGeneration({
			input: pulled.narrativeText,
			reportMode: 'standard',
			mainInput: pulled.narrativeText,
			tacs: [],
			model: currentSettings.model,
			lang: effectiveLang,
			autoApply: true
		}, { fromInline: true });
	}

	async function handlePullFromMdt() {
		const pulled = await MdtDom.readNarrativeFromPage();
		if (!pulled.found) {
			drawer.showToast(tr('toastNoEditor'), 'err', [], 4000);
			return;
		}
		if (pulled.existingSections) {
			drawer.setBaselineSections(pulled.existingSections);
		}
		if (!pulled.narrativeText) {
			drawer.showToast(tr('toastEmptyNarrative'), '', [], 3500);
			return;
		}
		if (pulled.tacNotes && pulled.tacNotes.length > 0) {
			drawer.setCode90Inputs(pulled.narrativeText, pulled.tacNotes);
		} else {
			drawer.setStandardInput(pulled.narrativeText);
		}
		drawer.setStatus(tr('pulledMdt'), 'ok');
	}

	function initDrawer() {
		drawer = DrawerUI.createDrawerController({
			onGenerate: (params) => startGeneration(params, { fromInline: false }),
			onAbort: abortActiveGeneration,
			onPullFromMdt: handlePullFromMdt,
			onApplyToMdt: (sections) => applySectionsWithFeedback(sections, true),
			onUndoMdt: handleUndoMdt,
			onOpenHistory: refreshHistory,
			onOpenSettings: refreshSettings,
			onClearHistory: async () => {
				await Client.sendBg({ type: 'CLEAR_HISTORY' });
				refreshHistory();
			},
			onDeleteHistoryItem: async (id) => {
				const res = await Client.sendBg({ type: 'DELETE_HISTORY_ITEM', id });
				if (res?.ok && Array.isArray(res.history)) {
					const ctx = MdtDom.findActiveDescriptionCard();
					drawer.renderHistory(res.history, ctx?.incidentId || '');
				}
			},
			onTogglePinHistory: async (id) => {
				const res = await Client.sendBg({ type: 'TOGGLE_PIN_HISTORY', id });
				if (res?.ok && Array.isArray(res.history)) {
					const ctx = MdtDom.findActiveDescriptionCard();
					drawer.renderHistory(res.history, ctx?.incidentId || '');
				}
			},
			onQuickSettingChange: async (partial) => {
				const res = await Client.sendBg({ type: 'SAVE_SETTINGS', settings: partial });
				if (res?.ok && res.settings) {
					currentSettings = res.settings;
					refreshInlineBarContext();
				}
			},
			onSaveSettings: async (formSettings, reply) => {
				const res = await Client.sendBg({ type: 'SAVE_SETTINGS', settings: formSettings });
				if (res?.ok && res.settings) {
					currentSettings = res.settings;
					if (res.promptOverhead) promptOverhead = res.promptOverhead;
					drawer.applySettingsToUi(currentSettings, promptOverhead);
					refreshInlineBarContext();
					reply(tr('settingsSaved'));
				} else {
					reply(res?.message || 'Save failed.');
				}
			},
			onTestConnection: async (formSettings, testAll, reply) => {
				const res = await Client.sendBg({
					type: 'TEST_CONNECTION',
					settings: formSettings,
					testAll: Boolean(testAll)
				});
				reply(res);
			},
			onSetKeyIndex: async (keyIndex, reply) => {
				const res = await Client.sendBg({ type: 'SET_KEY_INDEX', keyIndex });
				if (res?.ok && res.settings) {
					currentSettings = res.settings;
					drawer.applySettingsToUi(currentSettings, promptOverhead);
					reply?.(res.settings);
				}
			},
			onOpenOptions: () => Client.sendBg({ type: 'OPEN_OPTIONS' })
		});
	}

	function attachEditorWatcher(editorEl) {
		if (!editorEl || boundEditors.has(editorEl)) return;
		boundEditors.add(editorEl);
		editorEl.addEventListener('input', () => scheduleBadgeRefresh(300));
	}

	function injectInlineControls(force = false) {
		const href = window.location.href;
		if (!force && inlineBarRef?.isConnected && href === lastObservedUrl) {
			return;
		}

		const ctx = MdtDom.findActiveDescriptionCard();
		lastObservedUrl = href;
		if (!ctx || !ctx.card) return;

		attachEditorWatcher(ctx.editorEl);

		const anchorParent = ctx.wrapperEl?.parentElement || ctx.card;
		const existing = anchorParent.querySelector(':scope > .tk-mdt-inline-bar');
		if (existing) {
			inlineBarRef = existing;
			drawer?.setUndoVisible(MdtDom.hasUndoSnapshot());
			refreshInlineBarContext();
			return;
		}

		document.querySelectorAll('.tk-mdt-inline-bar').forEach(el => el.remove());

		const bar = document.createElement('div');
		bar.className = 'tk-mdt-inline-bar';

		const left = document.createElement('div');
		left.className = 'tk-mdt-inline-left';

		const brand = document.createElement('span');
		brand.className = 'tk-mdt-inline-brand';
		brand.innerHTML = '<span class="tk-mdt-dot"></span><span>Tangan Kanan XPP</span>';

		const badge = document.createElement('span');
		badge.className = 'tk-mdt-badge';
		badge.dataset.tkRole = 'badge';
		badge.textContent = tr('ready');
		badge.addEventListener('click', () => {
			if (badge.dataset.tkAction === 'setup-key') {
				drawer.openDrawer('settings');
			}
		});

		left.appendChild(brand);
		left.appendChild(badge);

		const actions = document.createElement('div');
		actions.className = 'tk-mdt-inline-actions';

		const langSel = document.createElement('select');
		langSel.className = 'tk-mdt-select';
		langSel.dataset.tkAction = 'lang';
		langSel.setAttribute('aria-label', 'Output Language');
		langSel.title = 'Bahasa output laporan (Auto / ID / EN)';
		langSel.innerHTML = '<option value="auto">Auto</option><option value="id">ID</option><option value="en">EN</option>';
		langSel.value = currentSettings.lang || 'auto';
		langSel.addEventListener('change', async () => {
			const res = await Client.sendBg({ type: 'SAVE_SETTINGS', settings: { lang: langSel.value } });
			if (res?.ok && res.settings) {
				currentSettings = res.settings;
				drawer?.applySettingsToUi(currentSettings, promptOverhead);
			}
		});

		const autoBtn = document.createElement('button');
		autoBtn.type = 'button';
		autoBtn.className = 'tk-mdt-btn tk-mdt-btn-primary';
		autoBtn.dataset.tkAction = 'auto';
		autoBtn.title = 'Auto-Complete MDT (Alt+Shift+A)';
		autoBtn.innerHTML = `<span class="tk-btn-label">${tr('inlineAutoComplete')}</span>`;
		autoBtn.addEventListener('click', handleInlineAutoComplete);

		const undoBtn = document.createElement('button');
		undoBtn.type = 'button';
		undoBtn.className = 'tk-mdt-btn tk-mdt-btn-undo';
		undoBtn.dataset.tkAction = 'undo';
		undoBtn.textContent = tr('inlineUndo');
		undoBtn.title = 'Kembalikan isi MDT sebelum auto-edit';
		undoBtn.hidden = !MdtDom.hasUndoSnapshot();
		undoBtn.addEventListener('click', handleUndoMdt);

		const panelBtn = document.createElement('button');
		panelBtn.type = 'button';
		panelBtn.className = 'tk-mdt-btn';
		panelBtn.dataset.tkAction = 'panel';
		panelBtn.textContent = tr('inlinePanel');
		panelBtn.title = 'Buka drawer Tangan Kanan XPP (Alt+Shift+K)';
		panelBtn.addEventListener('click', async () => {
			const opening = !drawer.isOpen();
			drawer.toggleDrawer();
			if (opening) {
				await refreshSettings();
				await refreshHistory();
			}
		});

		actions.appendChild(langSel);
		actions.appendChild(autoBtn);
		actions.appendChild(undoBtn);
		actions.appendChild(panelBtn);

		bar.appendChild(left);
		bar.appendChild(actions);

		if (ctx.wrapperEl && ctx.wrapperEl.parentElement === anchorParent) {
			anchorParent.insertBefore(bar, ctx.wrapperEl);
		} else if (ctx.headerRow && ctx.headerRow.parentElement === anchorParent) {
			ctx.headerRow.insertAdjacentElement('afterend', bar);
		} else {
			anchorParent.prepend(bar);
		}
		inlineBarRef = bar;
		drawer?.setUndoVisible(MdtDom.hasUndoSnapshot());
		refreshInlineBarContext();
	}

	function scheduleScan(force = false) {
		if (!force && inlineBarRef?.isConnected && window.location.href === lastObservedUrl) {
			return;
		}
		if (scanTimer) return;
		scanTimer = setTimeout(() => {
			scanTimer = null;
			injectInlineControls(force);
		}, force ? 40 : 180);
	}

	chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
		if (!msg || typeof msg !== 'object') return false;
		if (msg.type === 'POPUP_GET_STATUS') {
			const ctx = MdtDom.findActiveDescriptionCard();
			sendResponse({
				ok: true,
				hasEditor: Boolean(ctx),
				incidentId: ctx?.incidentId || '',
				incidentTitle: ctx?.incidentTitle || '',
				isReadOnly: ctx?.isReadOnly ?? null,
				isBusy
			});
			return false;
		}
		if (msg.type === 'POPUP_TOGGLE_DRAWER') {
			if (msg.tab) drawer.openDrawer(msg.tab);
			else drawer.toggleDrawer();
			if (drawer.isOpen()) {
				refreshSettings();
				refreshHistory();
			}
			sendResponse({ ok: true });
			return false;
		}
		if (msg.type === 'POPUP_AUTO_COMPLETE') {
			handleInlineAutoComplete();
			sendResponse({ ok: true });
			return false;
		}
		return false;
	});

	chrome.storage.onChanged.addListener((changes, areaName) => {
		if (areaName !== 'local') return;
		if (changes.tk_ext_settings?.newValue) {
			currentSettings = { ...Constants.DEFAULT_SETTINGS, ...changes.tk_ext_settings.newValue };
			drawer?.applySettingsToUi(currentSettings, promptOverhead);
			refreshInlineBarContext();
		}
		if (changes.tk_ext_history?.newValue) {
			const ctx = MdtDom.findActiveDescriptionCard();
			drawer?.renderHistory(changes.tk_ext_history.newValue, ctx?.incidentId || '');
		}
	});

	async function bootstrap() {
		initDrawer();
		await refreshSettings();
		await refreshHistory();
		injectInlineControls(true);

		const observer = new MutationObserver(() => scheduleScan(false));
		observer.observe(document.body || document.documentElement, {
			childList: true,
			subtree: true
		});

		const onRouteChange = () => {
			lastObservedUrl = '';
			drawer?.setUndoVisible(MdtDom.hasUndoSnapshot());
			scheduleScan(true);
		};
		window.addEventListener('popstate', onRouteChange);
		window.addEventListener('tk-mdt-route-change', onRouteChange);
	}

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', bootstrap);
	} else {
		bootstrap();
	}
})();
