(function (root, factory) {
	const parser = typeof module === 'object' && module.exports && typeof require === 'function'
		? require('../shared/report-parser.js')
		: root.TKReportParser;
	const api = factory(parser);
	if (typeof module === 'object' && module.exports) {
		module.exports = api;
	}
	root.TKMdtDom = api;
})(typeof globalThis !== 'undefined' ? globalThis : self, function (Parser) {
	'use strict';

	const REQ_EVENT = 'tk-mdt-bridge-req';
	const RES_EVENT = 'tk-mdt-bridge-res';
	const MAX_UNDO_INCIDENTS = 20;

	const undoSnapshots = new Map();

	function normalizeIncidentKey(urlOrPath) {
		const raw = String(urlOrPath || window?.location?.pathname || window?.location?.href || '').trim();
		if (!raw) return '__default__';
		try {
			const parsed = new URL(raw, 'https://mdt.imeroleplay.com');
			return parsed.pathname.replace(/\/+$/, '') || '/';
		} catch (_) {
			return raw.split(/[?#]/)[0].replace(/\/+$/, '') || '/';
		}
	}

	function setUndoSnapshot(incidentUrl, snapshot) {
		const key = normalizeIncidentKey(incidentUrl);
		undoSnapshots.delete(key);
		undoSnapshots.set(key, { ...snapshot, incidentKey: key });
		if (undoSnapshots.size > MAX_UNDO_INCIDENTS) {
			const oldest = undoSnapshots.keys().next().value;
			if (oldest !== undefined) undoSnapshots.delete(oldest);
		}
	}

	function getActiveUndoSnapshot(incidentUrl) {
		const key = normalizeIncidentKey(incidentUrl);
		return undoSnapshots.get(key) || null;
	}

	function clearUndoSnapshot(incidentUrl) {
		const key = normalizeIncidentKey(incidentUrl);
		undoSnapshots.delete(key);
	}

	function isVisibleEl(el) {
		if (!el || !el.isConnected) return false;
		const rect = el.getBoundingClientRect();
		return rect.width > 40 && rect.height > 20;
	}

	function findJoinLeaveButton(card) {
		if (!card) return null;
		const buttons = [...card.querySelectorAll('button')];
		for (const btn of buttons) {
			const txt = (btn.textContent || '').trim().toLowerCase();
			if (txt === 'join editor' || txt === 'leave') {
				return btn;
			}
		}
		return null;
	}

	function findCardHeaderRow(card, joinBtn) {
		if (!card) return null;
		if (joinBtn) {
			let cur = joinBtn.parentElement;
			while (cur && cur !== card) {
				if (/\bDescription\b/i.test(cur.textContent || '')) {
					return cur;
				}
				cur = cur.parentElement;
			}
		}
		const children = [...card.children];
		return children.find(c => /\bDescription\b/i.test(c.textContent || '')) || null;
	}

	function readLoggedInOfficerFromPage() {
		const selectors = [
			'.topbar-right .officer-badge .officer-name',
			'.officer-badge .officer-name',
			'.officer-name'
		];
		for (const sel of selectors) {
			const el = document.querySelector(sel);
			const txt = Parser.normalizeLineText(el?.textContent || '');
			if (txt) return txt;
		}
		return '';
	}

	function isToggleElActive(labelEl) {
		if (!labelEl) return false;
		const toggleEl = labelEl.querySelector('.toggle');
		if (toggleEl) {
			const cls = String(toggleEl.className || '');
			if (/\b(on|active|checked|enabled|selected|toggled)\b/i.test(cls)) return true;
			if (toggleEl.getAttribute?.('aria-checked') === 'true') return true;
		}
		const chk = labelEl.querySelector('input[type="checkbox"]');
		if (chk && chk.checked) return true;
		return false;
	}

	function extractCriminalFromCard(card) {
		if (!card) return null;
		let name = '';
		let citizenId = '';

		// Primary strategy: find the "ID: XXXXX" element and read its preceding sibling (exact iMe MDT structure)
		const divs = [...card.querySelectorAll('div')];
		for (const div of divs) {
			if (div.children && div.children.length > 0) continue;
			const txt = Parser.normalizeLineText(div.textContent || '');
			const idMatch = txt.match(/^ID:\s*([A-Z0-9_-]+)$/i);
			if (idMatch) {
				citizenId = idMatch[1];
				const prev = div.previousElementSibling;
				const prevTxt = Parser.normalizeLineText(prev?.textContent || '');
				if (prevTxt && !/^ID:/i.test(prevTxt)) {
					name = prevTxt;
				}
				break;
			}
		}

		// Fallback strategy: first bold/header div inside card
		if (!name) {
			for (const div of divs) {
				if (div.children && div.children.length > 0) continue;
				const styleAttr = String(div.getAttribute?.('style') || '');
				if (/font-weight\s*:\s*(600|700|bold)/i.test(styleAttr)) {
					const txt = Parser.normalizeLineText(div.textContent || '');
					if (txt && !/^ID:/i.test(txt)) {
						name = txt;
						break;
					}
				}
			}
		}

		if (!name) return null;

		let warrant = false;
		let processed = false;
		let pleadGuilty = false;
		const labels = [...card.querySelectorAll('label')];
		for (const lbl of labels) {
			const txt = Parser.normalizeLineText(lbl.textContent || '');
			const on = isToggleElActive(lbl);
			if (/\bwarrant\b/i.test(txt)) warrant = on;
			else if (/\bprocessed\b/i.test(txt)) processed = on;
			else if (/\bplead\s+guilty\b/i.test(txt)) pleadGuilty = on;
		}

		return { name, citizenId, warrant, processed, pleadGuilty };
	}

	function readCriminalsFromPage() {
		const sections = [...document.querySelectorAll('.section')];
		const crimSection = sections.find(sec => {
			const header = sec.querySelector('.section-header');
			return header && /\bCriminals\b/i.test(header.textContent || '');
		}) || null;

		const loggedInOfficer = readLoggedInOfficerFromPage();
		if (!crimSection) {
			return { foundSection: false, criminals: [], loggedInOfficer };
		}

		const cards = [...crimSection.querySelectorAll('.card')];
		const seen = new Set();
		const criminals = [];
		for (const card of cards) {
			const item = extractCriminalFromCard(card);
			if (!item) continue;
			const key = item.name.toLowerCase().replace(/\s+/g, ' ');
			if (seen.has(key)) continue;
			seen.add(key);
			criminals.push(item);
		}

		return {
			foundSection: true,
			criminals,
			loggedInOfficer
		};
	}

	function createPlainParagraphElements(linesList, trailingBlank = false) {
		const frag = document.createDocumentFragment();
		for (const line of (Array.isArray(linesList) ? linesList : [])) {
			const txt = Parser.normalizeLineText(line);
			if (!txt) continue;
			const pEl = document.createElement('p');
			pEl.appendChild(document.createTextNode(txt));
			frag.appendChild(pEl);
		}
		if (trailingBlank) {
			frag.appendChild(createBlankParagraphEl());
		}
		return frag;
	}

	async function applyProcessedSuspectsViaDomFallback(editorEl, suspectLines, options = {}) {
		const incoming = Array.isArray(suspectLines)
			? suspectLines.map(Parser.normalizeLineText).filter(l => !Parser.isProcessedSuspectPlaceholder(l))
			: [];
		if (!incoming.length) return { method: 'dom-noop', count: 0 };

		const useClipboard = options.useClipboard !== false;
		const { headers } = findDomSectionSpans(editorEl);
		const psIdx = headers.findIndex(h => h.header.kind === 'other' && Parser.isProcessedSuspectHeader(h.el.textContent || ''));

		if (psIdx !== -1) {
			const headerEl = headers[psIdx].el;
			const nextHeaderEl = headers[psIdx + 1]?.el || null;
			const children = [...editorEl.children];
			const startIdx = children.indexOf(headerEl) + 1;
			const endIdx = nextHeaderEl ? children.indexOf(nextHeaderEl) : children.length;
			const existingLines = children.slice(startIdx, endIdx).map(el => el.textContent || '');
			const merged = Parser.mergeProcessedSuspectLines(existingLines, incoming);
			if (!merged.length) return { method: 'dom-noop', count: 0 };

			const trailingBlank = Boolean(nextHeaderEl);
			const res = await replaceSpanWithPayload(editorEl, headerEl, nextHeaderEl, () => ({
				html: merged.map(l => `<p>${Parser.escHtml(l)}</p>`).join('') + (trailingBlank ? '<p><br></p>' : ''),
				plain: merged.join('\n') + (trailingBlank ? '\n\n' : '\n'),
				createFragment: () => createPlainParagraphElements(merged, trailingBlank)
			}), { useClipboard });

			// Ensure cleanly 1 blank line before next header (e.g. Approval by Supervisor) if clipboard paste stripped it
			if (nextHeaderEl && nextHeaderEl.isConnected) {
				const prevSib = nextHeaderEl.previousElementSibling;
				if (prevSib && !isBlankBlockEl(prevSib)) {
					editorEl.insertBefore(createBlankParagraphEl(), nextHeaderEl);
				}
			}
			if (!res.usedClipboard) {
				editorEl.dispatchEvent(new InputEvent('input', { bubbles: true }));
			}
			return { method: res.usedClipboard ? 'dom-clipboard' : 'dom-fallback', count: merged.length };
		}

		// Header missing: insert right before Approval by Supervisor, or append at bottom
		const approvalEntry = headers.find(h => h.header.kind === 'other' && Parser.isApprovalHeader(h.el.textContent || ''));
		const frag = document.createDocumentFragment();
		frag.appendChild(createHeaderElement('Processed Suspect :'));
		frag.appendChild(createPlainParagraphElements(incoming, Boolean(approvalEntry)));

		if (approvalEntry?.el?.isConnected) {
			const prevSib = approvalEntry.el.previousElementSibling;
			if (prevSib && !isBlankBlockEl(prevSib)) {
				editorEl.insertBefore(createBlankParagraphEl(), approvalEntry.el);
			}
			editorEl.insertBefore(frag, approvalEntry.el);
		} else {
			if (editorEl.lastElementChild && !isBlankBlockEl(editorEl.lastElementChild)) {
				editorEl.appendChild(createBlankParagraphEl());
			}
			editorEl.appendChild(frag);
		}
		editorEl.dispatchEvent(new InputEvent('input', { bubbles: true }));
		return { method: 'dom-insert', count: incoming.length };
	}

	async function applyProcessedSuspectsToMdt(suspectLines, options = {}) {
		const incoming = Array.isArray(suspectLines)
			? suspectLines.map(Parser.normalizeLineText).filter(l => !Parser.isProcessedSuspectPlaceholder(l))
			: [];
		if (!incoming.length) {
			throw new Error('Tidak ada data suspect untuk diisi ke Processed Suspect.');
		}

		const autoJoin = options.autoJoinEditor !== false;
		const autoLeave = Boolean(options.autoLeaveAfterApply);
		const ctx = await ensureEditorJoined(autoJoin);
		const preHtml = ctx.editorEl.innerHTML;
		const quillState = await callPageBridge('READ_QUILL');
		const hasQuill = Boolean(quillState?.ok && quillState.hasQuill);

		setUndoSnapshot(ctx.incidentUrl, hasQuill
			? { type: 'quill-delta', ops: quillState.ops, incidentUrl: ctx.incidentUrl }
			: { type: 'dom-html', html: preHtml, incidentUrl: ctx.incidentUrl });

		let method = 'dom-fallback';
		if (hasQuill) {
			const ops = Parser.planProcessedSuspectDeltaOps(quillState.text, incoming);
			if (!ops.length) {
				throw new Error('Processed Suspect sudah lengkap atau tidak ada perubahan.');
			}
			const applyRes = await callPageBridge('APPLY_DELTA_OPS', { ops, preserveFocus: false });
			if (!applyRes?.ok) {
				throw new Error(applyRes?.error || 'Gagal memperbarui Processed Suspect di Quill.');
			}
			method = applyRes.method || 'quill-delta';
		} else {
			const res = await applyProcessedSuspectsViaDomFallback(ctx.editorEl, incoming, { useClipboard: true });
			method = res.method;
		}

		await maybeAutoLeave(autoLeave);
		return {
			ok: true,
			count: incoming.length,
			method,
			canUndo: hasUndoSnapshot(ctx.incidentUrl),
			incidentId: ctx.incidentId
		};
	}

	function extractIncidentMeta() {
		const urlMatch = window.location.pathname.match(/\/incident\/(\d+)/i);
		let incidentId = urlMatch ? urlMatch[1] : '';
		if (!incidentId) {
			const badge = [...document.querySelectorAll('.badge')].find(b => /^#\d+$/.test((b.textContent || '').trim()));
			if (badge) incidentId = badge.textContent.trim().slice(1);
		}
		let incidentTitle = '';
		const badgeEl = [...document.querySelectorAll('.badge')].find(b => /^#\d+$/.test((b.textContent || '').trim()));
		const titleInput = badgeEl?.parentElement?.querySelector('input') || document.querySelector('input[style*="font-size: 18px"]');
		if (titleInput && 'value' in titleInput) {
			incidentTitle = String(titleInput.value || '').trim();
		}
		return {
			incidentId,
			incidentTitle,
			incidentUrl: window.location.href
		};
	}

	function findActiveDescriptionCard() {
		const candidates = [...document.querySelectorAll('.ql-editor')].filter(isVisibleEl);
		if (!candidates.length) return null;

		let editorEl = candidates.find(el => {
			const card = el.closest('.card');
			return card && /\bDescription\b/i.test(card.textContent || '');
		});
		if (!editorEl) editorEl = candidates[0];

		const card = editorEl.closest('.card') || editorEl.closest('.quill-wrapper')?.parentElement || editorEl.parentElement;
		const containerEl = editorEl.closest('.ql-container');
		const wrapperEl = editorEl.closest('.quill-wrapper');
		const joinLeaveBtn = findJoinLeaveButton(card);
		const headerRow = findCardHeaderRow(card, joinLeaveBtn);
		const isReadOnly = editorEl.getAttribute('contenteditable') !== 'true'
			|| Boolean(containerEl?.classList.contains('ql-disabled'));

		return {
			card,
			headerRow,
			editorEl,
			containerEl,
			wrapperEl,
			joinLeaveBtn,
			isReadOnly,
			...extractIncidentMeta()
		};
	}

	function callPageBridge(action, payload = {}, timeoutMs = 1500) {
		return new Promise((resolve) => {
			const reqId = `tk_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
			let done = false;

			const timer = setTimeout(() => {
				if (done) return;
				done = true;
				window.removeEventListener(RES_EVENT, onResponse);
				resolve({ ok: false, timeout: true, error: 'Page bridge timeout.' });
			}, timeoutMs);

			function onResponse(ev) {
				const detail = ev?.detail;
				if (!detail || detail.reqId !== reqId) return;
				if (done) return;
				done = true;
				clearTimeout(timer);
				window.removeEventListener(RES_EVENT, onResponse);
				resolve(detail.result || { ok: false, error: 'Empty bridge response.' });
			}

			window.addEventListener(RES_EVENT, onResponse);
			window.dispatchEvent(new CustomEvent(REQ_EVENT, {
				detail: {
					reqId,
					action,
					...payload
				}
			}));
		});
	}

	function sleep(ms) {
		return new Promise(r => setTimeout(r, ms));
	}

	async function ensureEditorJoined(autoJoin = true, timeoutMs = 6000) {
		let ctx = findActiveDescriptionCard();
		if (!ctx) {
			throw new Error('MDT Description editor (.ql-editor) tidak ditemukan di halaman ini.');
		}
		if (!ctx.isReadOnly) return ctx;

		if (!autoJoin) {
			throw new Error('Editor masih mode Read-only. Klik "Join Editor" terlebih dahulu atau aktifkan Auto-Join di Settings.');
		}
		if (!ctx.joinLeaveBtn || (ctx.joinLeaveBtn.textContent || '').trim().toLowerCase() !== 'join editor') {
			throw new Error('Tombol "Join Editor" tidak ditemukan. Pastikan Anda punya izin edit di incident ini.');
		}

		ctx.joinLeaveBtn.click();

		const start = Date.now();
		while (Date.now() - start < timeoutMs) {
			await sleep(80);
			ctx = findActiveDescriptionCard();
			if (ctx && !ctx.isReadOnly) {
				await sleep(160);
				return ctx;
			}
		}

		throw new Error('Gagal masuk ke Live Editor (timeout menunggu contenteditable="true").');
	}

	function getDomEditorLinesText(editorEl) {
		if (!editorEl) return '\n';
		const children = [...editorEl.children];
		if (!children.length) {
			const raw = String(editorEl.innerText || '').replace(/\r\n/g, '\n');
			return raw.endsWith('\n') ? raw : `${raw}\n`;
		}
		const lines = [];
		for (const node of children) {
			const tag = node.tagName;
			if (tag === 'UL' || tag === 'OL') {
				for (const li of node.children) {
					const liTxt = String(li.innerText || li.textContent || '').replace(/\u200B/g, '').replace(/\r\n/g, '\n').replace(/\n+$/, '');
					lines.push(liTxt);
				}
				continue;
			}
			const rawText = String(node.textContent || '').replace(/\u200B/g, '');
			if (!rawText) {
				lines.push('');
			} else {
				const txt = String(node.innerText || rawText).replace(/\u200B/g, '').replace(/\r\n/g, '\n').replace(/\n+$/, '');
				lines.push(txt);
			}
		}
		return lines.join('\n') + '\n';
	}

	async function readEditorState() {
		const ctx = findActiveDescriptionCard();
		if (!ctx) return null;

		const bridgeRes = await callPageBridge('READ_QUILL');
		if (bridgeRes?.ok && bridgeRes.hasQuill) {
			return {
				...ctx,
				hasQuill: true,
				text: bridgeRes.text,
				ops: bridgeRes.ops
			};
		}

		return {
			...ctx,
			hasQuill: false,
			text: getDomEditorLinesText(ctx.editorEl),
			ops: null
		};
	}

	async function readNarrativeFromPage() {
		const state = await readEditorState();
		if (!state) {
			return {
				found: false,
				narrativeText: '',
				tacNotes: [],
				hasTemplate: false,
				hasNarrativeHeader: false
			};
		}
		const extracted = Parser.extractNarrativeNotes(state.text);
		return {
			found: true,
			...extracted,
			existingSections: Parser.extractExistingSections(state.text),
			templateMeta: Parser.extractTemplateMeta(state.text),
			incidentId: state.incidentId,
			incidentTitle: state.incidentTitle,
			incidentUrl: state.incidentUrl,
			isReadOnly: state.isReadOnly
		};
	}

	async function readExistingSectionsFromPage() {
		const state = await readEditorState();
		if (!state) return null;
		return {
			...Parser.extractExistingSections(state.text),
			incidentId: state.incidentId,
			incidentUrl: state.incidentUrl
		};
	}

	function createParagraphElementsFromMd(mdText, trailingBlank) {
		const frag = document.createDocumentFragment();
		const paragraphs = Parser.splitParagraphs(mdText);
		for (const p of paragraphs) {
			const pEl = document.createElement('p');
			const tokens = Parser.markdownInlineToTokens(p);
			for (const tok of tokens) {
				if (!tok.text) continue;
				if (tok.bold) {
					const strong = document.createElement('strong');
					strong.textContent = tok.text;
					pEl.appendChild(strong);
				} else {
					pEl.appendChild(document.createTextNode(tok.text));
				}
			}
			if (!pEl.childNodes.length) {
				pEl.appendChild(document.createElement('br'));
			}
			frag.appendChild(pEl);
		}
		if (trailingBlank) {
			const blank = document.createElement('p');
			blank.appendChild(document.createElement('br'));
			frag.appendChild(blank);
		}
		return frag;
	}

	function createHeaderElement(label) {
		const pEl = document.createElement('p');
		const strong = document.createElement('strong');
		strong.textContent = label;
		pEl.appendChild(strong);
		return pEl;
	}

	function tryClipboardPasteIntoRange(editorEl, range, html, plainText) {
		try {
			const sel = window.getSelection();
			if (!sel) return false;
			editorEl.focus();
			sel.removeAllRanges();
			sel.addRange(range);

			const dt = new DataTransfer();
			dt.setData('text/html', html);
			dt.setData('text/plain', plainText);

			const ev = new ClipboardEvent('paste', {
				clipboardData: dt,
				bubbles: true,
				cancelable: true
			});
			editorEl.dispatchEvent(ev);
			return ev.defaultPrevented;
		} catch (_) {
			return false;
		}
	}

	function replaceNodesBetween(editorEl, startNodeAfter, endNodeBefore, replacementFragment) {
		const children = [...editorEl.children];
		const startIdx = startNodeAfter ? children.indexOf(startNodeAfter) + 1 : 0;
		const endIdx = endNodeBefore ? children.indexOf(endNodeBefore) : children.length;
		const toRemove = children.slice(startIdx, endIdx);

		for (const node of toRemove) {
			node.remove();
		}
		if (endNodeBefore && endNodeBefore.parentNode === editorEl) {
			editorEl.insertBefore(replacementFragment, endNodeBefore);
		} else {
			editorEl.appendChild(replacementFragment);
		}
	}

	const TARGET_SECTION_KINDS = new Set(['rs', 'pc', 'narrative', 'tac']);

	function isBlankBlockEl(el) {
		if (!el || el.nodeType !== 1) return false;
		const tag = el.tagName;
		if (tag === 'UL' || tag === 'OL') return false;
		return Parser.normalizeLineText(el.textContent || '') === '';
	}

	function createBlankParagraphEl() {
		const blank = document.createElement('p');
		blank.appendChild(document.createElement('br'));
		return blank;
	}

	function getHeaderOfBlockEl(el) {
		if (!el || el.nodeType !== 1) return null;
		const tag = el.tagName;
		if (tag === 'UL' || tag === 'OL') return null;
		return Parser.classifyHeaderLine(el.textContent || '');
	}

	function ensureBlankBlockHasHeight(el) {
		if (el && el.tagName === 'P' && el.childNodes.length === 0) {
			el.appendChild(document.createElement('br'));
			return true;
		}
		return false;
	}

	/**
	 * Ensure generated sections start right under their headers and have
	 * cleanly 1 blank line (<p><br></p>) separating each header boundary.
	 */
	function normalizeSectionGaps(editorEl) {
		if (!editorEl) return false;
		let changed = false;

		// Remove stray blank elements directly between a target header and its body
		const initialChildren = [...editorEl.children];
		for (const headerEl of initialChildren) {
			const h = getHeaderOfBlockEl(headerEl);
			if (!h || !TARGET_SECTION_KINDS.has(h.kind)) continue;
			const strayBlanks = [];
			let cur = headerEl.nextElementSibling;
			while (cur && isBlankBlockEl(cur)) {
				strayBlanks.push(cur);
				cur = cur.nextElementSibling;
			}
			if (strayBlanks.length && cur && !getHeaderOfBlockEl(cur)) {
				for (const blank of strayBlanks) {
					blank.remove();
					changed = true;
				}
			}
		}

		// Ensure 1 blank line immediately before every target header and the header right after a target section
		const headers = [...editorEl.children]
			.map(el => ({ el, header: getHeaderOfBlockEl(el) }))
			.filter(entry => entry.header !== null);

		for (let i = 0; i < headers.length; i++) {
			const { el, header } = headers[i];
			const prevHeader = i > 0 ? headers[i - 1].header : null;
			const isTargetHeader = TARGET_SECTION_KINDS.has(header.kind);
			const followsTargetSection = Boolean(prevHeader && TARGET_SECTION_KINDS.has(prevHeader.kind));
			if (!isTargetHeader && !followsTargetSection) continue;

			const blanks = [];
			let cur = el.previousElementSibling;
			while (cur && isBlankBlockEl(cur)) {
				blanks.unshift(cur);
				cur = cur.previousElementSibling;
			}
			const prevNonBlank = cur;

			if (!prevNonBlank) {
				for (const blank of blanks) {
					blank.remove();
					changed = true;
				}
				continue;
			}

			if (!followsTargetSection && getHeaderOfBlockEl(prevNonBlank)) {
				continue;
			}

			if (blanks.length === 0) {
				editorEl.insertBefore(createBlankParagraphEl(), el);
				changed = true;
			} else {
				const kept = blanks[blanks.length - 1];
				for (let j = 0; j < blanks.length - 1; j++) {
					blanks[j].remove();
					changed = true;
				}
				if (ensureBlankBlockHasHeight(kept)) {
					changed = true;
				}
			}
		}

		return changed;
	}

	function appendSectionToFragment(frag, label, mdText, trailingBlank) {
		frag.appendChild(createHeaderElement(label));
		frag.appendChild(createParagraphElementsFromMd(mdText, trailingBlank));
	}

	function buildReportSectionsFragment(sections, trailingBlankAfterLast = false) {
		const frag = document.createDocumentFragment();
		const tacs = Array.isArray(sections.tacs) ? sections.tacs : [];
		if (sections.rs) {
			appendSectionToFragment(
				frag,
				'Reasonable Suspicion:',
				sections.rs,
				Boolean(sections.pc || sections.narrative || tacs.length || trailingBlankAfterLast)
			);
		}
		if (sections.pc) {
			appendSectionToFragment(
				frag,
				'Probable Cause:',
				sections.pc,
				Boolean(sections.narrative || tacs.length || trailingBlankAfterLast)
			);
		}
		if (sections.narrative) {
			appendSectionToFragment(
				frag,
				'Narrative:',
				sections.narrative,
				Boolean(tacs.length || trailingBlankAfterLast)
			);
		}
		for (let i = 0; i < tacs.length; i++) {
			const tac = tacs[i];
			const moreAfter = (i < tacs.length - 1) || trailingBlankAfterLast;
			appendSectionToFragment(frag, `POV TAC-${tac.num}:`, tac.text, moreAfter);
		}
		return frag;
	}

	async function replaceSpanWithPayload(editorEl, headerEl, nextHeaderEl, buildPayload, options = {}) {
		if (!headerEl || !headerEl.isConnected) return { usedClipboard: false, changed: false };
		const useClipboard = options.useClipboard !== false;
		const validNext = nextHeaderEl && nextHeaderEl.isConnected ? nextHeaderEl : null;
		const nodes = [...editorEl.children];
		const startIdx = nodes.indexOf(headerEl) + 1;
		const endIdx = validNext ? nodes.indexOf(validNext) : nodes.length;
		const { html, plain, createFragment } = buildPayload();

		if (useClipboard && startIdx > 0 && startIdx < endIdx) {
			const range = document.createRange();
			range.setStartBefore(nodes[startIdx]);
			range.setEndAfter(nodes[endIdx - 1]);
			if (tryClipboardPasteIntoRange(editorEl, range, html, plain)) {
				await sleep(35);
				return { usedClipboard: true, changed: true };
			}
		}

		replaceNodesBetween(editorEl, headerEl, validNext, createFragment());
		return { usedClipboard: false, changed: true };
	}

	function findDomSectionSpans(editorEl) {
		const children = [...editorEl.children];
		const classified = children.map(el => ({
			el,
			header: getHeaderOfBlockEl(el)
		}));
		const headers = classified.filter(c => c.header !== null);

		const findSpan = (kind, num = null) => {
			const idx = headers.findIndex(h => h.header.kind === kind && (num === null || h.header.num === num));
			if (idx === -1) return null;
			return {
				headerEl: headers[idx].el,
				nextHeaderEl: headers[idx + 1]?.el || null
			};
		};

		const tacSpans = headers.filter(h => h.header.kind === 'tac');
		const tacSpanMap = new Map(tacSpans.map(h => {
			const idx = headers.indexOf(h);
			return [h.header.num, { headerEl: h.el, nextHeaderEl: headers[idx + 1]?.el || null }];
		}));

		return {
			headers,
			rsSpan: findSpan('rs'),
			pcSpan: findSpan('pc'),
			narSpan: findSpan('narrative'),
			tacSpanMap
		};
	}

	async function applySectionsViaDomFallback(editorEl, sections, options = {}) {
		const useClipboard = options.useClipboard !== false;
		const { headers, rsSpan, pcSpan, narSpan, tacSpanMap } = findDomSectionSpans(editorEl);
		const tacsList = Array.isArray(sections.tacs) ? sections.tacs : [];

		if (!rsSpan && !pcSpan && !narSpan) {
			const processedSpan = headers.find(
				h => h.header.kind === 'other' && /^processed\s+suspects?/i.test(Parser.normalizeLineText(h.el.textContent || ''))
			);
			if (processedSpan) {
				editorEl.insertBefore(buildReportSectionsFragment(sections, true), processedSpan.el);
				normalizeSectionGaps(editorEl);
				editorEl.dispatchEvent(new InputEvent('input', { bubbles: true }));
				if (useClipboard) await sleep(25);
				return 'dom-template-insert';
			}

			const fullHtml = Parser.buildFullReportHtml(sections);
			const fullPlain = Parser.buildFullReportPlain(sections, false);
			if (useClipboard) {
				const range = document.createRange();
				range.selectNodeContents(editorEl);
				if (tryClipboardPasteIntoRange(editorEl, range, fullHtml, fullPlain)) {
					await sleep(35);
					if (normalizeSectionGaps(editorEl)) {
						editorEl.dispatchEvent(new InputEvent('input', { bubbles: true }));
						await sleep(25);
					}
					return 'dom-full';
				}
			}
			editorEl.innerHTML = '';
			editorEl.appendChild(buildReportSectionsFragment(sections, false));
			normalizeSectionGaps(editorEl);
			editorEl.dispatchEvent(new InputEvent('input', { bubbles: true }));
			return 'dom-full';
		}

		// Collect section tasks from bottom to top so DOM references remain valid
		const tasks = [];
		const addReplaceBodyTask = (span, mdText, hasMoreAfter) => {
			if (!span || !mdText) return;
			tasks.push(() => replaceSpanWithPayload(editorEl, span.headerEl, span.nextHeaderEl, () => ({
				html: Parser.markdownToParagraphHtml(mdText, hasMoreAfter),
				plain: Parser.stripMarkdownBold(mdText) + (hasMoreAfter ? '\n\n' : '\n'),
				createFragment: () => createParagraphElementsFromMd(mdText, hasMoreAfter)
			}), { useClipboard }));
		};

		for (const tac of [...tacsList].reverse()) {
			const existing = tacSpanMap.get(tac.num);
			if (existing) {
				addReplaceBodyTask(existing, tac.text, Boolean(existing.nextHeaderEl));
			}
		}

		if (narSpan && sections.narrative) {
			const newTacs = tacsList.filter(t => !tacSpanMap.has(t.num));
			const hasAfterNar = Boolean(narSpan.nextHeaderEl || newTacs.length);
			tasks.push(() => replaceSpanWithPayload(editorEl, narSpan.headerEl, narSpan.nextHeaderEl, () => {
				let html = Parser.markdownToParagraphHtml(sections.narrative, hasAfterNar);
				let plain = Parser.stripMarkdownBold(sections.narrative) + (hasAfterNar ? '\n\n' : '\n');
				for (let i = 0; i < newTacs.length; i++) {
					const tac = newTacs[i];
					const moreAfter = (i < newTacs.length - 1) || Boolean(narSpan.nextHeaderEl);
					html += `<p><strong>POV TAC-${tac.num}:</strong></p>${Parser.markdownToParagraphHtml(tac.text, moreAfter)}`;
					plain += `POV TAC-${tac.num}:\n${Parser.stripMarkdownBold(tac.text)}${moreAfter ? '\n\n' : '\n'}`;
				}
				return {
					html,
					plain,
					createFragment: () => {
						const frag = createParagraphElementsFromMd(sections.narrative, hasAfterNar);
						for (let i = 0; i < newTacs.length; i++) {
							const tac = newTacs[i];
							const moreAfter = (i < newTacs.length - 1) || Boolean(narSpan.nextHeaderEl);
							appendSectionToFragment(frag, `POV TAC-${tac.num}:`, tac.text, moreAfter);
						}
						return frag;
					}
				};
			}, { useClipboard }));
		}

		const newTacsOutside = tacsList.filter(t => !tacSpanMap.has(t.num));
		const appendAfterAnchor = !narSpan && Boolean(
			sections.narrative ||
			(rsSpan && !pcSpan && sections.pc) ||
			newTacsOutside.length
		);
		if (pcSpan && sections.pc) {
			addReplaceBodyTask(pcSpan, sections.pc, Boolean(pcSpan.nextHeaderEl || appendAfterAnchor));
		}
		if (rsSpan && sections.rs) {
			addReplaceBodyTask(rsSpan, sections.rs, Boolean(rsSpan.nextHeaderEl || (!pcSpan && appendAfterAnchor)));
		}

		let directDomChanged = false;
		for (const task of tasks) {
			const res = await task();
			if (res.changed && !res.usedClipboard) {
				directDomChanged = true;
			}
		}

		// Insert missing headers in proper section order if absent from the template
		let insertedMissingHeaders = false;
		if (narSpan && ((!rsSpan && sections.rs) || (!pcSpan && sections.pc))) {
			const frag = document.createDocumentFragment();
			if (!rsSpan && sections.rs) {
				appendSectionToFragment(frag, 'Reasonable Suspicion:', sections.rs, true);
			}
			if (!pcSpan && sections.pc) {
				appendSectionToFragment(frag, 'Probable Cause:', sections.pc, true);
			}
			editorEl.insertBefore(frag, narSpan.headerEl);
			insertedMissingHeaders = true;
		} else if (!narSpan) {
			if (!rsSpan && pcSpan && sections.rs) {
				const frag = document.createDocumentFragment();
				appendSectionToFragment(frag, 'Reasonable Suspicion:', sections.rs, true);
				editorEl.insertBefore(frag, pcSpan.headerEl);
				insertedMissingHeaders = true;
			}
			const anchor = pcSpan || rsSpan;
			if (anchor && appendAfterAnchor) {
				const anchorNext = anchor.nextHeaderEl && anchor.nextHeaderEl.isConnected ? anchor.nextHeaderEl : null;
				const frag = document.createDocumentFragment();
				const hasAfterPcInsert = Boolean(sections.narrative || newTacsOutside.length || anchorNext);
				if (rsSpan && !pcSpan && sections.pc) {
					appendSectionToFragment(frag, 'Probable Cause:', sections.pc, hasAfterPcInsert);
				}
				if (sections.narrative) {
					appendSectionToFragment(frag, 'Narrative:', sections.narrative, Boolean(anchorNext || newTacsOutside.length));
				}
				for (let i = 0; i < newTacsOutside.length; i++) {
					const tac = newTacsOutside[i];
					const moreAfter = (i < newTacsOutside.length - 1) || Boolean(anchorNext);
					appendSectionToFragment(frag, `POV TAC-${tac.num}:`, tac.text, moreAfter);
				}
				if (frag.childNodes.length) {
					if (anchorNext) {
						editorEl.insertBefore(frag, anchorNext);
					} else {
						editorEl.appendChild(frag);
					}
					insertedMissingHeaders = true;
				}
			}
		}

		const gapsFixed = normalizeSectionGaps(editorEl);
		if (Array.isArray(sections?.processedSuspects) && sections.processedSuspects.length) {
			await applyProcessedSuspectsViaDomFallback(editorEl, sections.processedSuspects, { useClipboard });
			directDomChanged = true;
		}
		if (directDomChanged || insertedMissingHeaders || gapsFixed) {
			editorEl.dispatchEvent(new InputEvent('input', { bubbles: true }));
			if (useClipboard) await sleep(25);
		}

		return useClipboard ? 'dom-fallback' : 'dom-stream';
	}

	function computeChangedSectionsSubset(headerFlags, nextSections, prevRendered) {
		const hasAnyTarget = headerFlags.hasRsHeader || headerFlags.hasPcHeader || headerFlags.hasNarHeader;
		const tacs = Array.isArray(nextSections?.tacs) ? nextSections.tacs : [];

		if (!hasAnyTarget) {
			const anyTacsChanged = tacs.length !== prevRendered.tacs.size ||
				tacs.some(t => prevRendered.tacs.get(t.num) !== t.text);
			const hasChanges = Boolean(
				(nextSections?.rs || '') !== prevRendered.rs ||
				(nextSections?.pc || '') !== prevRendered.pc ||
				(nextSections?.narrative || '') !== prevRendered.narrative ||
				anyTacsChanged
			);
			return { deltaSections: nextSections, hasChanges };
		}

		const rsChanged = Boolean(nextSections?.rs && nextSections.rs !== prevRendered.rs);
		const pcChanged = Boolean(nextSections?.pc && nextSections.pc !== prevRendered.pc);
		const newTacsDirty = tacs.some(t => t.text && !headerFlags.existingTacNums.has(t.num) && prevRendered.tacs.get(t.num) !== t.text);
		const narDirty = Boolean(nextSections?.narrative && (nextSections.narrative !== prevRendered.narrative || newTacsDirty));
		const tacDirtyList = tacs.filter(t => t.text && (
			prevRendered.tacs.get(t.num) !== t.text ||
			(narDirty && !headerFlags.existingTacNums.has(t.num))
		));

		const hasChanges = rsChanged || pcChanged || narDirty || tacDirtyList.length > 0;
		return {
			hasChanges,
			deltaSections: {
				rs: rsChanged ? nextSections.rs : '',
				pc: pcChanged ? nextSections.pc : '',
				narrative: narDirty ? nextSections.narrative : '',
				tacs: tacDirtyList
			}
		};
	}

	function markRenderedSections(prevRendered, applied) {
		if (applied.rs) prevRendered.rs = applied.rs;
		if (applied.pc) prevRendered.pc = applied.pc;
		if (applied.narrative) prevRendered.narrative = applied.narrative;
		for (const tac of (applied.tacs || [])) {
			if (tac.text) prevRendered.tacs.set(tac.num, tac.text);
		}
	}

	async function commitSectionsToPreparedTarget(target, sections, { useClipboard = true, preserveFocus = false, preReadText = null } = {}) {
		if (target.hasQuill) {
			let docText = preReadText;
			if (docText === null || docText === undefined) {
				const qs = await callPageBridge('READ_QUILL');
				if (qs?.ok && qs.hasQuill) {
					docText = qs.text;
				} else {
					target.hasQuill = false;
				}
			}
			if (target.hasQuill && typeof docText === 'string') {
				const ops = Parser.planQuillDeltaOps(docText, sections);
				if (!ops.length) {
					return { method: 'quill-noop', text: docText };
				}
				const applyRes = await callPageBridge('APPLY_DELTA_OPS', { ops, preserveFocus });
				if (!applyRes?.ok) {
					throw new Error(applyRes?.error || 'Gagal memperbarui Quill editor.');
				}
				return { method: applyRes.method || 'quill-delta', text: applyRes.textAfter || '' };
			}
		}
		const method = await applySectionsViaDomFallback(target.editorEl, sections, { useClipboard });
		return { method, text: '' };
	}

	async function maybeAutoLeave(autoLeave) {
		if (!autoLeave) return;
		await sleep(250);
		const refreshed = findActiveDescriptionCard();
		if (refreshed && !refreshed.isReadOnly && refreshed.joinLeaveBtn &&
			(refreshed.joinLeaveBtn.textContent || '').trim().toLowerCase() === 'leave') {
			refreshed.joinLeaveBtn.click();
		}
	}

	async function applySectionsToMdt(sections, options = {}) {
		if (!Parser.hasAnySection(sections)) {
			throw new Error('Output AI tidak memiliki bagian laporan yang valid untuk diisi ke MDT.');
		}
		const autoJoin = options.autoJoinEditor !== false;
		const autoLeave = Boolean(options.autoLeaveAfterApply);

		const ctx = await ensureEditorJoined(autoJoin);
		const preHtml = ctx.editorEl.innerHTML;
		const quillState = await callPageBridge('READ_QUILL');

		const target = {
			editorEl: ctx.editorEl,
			hasQuill: Boolean(quillState?.ok && quillState.hasQuill)
		};

		if (target.hasQuill) {
			setUndoSnapshot(ctx.incidentUrl, {
				type: 'quill-delta',
				ops: quillState.ops,
				incidentUrl: ctx.incidentUrl
			});
		} else {
			setUndoSnapshot(ctx.incidentUrl, {
				type: 'dom-html',
				html: preHtml,
				incidentUrl: ctx.incidentUrl
			});
		}

		const committed = await commitSectionsToPreparedTarget(target, sections, {
			useClipboard: true,
			preserveFocus: false,
			preReadText: target.hasQuill ? quillState.text : null
		});
		if (committed.method === 'quill-noop') {
			throw new Error('Tidak ada perubahan yang dihasilkan untuk editor MDT.');
		}

		await maybeAutoLeave(autoLeave);

		return {
			ok: true,
			method: committed.method,
			canUndo: hasUndoSnapshot(ctx.incidentUrl),
			incidentId: ctx.incidentId
		};
	}

	/**
	 * Live-streaming session that joins the editor and captures 1 undo snapshot
	 * upfront, flushes changed sections incrementally during token streaming, and
	 * performs an authoritative final pass on completion.
	 */
	function createStreamApplySession(options = {}) {
		const autoJoin = options.autoJoinEditor !== false;
		const autoLeave = Boolean(options.autoLeaveAfterApply);
		const throttleMs = Number(options.throttleMs) > 0 ? Number(options.throttleMs) : 140;

		let closed = false;
		let ready = false;
		let prepareError = null;
		let preparePromise = null;
		let flushPromise = Promise.resolve();
		let flushTimer = null;
		let lastFlushAt = 0;
		let pendingSections = null;
		let target = null;
		const lastRendered = { rs: '', pc: '', narrative: '', tacs: new Map() };

		const clearTimer = () => {
			if (flushTimer) {
				clearTimeout(flushTimer);
				flushTimer = null;
			}
		};

		async function flushOnce() {
			if (closed || !ready || prepareError || !pendingSections || !target) return;
			if (!target.editorEl?.isConnected) {
				const refreshed = findActiveDescriptionCard();
				if (refreshed && !refreshed.isReadOnly) {
					target.editorEl = refreshed.editorEl;
				} else {
					return;
				}
			}

			const snapshot = pendingSections;
			let headerFlags;
			let preReadText = null;
			if (target.hasQuill) {
				const qs = await callPageBridge('READ_QUILL');
				if (qs?.ok && qs.hasQuill) {
					preReadText = qs.text || '';
					const lines = Parser.indexDocumentLines(preReadText);
					const spans = Parser.findSectionSpans(lines);
					headerFlags = {
						hasRsHeader: spans.some(s => s.kind === 'rs'),
						hasPcHeader: spans.some(s => s.kind === 'pc'),
						hasNarHeader: spans.some(s => s.kind === 'narrative'),
						existingTacNums: new Set(spans.filter(s => s.kind === 'tac').map(s => s.num))
					};
				} else {
					target.hasQuill = false;
				}
			}
			if (!target.hasQuill) {
				const domSpans = findDomSectionSpans(target.editorEl);
				headerFlags = {
					hasRsHeader: Boolean(domSpans.rsSpan),
					hasPcHeader: Boolean(domSpans.pcSpan),
					hasNarHeader: Boolean(domSpans.narSpan),
					existingTacNums: new Set(domSpans.tacSpanMap.keys())
				};
			}

			const { deltaSections, hasChanges } = computeChangedSectionsSubset(headerFlags, snapshot, lastRendered);
			if (!hasChanges) return;

			lastFlushAt = Date.now();
			const committed = await commitSectionsToPreparedTarget(target, deltaSections, {
				useClipboard: false,
				preserveFocus: true,
				preReadText
			});
			if (committed.method !== 'quill-noop') {
				markRenderedSections(lastRendered, deltaSections);
			}
		}

		function enqueueFlush() {
			clearTimer();
			flushPromise = flushPromise.then(() => flushOnce()).catch(() => {});
			return flushPromise;
		}

		function scheduleFlush() {
			if (closed || !ready || prepareError || !pendingSections || flushTimer) return;
			const elapsed = Date.now() - lastFlushAt;
			if (elapsed >= throttleMs) {
				enqueueFlush();
			} else {
				flushTimer = setTimeout(() => {
					flushTimer = null;
					enqueueFlush();
				}, Math.max(16, throttleMs - elapsed));
			}
		}

		async function prepare() {
			if (preparePromise) return preparePromise;
			preparePromise = (async () => {
				try {
					const ctx = await ensureEditorJoined(autoJoin);
					if (closed) return null;
					const preHtml = ctx.editorEl.innerHTML;
					const quillState = await callPageBridge('READ_QUILL');
					if (closed) return null;

					const hasQuill = Boolean(quillState?.ok && quillState.hasQuill);
					target = {
						editorEl: ctx.editorEl,
						incidentUrl: ctx.incidentUrl,
						incidentId: ctx.incidentId,
						hasQuill
					};

					setUndoSnapshot(ctx.incidentUrl, hasQuill
						? { type: 'quill-delta', ops: quillState.ops, incidentUrl: ctx.incidentUrl }
						: { type: 'dom-html', html: preHtml, incidentUrl: ctx.incidentUrl });

					ready = true;
					if (pendingSections) {
						enqueueFlush();
					}
					return { ok: true, canUndo: hasUndoSnapshot(ctx.incidentUrl), hasQuill };
				} catch (err) {
					prepareError = err;
					throw err;
				}
			})();
			return preparePromise;
		}

		function push(partialSections) {
			if (closed || prepareError || !partialSections) return;
			pendingSections = partialSections;
			scheduleFlush();
		}

		async function finish(finalSections) {
			closed = true;
			clearTimer();
			if (preparePromise) {
				try {
					await preparePromise;
				} catch (_) {}
			}
			await flushPromise;

			// B1: Never report success when parsed output has zero valid report sections
			if (!Parser.hasAnySection(finalSections)) {
				return {
					ok: false,
					reason: 'empty',
					canUndo: hasUndoSnapshot(target?.incidentUrl),
					incidentId: target?.incidentId || ''
				};
			}

			if (prepareError || !target) {
				// Fallback to full apply (throws actionable error if read-only / missing editor)
				return applySectionsToMdt(finalSections, options);
			}

			if (!target.editorEl?.isConnected) {
				const ctx = await ensureEditorJoined(autoJoin);
				target.editorEl = ctx.editorEl;
				target.incidentId = ctx.incidentId;
				target.incidentUrl = ctx.incidentUrl;
			}

			let finalMethod = target.hasQuill ? 'quill-delta' : 'dom-fallback';
			if (target.hasQuill) {
				const tacs = Array.isArray(finalSections?.tacs) ? finalSections.tacs : [];
				const needsFinalDelta =
					(finalSections?.rs || '') !== lastRendered.rs ||
					(finalSections?.pc || '') !== lastRendered.pc ||
					(finalSections?.narrative || '') !== lastRendered.narrative ||
					tacs.length !== lastRendered.tacs.size ||
					tacs.some(t => lastRendered.tacs.get(t.num) !== t.text) ||
					(Array.isArray(finalSections?.processedSuspects) && finalSections.processedSuspects.length > 0);
				if (needsFinalDelta) {
					const committed = await commitSectionsToPreparedTarget(target, finalSections, {
						useClipboard: true,
						preserveFocus: false
					});
					finalMethod = committed.method;
				}
			} else {
				const committed = await commitSectionsToPreparedTarget(target, finalSections, {
					useClipboard: true,
					preserveFocus: false
				});
				finalMethod = committed.method;
			}

			await maybeAutoLeave(autoLeave);

			return {
				ok: true,
				method: finalMethod,
				canUndo: hasUndoSnapshot(target.incidentUrl),
				incidentId: target.incidentId,
				streamed: true
			};
		}

		function reset() {
			clearTimer();
			pendingSections = null;
			lastRendered.rs = '';
			lastRendered.pc = '';
			lastRendered.narrative = '';
			lastRendered.tacs.clear();
		}

		async function abort() {
			closed = true;
			clearTimer();
			if (preparePromise) {
				try { await preparePromise; } catch (_) {}
			}
			await flushPromise;
		}

		return {
			prepare,
			push,
			reset,
			finish,
			abort
		};
	}

	async function undoLastMdtEdit() {
		const ctx = await ensureEditorJoined(true);
		const snap = getActiveUndoSnapshot(ctx.incidentUrl);
		if (!snap) {
			throw new Error('Tidak ada riwayat auto-edit untuk incident ini.');
		}
		if (snap.type === 'quill-delta' && Array.isArray(snap.ops)) {
			const res = await callPageBridge('RESTORE_DELTA_OPS', { ops: snap.ops });
			if (!res?.ok) {
				throw new Error(res?.error || 'Gagal mengembalikan snapshot Quill.');
			}
		} else if (snap.type === 'dom-html') {
			ctx.editorEl.innerHTML = snap.html;
			ctx.editorEl.dispatchEvent(new InputEvent('input', { bubbles: true }));
		}
		clearUndoSnapshot(ctx.incidentUrl);
		return { ok: true, restoredType: snap.type };
	}

	function hasUndoSnapshot(incidentUrl) {
		return Boolean(getActiveUndoSnapshot(incidentUrl));
	}

	return {
		findActiveDescriptionCard,
		ensureEditorJoined,
		readEditorState,
		readNarrativeFromPage,
		readExistingSectionsFromPage,
		readLoggedInOfficerFromPage,
		readCriminalsFromPage,
		applySectionsToMdt,
		applyProcessedSuspectsToMdt,
		applyProcessedSuspectsViaDomFallback,
		createStreamApplySession,
		applySectionsViaDomFallback,
		normalizeSectionGaps,
		undoLastMdtEdit,
		hasUndoSnapshot
	};
});
