(function () {
	'use strict';

	if (window.__TK_CONTENT_LOADED__) return;
	window.__TK_CONTENT_LOADED__ = true;

	const Constants = globalThis.TKConstants;
	const Client = globalThis.TKClient;
	const Parser = globalThis.TKReportParser;
	const FactGuard = globalThis.TKFactGuard;
	const MdtDom = globalThis.TKMdtDom;
	const ToastUI = globalThis.TKToastUI;

	let activePort = null;
	let activeStreamSession = null;
	let panelStreamSession = null;
	let currentSettings = {
		...Constants.DEFAULT_SETTINGS,
		hasApiKeys: false,
		hasPhpProxy: false,
		keyCount: 0,
		keys: []
	};
	let cachedHistory = [];
	let isBusy = false;
	let inlineBarRef = null;
	let toast = null;
	let lastObservedUrl = '';
	let lastWatchedEditorEl = null;
	let lastGenerateParams = null;
	let lastSyncSnapshot = null;
	const boundEditors = new WeakSet();
	let badgeTimer = null;
	let scanTimer = null;

	const tr = (key) => Client.t(currentSettings.uiLang, key);

	function openSidePanel(tab = 'editor', sync = lastSyncSnapshot) {
		if (!Client.isExtensionAlive()) {
			showInvalidatedToast();
			return;
		}
		// Fire synchronously inside user gesture without awaiting anything first
		try {
			chrome.runtime.sendMessage({ type: 'OPEN_SIDE_PANEL', tab, sync }, () => {
				void chrome.runtime.lastError;
			});
		} catch (_) {
			showInvalidatedToast();
		}
	}

	function broadcastSidePanelSync(sync) {
		lastSyncSnapshot = sync;
		if (!Client.isExtensionAlive()) return;
		Client.sendBg({ type: 'SYNC_SIDEPANEL_STATE', sync }).catch(() => {});
	}

	function showInvalidatedToast() {
		toast?.showToast(
			tr('toastExtInvalidated'),
			'err',
			[{ label: tr('toastRefreshTab'), primary: true, onClick: () => window.location.reload() }],
			0
		);
	}

	function hasProviderConfigured(settings = currentSettings) {
		if (settings.executionMode === 'php-proxy') {
			return Boolean(settings.hasPhpProxy);
		}
		return Boolean(settings.hasApiKeys || (Array.isArray(settings.keys) && settings.keys.length > 0));
	}

	function buildProcessedSuspectLinesFromPage(templateMeta = null) {
		const { criminals, loggedInOfficer } = MdtDom.readCriminalsFromPage();
		if (!criminals.length) return [];
		const officerLabel = Parser.formatProcessedByLabel(currentSettings.officerProfile, loggedInOfficer, templateMeta || {});
		return Parser.formatProcessedSuspectLines(criminals, officerLabel);
	}

	function attachAutoProcessedSuspects(sections, templateMeta = null) {
		if (!sections || currentSettings.autoFillProcessedSuspects === false) return sections;
		if (Array.isArray(sections.processedSuspects) && sections.processedSuspects.length) return sections;
		const lines = buildProcessedSuspectLinesFromPage(templateMeta);
		if (!lines.length) return sections;
		return { ...sections, processedSuspects: lines };
	}

	async function handleInlineFillSuspects() {
		if (isBusy) return;
		if (!Client.isExtensionAlive()) {
			showInvalidatedToast();
			return;
		}
		const { criminals, loggedInOfficer } = MdtDom.readCriminalsFromPage();
		if (!criminals.length) {
			toast.showToast(tr('toastNoCriminals'), 'err', [], 3500);
			return;
		}
		const pulled = await MdtDom.readNarrativeFromPage().catch(() => null);
		const officerLabel = Parser.formatProcessedByLabel(currentSettings.officerProfile, loggedInOfficer, pulled?.templateMeta || {});
		const lines = Parser.formatProcessedSuspectLines(criminals, officerLabel);
		try {
			const res = await MdtDom.applyProcessedSuspectsToMdt(lines, currentSettings);
			flashAppliedFeedback();
			refreshInlineBarContext();
			broadcastSidePanelSync({ canUndo: res.canUndo });
			const needsBadgeHint = officerLabel.startsWith('#XXX');
			const actions = [{ label: tr('inlineUndo'), danger: true, onClick: () => handleUndoMdt() }];
			if (needsBadgeHint) {
				actions.push({ label: tr('officerProfileTitle').split(' ')[0] + ' Profile', onClick: () => { toast.hideToast(); openSidePanel('settings'); } });
			}
			toast.showToast(`${tr('toastSuspectsFilled')} (${lines.length})`, 'ok', actions, 7000);
		} catch (err) {
			toast.showToast(`Gagal mengisi Processed Suspect: ${err?.message || err}`, 'err', [], 5000);
		}
	}

	function setInlineBusy(busy, stageLabel = '') {
		isBusy = busy;
		if (!inlineBarRef || !inlineBarRef.isConnected) return;
		const autoBtn = inlineBarRef.querySelector('[data-tk-action="auto"]');
		const suspectsBtn = inlineBarRef.querySelector('[data-tk-action="suspects"]');
		const dot = inlineBarRef.querySelector('.tk-mdt-dot');
		const undoBtn = inlineBarRef.querySelector('[data-tk-action="undo"]');
		const badge = inlineBarRef.querySelector('[data-tk-role="badge"]');

		if (autoBtn) {
			autoBtn.disabled = false;
			autoBtn.classList.toggle('tk-mdt-btn-primary', !busy);
			autoBtn.classList.toggle('tk-mdt-btn-stop', busy);
			const lbl = autoBtn.querySelector('.tk-btn-label');
			if (lbl) lbl.textContent = busy ? tr('inlineStop') : tr('inlineAutoComplete');
		}
		if (suspectsBtn) suspectsBtn.disabled = busy;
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
		const suspectsBtn = inlineBarRef.querySelector('[data-tk-action="suspects"]');
		const undoBtn = inlineBarRef.querySelector('[data-tk-action="undo"]');
		const panelBtn = inlineBarRef.querySelector('[data-tk-action="panel"]');
		const autoBtnLbl = inlineBarRef.querySelector('[data-tk-action="auto"] .tk-btn-label');

		if (suspectsBtn) {
			const { criminals } = MdtDom.readCriminalsFromPage();
			suspectsBtn.hidden = criminals.length === 0;
			suspectsBtn.textContent = `${tr('inlineSuspects')} (${criminals.length})`;
		}
		if (undoBtn) {
			undoBtn.hidden = !MdtDom.hasUndoSnapshot();
			undoBtn.textContent = tr('inlineUndo');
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
		attachEditorWatcher(ctx.editorEl);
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
		if (!Client.isExtensionAlive()) return;
		const res = await Client.sendBg({ type: 'GET_SETTINGS' });
		if (res?.invalidated) {
			showInvalidatedToast();
			return;
		}
		if (res?.ok && res.settings) {
			currentSettings = res.settings;
			refreshInlineBarContext();
		}
	}

	async function refreshHistory() {
		if (!Client.isExtensionAlive()) return;
		const res = await Client.sendBg({ type: 'GET_HISTORY' });
		if (res?.ok && Array.isArray(res.history)) {
			cachedHistory = res.history;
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

	async function copyDiscordMarkdownFromSections(sections) {
		const md = Parser.buildFullReportPlain(sections, true);
		if (!md) return;
		await navigator.clipboard?.writeText(md).catch(() => {});
		toast.showToast(tr('copied'), 'ok', [], 2000);
	}

	async function applySectionsWithFeedback(sections, { showSuccessToast = true, streamSession = null, usageSummary = '', truncated = false, templateMeta = null } = {}) {
		if (!Parser.hasAnySection(sections)) {
			if (streamSession) await streamSession.abort().catch(() => {});
			setInlineBusy(false);
			toast.showToast(
				tr('toastParseFailed'),
				'err',
				[
					{ label: tr('toastViewRaw'), primary: true, onClick: () => { toast.hideToast(); openSidePanel('editor'); } },
					...(lastGenerateParams ? [{ label: tr('toastRetry'), onClick: () => { toast.hideToast(); startInlineGeneration(lastGenerateParams); } }] : [])
				]
			);
			return;
		}

		try {
			const finalPayload = attachAutoProcessedSuspects(sections, templateMeta);
			const res = streamSession
				? await streamSession.finish(finalPayload)
				: await MdtDom.applySectionsToMdt(finalPayload, currentSettings);

			if (!res?.ok) {
				setInlineBusy(false);
				toast.showToast(tr('toastParseFailed'), 'err', [
					{ label: tr('toastViewRaw'), primary: true, onClick: () => { toast.hideToast(); openSidePanel('editor'); } }
				]);
				return;
			}

			setInlineBusy(false);
			flashAppliedFeedback();
			broadcastSidePanelSync({
				...(lastSyncSnapshot || {}),
				sections,
				isStreaming: false,
				parseFailed: false,
				usageSummary,
				truncated,
				canUndo: res.canUndo,
				statusText: truncated ? tr('truncatedPill') : tr('appliedMdt'),
				statusKind: truncated ? 'busy' : 'ok'
			});

			if (showSuccessToast) {
				const baseMsg = truncated ? tr('toastTruncated') : tr('toastUpdated');
				const toastText = usageSummary ? `${baseMsg} (${usageSummary})` : baseMsg;
				toast.showToast(
					toastText,
					truncated ? 'busy' : 'ok',
					[
						{ label: tr('inlineUndo'), danger: true, onClick: () => handleUndoMdt() },
						{ label: tr('copyDiscord'), onClick: () => copyDiscordMarkdownFromSections(sections) },
						{ label: tr('inlinePanel'), onClick: () => openSidePanel('editor') }
					],
					9000
				);
			}
		} catch (err) {
			const msg = err?.message || String(err);
			setInlineBusy(false);
			toast.showToast(`Gagal mengisi MDT: ${msg}`, 'err', [
				{ label: tr('inlinePanel'), onClick: () => openSidePanel('editor') }
			]);
		}
	}

	async function handleUndoMdt() {
		try {
			await MdtDom.undoLastMdtEdit();
			setInlineBusy(false);
			toast.showToast(tr('toastUndone'), 'ok', [], 4000);
			broadcastSidePanelSync({ canUndo: false, statusText: tr('undone'), statusKind: 'ok' });
		} catch (err) {
			toast.showToast(`Undo gagal: ${err?.message || err}`, 'err', [], 5000);
		}
	}

	function abortActiveGeneration() {
		if (activePort) {
			try { activePort.postMessage({ type: 'ABORT' }); } catch (_) {}
		}
	}

	function startInlineGeneration(params) {
		if (isBusy) {
			abortActiveGeneration();
			return;
		}
		if (!Client.isExtensionAlive()) {
			showInvalidatedToast();
			return;
		}
		if (currentSettings.executionMode === 'direct' && !hasProviderConfigured()) {
			toast.showToast(tr('toastNoKey'), 'err', [
				{ label: tr('toastSetupKey'), primary: true, onClick: () => { toast.hideToast(); openSidePanel('settings'); } }
			]);
			return;
		}
		if (currentSettings.executionMode === 'php-proxy' && !currentSettings.hasPhpProxy) {
			toast.showToast(tr('toastNoProxy'), 'err', [
				{ label: tr('toastOpenSettings'), primary: true, onClick: () => { toast.hideToast(); openSidePanel('settings'); } }
			]);
			return;
		}

		let port;
		try {
			port = chrome.runtime.connect({ name: 'tk-generate' });
		} catch (_) {
			showInvalidatedToast();
			return;
		}

		lastGenerateParams = { ...params };
		const meta = MdtDom.findActiveDescriptionCard();
		const shouldStreamToMdt = Boolean(currentSettings.streamEditToMdt !== false && meta);

		if (activeStreamSession) {
			activeStreamSession.abort().catch(() => {});
			activeStreamSession = null;
		}
		const streamSession = shouldStreamToMdt
			? MdtDom.createStreamApplySession(currentSettings)
			: null;
		if (streamSession) {
			activeStreamSession = streamSession;
			streamSession.prepare().catch(() => {});
		}

		const startTime = performance.now();
		let isTerminal = false;
		let streamedOutput = '';
		setInlineBusy(true, streamSession ? 'Joining...' : 'Connecting...');

		broadcastSidePanelSync({
			reportMode: params.reportMode,
			standardInput: params.reportMode === 'standard' ? params.mainInput : '',
			mainInput: params.reportMode === '90' ? params.mainInput : '',
			tacs: params.tacs || [],
			baselineSections: params.baselineSections || null,
			sections: { rs: '', pc: '', narrative: '', tacs: [], raw: '' },
			isStreaming: true,
			parseFailed: false,
			usageSummary: '',
			truncated: false,
			factAudit: null,
			statusText: streamSession ? tr('streamingMdt') : tr('generating'),
			statusKind: 'busy'
		});

		toast.showToast(
			streamSession ? tr('toastStreaming') : tr('toastGenerating'),
			'busy',
			[
				{ label: tr('stop'), danger: true, onClick: abortActiveGeneration },
				{ label: tr('inlinePanel'), onClick: () => openSidePanel('editor') }
			]
		);

		activePort = port;
		const tacHints = Array.isArray(params.tacs) ? params.tacs : [];
		let usedModel = params.model || currentSettings.model;

		const cleanup = () => {
			if (activePort === port) activePort = null;
			setInlineBusy(false);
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
				setInlineStage('Thinking...');
				return;
			}
			if (msg.type === 'retry') {
				setInlineStage(`Failover → ${msg.toProvider || 'backup'}...`);
				return;
			}
			if (msg.type === 'reset') {
				streamedOutput = '';
				streamSession?.reset();
				setInlineStage(`Retry → ${msg.toProvider || 'backup'}...`);
				return;
			}
			if (msg.type === 'chunk') {
				if (isTerminal) return;
				if (msg.model) usedModel = msg.model;
				if (typeof msg.delta === 'string') streamedOutput += msg.delta;
				else if (typeof msg.fullOutput === 'string') streamedOutput = msg.fullOutput;
				const partial = Parser.parseUnifiedToSections(streamedOutput, true, tacHints);
				setInlineStage(deriveStreamStage(partial));
				if (Parser.hasAnySection(partial)) {
					streamSession?.push(partial);
				}
				return;
			}
			if (msg.type === 'done') {
				isTerminal = true;
				if (activeStreamSession === streamSession) activeStreamSession = null;
				const finalModel = msg.model || usedModel;
				const finalRaw = typeof msg.fullOutput === 'string' ? msg.fullOutput : streamedOutput;
				const parsed = Parser.parseUnifiedToSections(finalRaw, false, tacHints);
				const hasValid = Parser.hasAnySection(parsed);
				const truncated = Boolean(msg.truncated);
				const usageSummary = Client.formatUsageText(finalModel, msg.usage, startTime);
				const factAudit = hasValid && FactGuard ? FactGuard.auditReportFacts(params.input || '', finalRaw) : null;

				broadcastSidePanelSync({
					...(lastSyncSnapshot || {}),
					sections: parsed,
					isStreaming: false,
					parseFailed: !hasValid,
					usageSummary,
					truncated,
					factAudit,
					statusText: !hasValid ? tr('parseError') : (truncated ? tr('truncatedPill') : tr('finalizingMdt')),
					statusKind: !hasValid ? 'err' : (truncated ? 'busy' : 'ok')
				});

				refreshHistory();
				cleanup();

				if (!hasValid) {
					if (streamSession) await streamSession.abort().catch(() => {});
					toast.showToast(
						tr('toastParseFailed'),
						'err',
						[
							{ label: tr('toastViewRaw'), primary: true, onClick: () => { toast.hideToast(); openSidePanel('editor'); } },
							{ label: tr('toastRetry'), onClick: () => { toast.hideToast(); startInlineGeneration(params); } }
						]
					);
					return;
				}

				await applySectionsWithFeedback(parsed, {
					showSuccessToast: true,
					streamSession,
					usageSummary,
					truncated,
					templateMeta: params.templateMeta || null
				});
				return;
			}
			if (msg.type === 'aborted') {
				isTerminal = true;
				if (streamSession) {
					await streamSession.abort();
					if (activeStreamSession === streamSession) activeStreamSession = null;
				}
				cleanup();
				const abortActions = MdtDom.hasUndoSnapshot()
					? [{ label: tr('undoMdt'), danger: true, onClick: () => handleUndoMdt() }]
					: [];
				toast.showToast(tr('toastStopped'), '', abortActions, 5000);
				return;
			}
			if (msg.type === 'error') {
				isTerminal = true;
				if (streamSession) {
					await streamSession.abort();
					if (activeStreamSession === streamSession) activeStreamSession = null;
				}
				cleanup();
				const errActions = [
					{ label: tr('tabSettings'), onClick: () => { toast.hideToast(); openSidePanel('settings'); } }
				];
				if (MdtDom.hasUndoSnapshot()) {
					errActions.unshift({ label: tr('undoMdt'), danger: true, onClick: () => handleUndoMdt() });
				}
				toast.showToast(msg.message || 'Unknown generation error.', 'err', errActions);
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
			}
		});

		try {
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
				incidentTitle: meta?.incidentTitle || '',
				templateMeta: params.templateMeta || null
			});
		} catch (_) {
			cleanup();
			if (streamSession) streamSession.abort().catch(() => {});
			showInvalidatedToast();
		}
	}

	function normalizeCompareText(s) {
		return Parser.stripMarkdownBold(String(s || '')).toLowerCase().replace(/\s+/g, ' ').trim();
	}

	function findMatchingOriginalNotes(pulledNarrative, incidentId) {
		const normPulled = normalizeCompareText(pulledNarrative);
		if (!normPulled || normPulled.length < 30) return null;
		const matchingHist = cachedHistory.find((item) => {
			if (incidentId && item.incidentId && item.incidentId !== incidentId) return false;
			const parsedOut = Parser.parseUnifiedToSections(item.output || '', false);
			const normOutNar = normalizeCompareText(parsedOut.narrative || '');
			return normOutNar && normOutNar === normPulled && normalizeCompareText(item.input || '') !== normPulled;
		});
		if (!matchingHist) return null;
		return {
			reportMode: matchingHist.reportMode === '90' ? '90' : 'standard',
			rawInput: matchingHist.input || ''
		};
	}

	function launchInlineWithPulled(pulled, effectiveLang) {
		if (pulled.tacNotes && pulled.tacNotes.length > 0) {
			startInlineGeneration({
				input: [pulled.narrativeText, ...pulled.tacNotes.map(t => t.text)].join('\n\n'),
				reportMode: '90',
				mainInput: pulled.narrativeText,
				tacs: pulled.tacNotes,
				model: currentSettings.model,
				lang: effectiveLang,
				baselineSections: pulled.existingSections || null,
				templateMeta: pulled.templateMeta || null
			});
			return;
		}
		startInlineGeneration({
			input: pulled.narrativeText,
			reportMode: 'standard',
			mainInput: pulled.narrativeText,
			tacs: [],
			model: currentSettings.model,
			lang: effectiveLang,
			baselineSections: pulled.existingSections || null,
			templateMeta: pulled.templateMeta || null
		});
	}

	async function handleInlineAutoComplete() {
		if (isBusy) {
			abortActiveGeneration();
			return;
		}
		if (!Client.isExtensionAlive()) {
			showInvalidatedToast();
			return;
		}

		const pulled = await MdtDom.readNarrativeFromPage();
		if (!pulled.found) {
			toast.showToast(tr('toastNoEditor'), 'err', [], 4000);
			return;
		}

		if (!pulled.narrativeText) {
			toast.showToast(tr('toastEmptyNarrative'), 'busy', [
				{ label: tr('inlinePanel'), primary: true, onClick: () => { toast.hideToast(); openSidePanel('editor'); } }
			], 6000);
			return;
		}

		const effectiveLang = currentSettings.lang || 'auto';

		const priorOriginal = findMatchingOriginalNotes(pulled.narrativeText, pulled.incidentId);
		if (priorOriginal) {
			toast.showToast(
				tr('toastAlreadyFormatted'),
				'busy',
				[
					{
						label: tr('toastUseOriginal'),
						primary: true,
						onClick: () => {
							toast.hideToast();
							if (priorOriginal.reportMode === '90') {
								const rawIn = priorOriginal.rawInput;
								const mainM = rawIn.match(/\[MAIN SCENE \/ ROBBERY NOTES\]\s*([\s\S]*?)(?=\n\s*\[POV TAC-\d+ NOTES\]|$)/i);
								const tacMatches = [...rawIn.matchAll(/\[POV TAC-(\d+) NOTES\]\s*([\s\S]*?)(?=\n\s*\[POV TAC-\d+ NOTES\]|$)/gi)];
								const mainTxt = mainM ? mainM[1].trim() : rawIn;
								const tacNotes = tacMatches.map((m, idx) => ({ num: parseInt(m[1], 10) || (idx + 1), text: m[2].trim() }));
								launchInlineWithPulled({ ...pulled, narrativeText: mainTxt, tacNotes }, effectiveLang);
							} else {
								launchInlineWithPulled({ ...pulled, narrativeText: priorOriginal.rawInput, tacNotes: [] }, effectiveLang);
							}
						}
					},
					{
						label: tr('toastUseCurrent'),
						onClick: () => {
							toast.hideToast();
							launchInlineWithPulled(pulled, effectiveLang);
						}
					}
				],
				12000
			);
			return;
		}

		launchInlineWithPulled(pulled, effectiveLang);
	}

	function attachEditorWatcher(editorEl) {
		if (!editorEl) return;
		lastWatchedEditorEl = editorEl;
		if (boundEditors.has(editorEl)) return;
		boundEditors.add(editorEl);
		editorEl.addEventListener('input', () => scheduleBadgeRefresh(300));
	}

	function injectInlineControls(force = false) {
		const href = window.location.href;
		if (!force && inlineBarRef?.isConnected && href === lastObservedUrl) {
			const localEditor = inlineBarRef.parentElement?.querySelector('.ql-editor');
			if (localEditor && localEditor !== lastWatchedEditorEl) {
				attachEditorWatcher(localEditor);
				scheduleBadgeRefresh(100);
			}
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
				openSidePanel('settings');
			}
		});

		left.appendChild(brand);
		left.appendChild(badge);

		const actions = document.createElement('div');
		actions.className = 'tk-mdt-inline-actions';

		const autoBtn = document.createElement('button');
		autoBtn.type = 'button';
		autoBtn.className = 'tk-mdt-btn tk-mdt-btn-primary';
		autoBtn.dataset.tkAction = 'auto';
		autoBtn.title = 'Auto-Complete MDT (Alt+Shift+A)';
		autoBtn.innerHTML = `<span class="tk-btn-label">${tr('inlineAutoComplete')}</span>`;
		autoBtn.addEventListener('click', handleInlineAutoComplete);

		const suspectsBtn = document.createElement('button');
		suspectsBtn.type = 'button';
		suspectsBtn.className = 'tk-mdt-btn';
		suspectsBtn.dataset.tkAction = 'suspects';
		suspectsBtn.textContent = tr('inlineSuspects');
		suspectsBtn.title = 'Baca daftar Criminals lalu isi Processed Suspect di MDT';
		suspectsBtn.hidden = true;
		suspectsBtn.addEventListener('click', handleInlineFillSuspects);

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
		panelBtn.title = 'Buka Sidebar Tangan Kanan XPP (Alt+Shift+K)';
		panelBtn.addEventListener('click', () => openSidePanel('editor'));

		actions.appendChild(autoBtn);
		actions.appendChild(suspectsBtn);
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
		refreshInlineBarContext();
	}

	let lastSuspectsCheckAt = 0;

	function scheduleScan(force = false) {
		if (!force && inlineBarRef?.isConnected && window.location.href === lastObservedUrl) {
			const localEditor = inlineBarRef.parentElement?.querySelector('.ql-editor');
			const editorChanged = Boolean(localEditor && localEditor !== lastWatchedEditorEl);
			const now = Date.now();
			let suspectsChanged = false;
			if (!editorChanged && now - lastSuspectsCheckAt >= 600) {
				lastSuspectsCheckAt = now;
				const suspectsBtn = inlineBarRef.querySelector('[data-tk-action="suspects"]');
				if (suspectsBtn) {
					const crimCount = MdtDom.readCriminalsFromPage().criminals.length;
					const expectedHidden = crimCount === 0;
					suspectsChanged = suspectsBtn.hidden !== expectedHidden || (!expectedHidden && !suspectsBtn.textContent.includes(`(${crimCount})`));
				}
			}
			if (!editorChanged && !suspectsChanged) {
				return;
			}
		}
		if (scanTimer) return;
		scanTimer = setTimeout(() => {
			scanTimer = null;
			injectInlineControls(force);
		}, force ? 40 : 200);
	}

	// Side Panel <-> MDT Content Script RPC bridge
	chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
		if (!msg || typeof msg !== 'object') return false;

		if (msg.type === 'MDT_GET_STATUS' || msg.type === 'POPUP_GET_STATUS') {
			const ctx = MdtDom.findActiveDescriptionCard();
			sendResponse({
				ok: true,
				hasEditor: Boolean(ctx),
				incidentId: ctx?.incidentId || '',
				incidentTitle: ctx?.incidentTitle || '',
				incidentUrl: ctx?.incidentUrl || window.location.href,
				isReadOnly: ctx?.isReadOnly ?? null,
				hasUndo: MdtDom.hasUndoSnapshot(),
				isBusy
			});
			return false;
		}

		if (msg.type === 'POPUP_AUTO_COMPLETE') {
			handleInlineAutoComplete();
			sendResponse({ ok: true });
			return false;
		}

		if (msg.type === 'MDT_PULL_NARRATIVE') {
			MdtDom.readNarrativeFromPage()
				.then((res) => sendResponse({ ok: true, ...res }))
				.catch((err) => sendResponse({ ok: false, found: false, message: err?.message || String(err) }));
			return true;
		}

		if (msg.type === 'MDT_READ_CRIMINALS') {
			MdtDom.readNarrativeFromPage()
				.catch(() => null)
				.then((pulled) => {
					const data = MdtDom.readCriminalsFromPage();
					const defaultProcessedBy = Parser.formatProcessedByLabel(
						currentSettings.officerProfile,
						data.loggedInOfficer,
						pulled?.templateMeta || {}
					);
					sendResponse({ ok: true, ...data, defaultProcessedBy });
				});
			return true;
		}

		if (msg.type === 'MDT_APPLY_SUSPECTS') {
			MdtDom.applyProcessedSuspectsToMdt(msg.lines, currentSettings)
				.then((res) => {
					flashAppliedFeedback();
					refreshInlineBarContext();
					sendResponse({ ok: true, count: res.count, canUndo: res.canUndo });
				})
				.catch((err) => sendResponse({ ok: false, message: err?.message || String(err) }));
			return true;
		}

		if (msg.type === 'MDT_APPLY_SECTIONS') {
			const payload = attachAutoProcessedSuspects(msg.sections, msg.templateMeta || null);
			MdtDom.applySectionsToMdt(payload, currentSettings)
				.then((res) => {
					flashAppliedFeedback();
					refreshInlineBarContext();
					sendResponse({ ok: true, canUndo: res.canUndo });
				})
				.catch((err) => sendResponse({ ok: false, message: err?.message || String(err) }));
			return true;
		}

		if (msg.type === 'MDT_UNDO') {
			MdtDom.undoLastMdtEdit()
				.then(() => {
					refreshInlineBarContext();
					sendResponse({ ok: true });
				})
				.catch((err) => sendResponse({ ok: false, message: err?.message || String(err) }));
			return true;
		}

		if (msg.type === 'MDT_STREAM_BEGIN') {
			(async () => {
				try {
					if (panelStreamSession) {
						await panelStreamSession.abort().catch(() => {});
					}
					panelStreamSession = MdtDom.createStreamApplySession(currentSettings);
					const info = await panelStreamSession.prepare();
					refreshInlineBarContext();
					sendResponse({ ok: true, canUndo: Boolean(info?.canUndo) });
				} catch (err) {
					sendResponse({ ok: false, message: err?.message || String(err) });
				}
			})();
			return true;
		}

		if (msg.type === 'MDT_STREAM_PUSH') {
			if (panelStreamSession && msg.sections) {
				panelStreamSession.push(msg.sections);
			}
			sendResponse({ ok: true });
			return false;
		}

		if (msg.type === 'MDT_STREAM_RESET') {
			panelStreamSession?.reset();
			sendResponse({ ok: true });
			return false;
		}

		if (msg.type === 'MDT_STREAM_FINISH') {
			(async () => {
				try {
					const session = panelStreamSession;
					panelStreamSession = null;
					const payload = attachAutoProcessedSuspects(msg.sections, msg.templateMeta || null);
					const res = session
						? await session.finish(payload)
						: await MdtDom.applySectionsToMdt(payload, currentSettings);
					if (res?.ok) {
						flashAppliedFeedback();
					}
					refreshInlineBarContext();
					sendResponse(res || { ok: false, message: 'Empty response.' });
				} catch (err) {
					sendResponse({ ok: false, message: err?.message || String(err) });
				}
			})();
			return true;
		}

		if (msg.type === 'MDT_STREAM_ABORT') {
			(async () => {
				if (panelStreamSession) {
					await panelStreamSession.abort().catch(() => {});
					panelStreamSession = null;
				}
				refreshInlineBarContext();
				sendResponse({ ok: true });
			})();
			return true;
		}

		return false;
	});

	chrome.storage.onChanged.addListener((changes, areaName) => {
		if (areaName !== 'local') return;
		if (changes.tk_ext_settings || changes.tk_ext_key_state) {
			refreshSettings();
		}
		if (changes.tk_ext_history?.newValue) {
			cachedHistory = changes.tk_ext_history.newValue;
		}
	});

	async function bootstrap() {
		toast = ToastUI.createToastController();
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
			lastWatchedEditorEl = null;
			scheduleScan(true);
			if (Client.isExtensionAlive()) {
				chrome.runtime.sendMessage({ type: 'MDT_ROUTE_CHANGED' }).catch(() => {});
			}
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
