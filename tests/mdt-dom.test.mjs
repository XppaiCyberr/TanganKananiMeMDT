import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

// Lightweight DOM + Quill Clipboard simulator for testing mdt-dom fallback behavior
function installMinimalDom({ simulateQuillClipboardPaste = true } = {}) {
	class MockNode {
		constructor(nodeType) {
			this.nodeType = nodeType;
			this.parentNode = null;
			this.childNodes = [];
		}
		get isConnected() {
			let cur = this;
			while (cur.parentNode) cur = cur.parentNode;
			return Boolean(cur._isRoot);
		}
		get children() {
			return this.childNodes.filter(c => c.nodeType === 1);
		}
		get firstElementChild() {
			return this.children[0] || null;
		}
		get previousElementSibling() {
			if (!this.parentNode) return null;
			const els = this.parentNode.children;
			const idx = els.indexOf(this);
			return idx > 0 ? els[idx - 1] : null;
		}
		get nextElementSibling() {
			if (!this.parentNode) return null;
			const els = this.parentNode.children;
			const idx = els.indexOf(this);
			return idx >= 0 && idx < els.length - 1 ? els[idx + 1] : null;
		}
		get firstChild() {
			return this.childNodes[0] || null;
		}
		appendChild(node) {
			if (node.nodeType === 11) {
				for (const c of [...node.childNodes]) this.appendChild(c);
				return node;
			}
			if (node.parentNode) node.remove();
			node.parentNode = this;
			this.childNodes.push(node);
			return node;
		}
		insertBefore(newNode, refNode) {
			if (!refNode) return this.appendChild(newNode);
			if (newNode.nodeType === 11) {
				for (const c of [...newNode.childNodes]) this.insertBefore(c, refNode);
				return newNode;
			}
			if (newNode.parentNode) newNode.remove();
			const idx = this.childNodes.indexOf(refNode);
			if (idx === -1) return this.appendChild(newNode);
			newNode.parentNode = this;
			this.childNodes.splice(idx, 0, newNode);
			return newNode;
		}
		remove() {
			if (!this.parentNode) return;
			const idx = this.parentNode.childNodes.indexOf(this);
			if (idx !== -1) this.parentNode.childNodes.splice(idx, 1);
			this.parentNode = null;
		}
		get textContent() {
			return this.childNodes.map(c => c.textContent).join('');
		}
		set textContent(val) {
			this.childNodes = val === '' ? [] : [new MockText(String(val))];
		}
	}

	class MockText extends MockNode {
		constructor(text) {
			super(3);
			this.data = text;
		}
		get textContent() {
			return this.data;
		}
	}

	class MockElement extends MockNode {
		constructor(tagName) {
			super(1);
			this.tagName = tagName.toUpperCase();
			this.listeners = {};
			this.attrs = {};
			this.classList = {
				_set: new Set(),
				add: (c) => this.classList._set.add(c),
				contains: (c) => this.classList._set.has(c)
			};
		}
		focus() {}
		getBoundingClientRect() {
			return { width: 600, height: 300 };
		}
		setAttribute(k, v) {
			this.attrs[k] = String(v);
		}
		getAttribute(k) {
			return k in this.attrs ? this.attrs[k] : null;
		}
		closest(selector) {
			const cls = selector.startsWith('.') ? selector.slice(1) : null;
			let cur = this;
			while (cur && cur.nodeType === 1) {
				if (cls && cur.classList.contains(cls)) return cur;
				cur = cur.parentNode;
			}
			return null;
		}
		querySelector(selector) {
			const cls = selector.startsWith('.') ? selector.slice(1) : null;
			for (const c of this.children) {
				if (cls && c.classList.contains(cls)) return c;
				if (!cls && c.tagName.toLowerCase() === selector.toLowerCase()) return c;
				const nested = c.querySelector(selector);
				if (nested) return nested;
			}
			return null;
		}
		querySelectorAll(selector) {
			const out = [];
			const cls = selector.startsWith('.') ? selector.slice(1) : null;
			for (const c of this.children) {
				if ((cls && c.classList.contains(cls)) || (!cls && c.tagName.toLowerCase() === selector.toLowerCase())) {
					out.push(c);
				}
				out.push(...c.querySelectorAll(selector));
			}
			return out;
		}
		addEventListener(type, fn) {
			(this.listeners[type] ||= []).push(fn);
		}
		dispatchEvent(ev) {
			for (const fn of this.listeners[ev.type] || []) fn(ev);
			return !ev.defaultPrevented;
		}
		get innerHTML() {
			return this.childNodes.map(c => {
				if (c.nodeType === 3) {
					return c.data.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
				}
				const t = c.tagName.toLowerCase();
				return t === 'br' ? '<br>' : `<${t}>${c.innerHTML}</${t}>`;
			}).join('');
		}
		set innerHTML(html) {
			this.childNodes = [];
			for (const node of parseSimpleHtml(html)) {
				this.appendChild(node);
			}
		}
	}

	class MockFragment extends MockNode {
		constructor() {
			super(11);
		}
	}

	function parseSimpleHtml(html) {
		const blocks = [];
		const tagRe = /<(p|strong|br)\b[^>]*>|<\/(p|strong)>|([^<]+)/gi;
		const stack = [];
		let m;
		const pushNode = (node) => {
			if (stack.length) stack[stack.length - 1].appendChild(node);
			else blocks.push(node);
		};
		while ((m = tagRe.exec(html)) !== null) {
			if (m[1]) {
				const tag = m[1].toLowerCase();
				const el = new MockElement(tag);
				pushNode(el);
				if (tag !== 'br') stack.push(el);
			} else if (m[2]) {
				if (stack.length) stack.pop();
			} else if (m[3]) {
				const decoded = m[3]
					.replace(/&lt;/g, '<')
					.replace(/&gt;/g, '>')
					.replace(/&quot;/g, '"')
					.replace(/&amp;/g, '&');
				pushNode(new MockText(decoded));
			}
		}
		return blocks;
	}

	let currentRange = null;
	let mountedRoot = new MockElement('div');
	mountedRoot._isRoot = true;
	const winListeners = {};

	const doc = {
		createElement: (tag) => new MockElement(tag),
		createTextNode: (txt) => new MockText(txt),
		createDocumentFragment: () => new MockFragment(),
		querySelectorAll: (sel) => mountedRoot.querySelectorAll(sel),
		querySelector: (sel) => mountedRoot.querySelector(sel),
		createRange: () => ({
			_mode: null,
			_parent: null,
			_startNode: null,
			_endNode: null,
			setStartBefore(n) { this._startNode = n; this._parent = n.parentNode; this._mode = 'nodes'; },
			setEndAfter(n) { this._endNode = n; },
			selectNodeContents(n) { this._parent = n; this._mode = 'contents'; },
			collapse() {}
		})
	};

	globalThis.document = doc;
	globalThis.CustomEvent = class {
		constructor(type, init = {}) {
			this.type = type;
			this.detail = init.detail;
		}
	};
	globalThis.window = {
		location: { pathname: '/incident/19559', href: 'https://mdt.imeroleplay.com/incident/19559' },
		addEventListener(type, fn) {
			(winListeners[type] ||= []).push(fn);
		},
		removeEventListener(type, fn) {
			winListeners[type] = (winListeners[type] || []).filter(f => f !== fn);
		},
		dispatchEvent(ev) {
			for (const fn of [...(winListeners[ev.type] || [])]) fn(ev);
			return true;
		},
		getSelection: () => ({
			removeAllRanges() { currentRange = null; },
			addRange(r) { currentRange = r; }
		})
	};
	globalThis.DataTransfer = class {
		constructor() { this.data = {}; }
		setData(k, v) { this.data[k] = v; }
		getData(k) { return this.data[k] || ''; }
	};
	globalThis.ClipboardEvent = class {
		constructor(type, init = {}) {
			this.type = type;
			this.clipboardData = init.clipboardData;
			this.defaultPrevented = false;
		}
		preventDefault() { this.defaultPrevented = true; }
	};
	globalThis.InputEvent = class {
		constructor(type, init = {}) {
			this.type = type;
			this.bubbles = Boolean(init.bubbles);
		}
	};

	function createEditor(html) {
		const card = new MockElement('div');
		card.classList.add('card');
		const headerP = new MockElement('p');
		headerP.textContent = 'Description';
		card.appendChild(headerP);

		const container = new MockElement('div');
		container.classList.add('ql-container');
		const editorEl = new MockElement('div');
		editorEl.classList.add('ql-editor');
		editorEl.setAttribute('contenteditable', 'true');
		editorEl.innerHTML = html;
		container.appendChild(editorEl);
		card.appendChild(container);
		mountedRoot = new MockElement('div');
		mountedRoot._isRoot = true;
		mountedRoot.appendChild(card);

		if (simulateQuillClipboardPaste) {
			// Reproduce Quill's Clipboard behavior: strips <p><br></p> blocks when converting HTML
			editorEl.addEventListener('paste', (ev) => {
				ev.preventDefault();
				const rawHtml = ev.clipboardData.getData('text/html');
				const convertedNodes = parseSimpleHtml(rawHtml).filter(
					node => node.innerHTML !== '<br>' && node.innerHTML !== ''
				);
				if (currentRange?._mode === 'contents') {
					editorEl.childNodes = [];
					for (const n of convertedNodes) editorEl.appendChild(n);
					return;
				}
				if (currentRange?._mode === 'nodes') {
					const children = [...editorEl.childNodes];
					const sIdx = children.indexOf(currentRange._startNode);
					const eIdx = children.indexOf(currentRange._endNode);
					const refAfter = children[eIdx + 1] || null;
					for (const node of children.slice(sIdx, eIdx + 1)) node.remove();
					const frag = new MockFragment();
					for (const n of convertedNodes) frag.appendChild(n);
					editorEl.insertBefore(frag, refAfter);
				}
			});
		}

		return editorEl;
	}

	function installBridgeResponder(handler) {
		window.addEventListener('tk-mdt-bridge-req', (ev) => {
			const detail = ev.detail || {};
			const result = handler(detail);
			window.dispatchEvent(new CustomEvent('tk-mdt-bridge-res', {
				detail: { reqId: detail.reqId, result }
			}));
		});
	}

	function editorToLines(editorEl) {
		return [...editorEl.children].map(el => el.textContent);
	}

	return { createEditor, editorToLines, installBridgeResponder };
}

const TEMPLATE_HTML = [
	'<p><strong>LSSD/LSPD Report | Suspects</strong></p>',
	'<p><strong>Date :</strong> 13//11//2026</p>',
	'<p></p>',
	'<p><strong>Main Penal Code:</strong></p>',
	'<p>XXX</p>',
	'<p></p>',
	'<p><strong>Reasonable Suspicion:</strong></p>',
	'<p>__</p>',
	'<p></p>',
	'<p><strong>Probable Cause:</strong></p>',
	'<p>__</p>',
	'<p></p>',
	'<p><strong>Narrative:</strong></p>',
	'<p>rough notes here</p>',
	'<p></p>',
	'<p><strong>Processed Suspect :</strong></p>',
	'<p>Suspect A</p>',
	'<p></p>',
	'<p><strong>Approval by Supervisor :</strong></p>',
	'<p></p>'
].join('');

test('applySectionsViaDomFallback keeps exactly 1 blank line before every header when Quill Clipboard strips trailing <p><br></p>', async () => {
	const dom = installMinimalDom({ simulateQuillClipboardPaste: true });
	const MdtDom = require('../src/content/mdt-dom.js');
	const editorEl = dom.createEditor(TEMPLATE_HTML);

	const sections = {
		rs: 'Pada tanggal **13 November 2026**, **Petugas Ethan Morries** menerima dispatch.',
		pc: 'Pelaku menolak **perintah resmi** sehingga terdapat **probable cause**.',
		narrative: 'Paragraf **satu**.\nParagraf **dua**.\nParagraf **tiga**.',
		tacs: []
	};

	await MdtDom.applySectionsViaDomFallback(editorEl, sections);

	assert.deepEqual(dom.editorToLines(editorEl), [
		'LSSD/LSPD Report | Suspects',
		'Date : 13//11//2026',
		'',
		'Main Penal Code:',
		'XXX',
		'',
		'Reasonable Suspicion:',
		'Pada tanggal 13 November 2026, Petugas Ethan Morries menerima dispatch.',
		'',
		'Probable Cause:',
		'Pelaku menolak perintah resmi sehingga terdapat probable cause.',
		'',
		'Narrative:',
		'Paragraf satu.',
		'Paragraf dua.',
		'Paragraf tiga.',
		'',
		'Processed Suspect :',
		'Suspect A',
		'',
		'Approval by Supervisor :',
		''
	]);

	// Re-applying must remain idempotent (never duplicate blank lines)
	await MdtDom.applySectionsViaDomFallback(editorEl, sections);
	assert.deepEqual(dom.editorToLines(editorEl), [
		'LSSD/LSPD Report | Suspects',
		'Date : 13//11//2026',
		'',
		'Main Penal Code:',
		'XXX',
		'',
		'Reasonable Suspicion:',
		'Pada tanggal 13 November 2026, Petugas Ethan Morries menerima dispatch.',
		'',
		'Probable Cause:',
		'Pelaku menolak perintah resmi sehingga terdapat probable cause.',
		'',
		'Narrative:',
		'Paragraf satu.',
		'Paragraf dua.',
		'Paragraf tiga.',
		'',
		'Processed Suspect :',
		'Suspect A',
		'',
		'Approval by Supervisor :',
		''
	]);
});

test('applySectionsViaDomFallback repairs 0-gap state and handles Code 90 POV TAC headers cleanly', async () => {
	const dom = installMinimalDom({ simulateQuillClipboardPaste: true });
	const MdtDom = require('../src/content/mdt-dom.js');
	const zeroGapHtml = [
		'<p><strong>Reasonable Suspicion:</strong></p>',
		'<p>Old RS</p>',
		'<p><strong>Probable Cause:</strong></p>',
		'<p>Old PC</p>',
		'<p><strong>Narrative:</strong></p>',
		'<p>Old Nar</p>',
		'<p><strong>Processed Suspect :</strong></p>',
		'<p>__</p>'
	].join('');
	const editorEl = dom.createEditor(zeroGapHtml);

	await MdtDom.applySectionsViaDomFallback(editorEl, {
		rs: 'RS **Robbery**.',
		pc: 'PC **Hostages**.',
		narrative: 'Nar **Main**.',
		tacs: [
			{ num: 1, text: '**TAC-1** chased **black Sultan**.' },
			{ num: 2, text: '**TAC-2** blocked road.' }
		]
	});

	assert.deepEqual(dom.editorToLines(editorEl), [
		'Reasonable Suspicion:',
		'RS Robbery.',
		'',
		'Probable Cause:',
		'PC Hostages.',
		'',
		'Narrative:',
		'Nar Main.',
		'',
		'POV TAC-1:',
		'TAC-1 chased black Sultan.',
		'',
		'POV TAC-2:',
		'TAC-2 blocked road.',
		'',
		'Processed Suspect :',
		'__'
	]);
});

test('applySectionsViaDomFallback handles full-editor paste and non-Quill direct DOM replacement with 1 gap each header', async () => {
	const domQuillEmpty = installMinimalDom({ simulateQuillClipboardPaste: true });
	const MdtDom = require('../src/content/mdt-dom.js');
	const blankEditor = domQuillEmpty.createEditor('<p><br></p>');

	await MdtDom.applySectionsViaDomFallback(blankEditor, {
		rs: 'RS text.',
		pc: 'PC text.',
		narrative: 'Nar 1.\nNar 2.',
		tacs: []
	});

	assert.deepEqual(domQuillEmpty.editorToLines(blankEditor), [
		'Reasonable Suspicion:',
		'RS text.',
		'',
		'Probable Cause:',
		'PC text.',
		'',
		'Narrative:',
		'Nar 1.',
		'Nar 2.'
	]);

	const domDirect = installMinimalDom({ simulateQuillClipboardPaste: false });
	const directEditor = domDirect.createEditor(TEMPLATE_HTML);
	await MdtDom.applySectionsViaDomFallback(directEditor, {
		rs: 'RS direct.',
		pc: 'PC direct.',
		narrative: 'Nar direct.',
		tacs: []
	});

	assert.deepEqual(domDirect.editorToLines(directEditor), [
		'LSSD/LSPD Report | Suspects',
		'Date : 13//11//2026',
		'',
		'Main Penal Code:',
		'XXX',
		'',
		'Reasonable Suspicion:',
		'RS direct.',
		'',
		'Probable Cause:',
		'PC direct.',
		'',
		'Narrative:',
		'Nar direct.',
		'',
		'Processed Suspect :',
		'Suspect A',
		'',
		'Approval by Supervisor :',
		''
	]);
});

test('createStreamApplySession streams RS, PC, and Narrative incrementally without losing gaps or pre-stream undo snapshot', async () => {
	const dom = installMinimalDom({ simulateQuillClipboardPaste: true });
	dom.installBridgeResponder(() => ({ ok: true, hasQuill: false }));
	const MdtDom = require('../src/content/mdt-dom.js');
	const editorEl = dom.createEditor(TEMPLATE_HTML);

	const pasteEvents = [];
	editorEl.addEventListener('paste', () => pasteEvents.push('paste'));

	const session = MdtDom.createStreamApplySession({ throttleMs: 1 });
	await session.prepare();

	// 1. Streaming RS while PC and Narrative still retain initial template text
	session.push({ rs: 'Pada tanggal **13 November', pc: '', narrative: '', tacs: [] });
	await new Promise(r => setTimeout(r, 15));
	assert.equal(pasteEvents.length, 0, 'intermediate stream chunks must not dispatch synthetic ClipboardEvent pastes');
	assert.deepEqual(dom.editorToLines(editorEl), [
		'LSSD/LSPD Report | Suspects',
		'Date : 13//11//2026',
		'',
		'Main Penal Code:',
		'XXX',
		'',
		'Reasonable Suspicion:',
		'Pada tanggal **13 November',
		'',
		'Probable Cause:',
		'__',
		'',
		'Narrative:',
		'rough notes here',
		'',
		'Processed Suspect :',
		'Suspect A',
		'',
		'Approval by Supervisor :',
		''
	]);

	// 2. RS completes and PC streams
	session.push({
		rs: 'Pada tanggal **13 November 2026**, patroli.',
		pc: 'Pelaku menolak **perintah resmi**',
		narrative: '',
		tacs: []
	});
	await new Promise(r => setTimeout(r, 15));
	assert.match(dom.editorToLines(editorEl).join('\n'), /Probable Cause:\nPelaku menolak perintah resmi\n\nNarrative:\nrough notes here/);
	assert.match(editorEl.innerHTML, /<strong>perintah resmi<\/strong>/);

	// 3. Final commit runs ClipboardEvent pass, restores exact bold formatting + 1-line gaps, and preserves pre-stream Undo
	const finalSections = {
		rs: 'Pada tanggal **13 November 2026**, patroli.',
		pc: 'Pelaku menolak **perintah resmi**.',
		narrative: 'Narasi **final 1**.\nNarasi **final 2**.',
		tacs: [{ num: 1, text: '**TAC-1** menutup jalur.' }]
	};
	const finishRes = await session.finish(finalSections);
	assert.equal(finishRes.ok, true);
	assert.equal(finishRes.canUndo, true);
	assert.ok(pasteEvents.length >= 1, 'final finish pass should commit cleanly via Quill Clipboard');
	assert.deepEqual(dom.editorToLines(editorEl), [
		'LSSD/LSPD Report | Suspects',
		'Date : 13//11//2026',
		'',
		'Main Penal Code:',
		'XXX',
		'',
		'Reasonable Suspicion:',
		'Pada tanggal 13 November 2026, patroli.',
		'',
		'Probable Cause:',
		'Pelaku menolak perintah resmi.',
		'',
		'Narrative:',
		'Narasi final 1.',
		'Narasi final 2.',
		'',
		'POV TAC-1:',
		'TAC-1 menutup jalur.',
		'',
		'Processed Suspect :',
		'Suspect A',
		'',
		'Approval by Supervisor :',
		''
	]);

	// Undo must revert back to the original template BEFORE streaming started
	await MdtDom.undoLastMdtEdit();
	assert.deepEqual(dom.editorToLines(editorEl), [
		'LSSD/LSPD Report | Suspects',
		'Date : 13//11//2026',
		'',
		'Main Penal Code:',
		'XXX',
		'',
		'Reasonable Suspicion:',
		'__',
		'',
		'Probable Cause:',
		'__',
		'',
		'Narrative:',
		'rough notes here',
		'',
		'Processed Suspect :',
		'Suspect A',
		'',
		'Approval by Supervisor :',
		''
	]);
});

test('createStreamApplySession uses APPLY_DELTA_OPS with preserveFocus during Quill streaming and supports mid-stream abort + undo', async () => {
	const dom = installMinimalDom({ simulateQuillClipboardPaste: false });
	const editorEl = dom.createEditor(TEMPLATE_HTML);

	let quillDocText = dom.editorToLines(editorEl).join('\n') + '\n';
	const bridgeCalls = [];

	function applyOpsToDoc(text, ops) {
		let out = '';
		let cursor = 0;
		for (const op of ops) {
			if (typeof op.retain === 'number') {
				out += text.slice(cursor, cursor + op.retain);
				cursor += op.retain;
			} else if (typeof op.delete === 'number') {
				cursor += op.delete;
			} else if (typeof op.insert === 'string') {
				out += op.insert;
			}
		}
		if (cursor < text.length) out += text.slice(cursor);
		return out;
	}

	dom.installBridgeResponder((detail) => {
		bridgeCalls.push(detail);
		if (detail.action === 'READ_QUILL') {
			return { ok: true, hasQuill: true, text: quillDocText, ops: [{ insert: quillDocText }] };
		}
		if (detail.action === 'APPLY_DELTA_OPS') {
			quillDocText = applyOpsToDoc(quillDocText, detail.ops || []);
			return { ok: true, method: 'quill-delta', textAfter: quillDocText };
		}
		if (detail.action === 'RESTORE_DELTA_OPS') {
			quillDocText = (detail.ops || []).map(o => o.insert || '').join('');
			return { ok: true, method: 'quill-restore' };
		}
		return { ok: false };
	});

	const MdtDom = require('../src/content/mdt-dom.js');
	const session = MdtDom.createStreamApplySession({ throttleMs: 1 });
	await session.prepare();

	session.push({ rs: 'RS **live**', pc: '', narrative: '', tacs: [] });
	await new Promise(r => setTimeout(r, 15));

	const streamApplyCall = bridgeCalls.find(c => c.action === 'APPLY_DELTA_OPS');
	assert.ok(streamApplyCall);
	assert.equal(streamApplyCall.preserveFocus, true);
	assert.match(quillDocText, /Reasonable Suspicion:\nRS live\n\nProbable Cause:\n__/);

	await session.abort();
	assert.equal(MdtDom.hasUndoSnapshot(), true);
	await MdtDom.undoLastMdtEdit();
	assert.match(quillDocText, /Reasonable Suspicion:\n__\n\nProbable Cause:\n__/);
});

test('undo snapshots are isolated per incident URL and streaming flush performs only one READ_QUILL per cycle', async () => {
	const dom = installMinimalDom({ simulateQuillClipboardPaste: false });
	const editorEl = dom.createEditor(TEMPLATE_HTML);

	let quillDocText = dom.editorToLines(editorEl).join('\n') + '\n';
	const readCalls = [];

	function applyOpsToDoc(text, ops) {
		let out = '';
		let cursor = 0;
		for (const op of ops) {
			if (typeof op.retain === 'number') {
				out += text.slice(cursor, cursor + op.retain);
				cursor += op.retain;
			} else if (typeof op.delete === 'number') {
				cursor += op.delete;
			} else if (typeof op.insert === 'string') {
				out += op.insert;
			}
		}
		if (cursor < text.length) out += text.slice(cursor);
		return out;
	}

	dom.installBridgeResponder((detail) => {
		if (detail.action === 'READ_QUILL') {
			readCalls.push(Date.now());
			return { ok: true, hasQuill: true, text: quillDocText, ops: [{ insert: quillDocText }] };
		}
		if (detail.action === 'APPLY_DELTA_OPS') {
			quillDocText = applyOpsToDoc(quillDocText, detail.ops || []);
			return { ok: true, method: 'quill-delta', textAfter: quillDocText };
		}
		if (detail.action === 'RESTORE_DELTA_OPS') {
			quillDocText = (detail.ops || []).map(o => o.insert || '').join('');
			return { ok: true, method: 'quill-restore' };
		}
		return { ok: false };
	});

	const MdtDom = require('../src/content/mdt-dom.js');
	const session = MdtDom.createStreamApplySession({ throttleMs: 1 });
	await session.prepare();
	const readsAfterPrepare = readCalls.length;

	session.push({ rs: 'RS **chunk 1**', pc: '', narrative: '', tacs: [] });
	await new Promise(r => setTimeout(r, 15));
	assert.equal(readCalls.length - readsAfterPrepare, 1, 'flushOnce must perform only 1 READ_QUILL call per flush');

	// Simulate mid-stream reset + completion
	session.reset();
	await session.finish({ rs: 'RS **final**', pc: 'PC **final**', narrative: 'Nar **final**', tacs: [] });
	assert.equal(MdtDom.hasUndoSnapshot(), true);

	// Navigate to a different incident -> Undo must NOT apply #19559 snapshot onto #19560
	window.location.pathname = '/incident/19560';
	window.location.href = 'https://mdt.imeroleplay.com/incident/19560';
	assert.equal(MdtDom.hasUndoSnapshot(), false);
	await assert.rejects(() => MdtDom.undoLastMdtEdit(), /Tidak ada riwayat auto-edit/);

	// Return to original incident -> Undo snapshot is still intact
	window.location.pathname = '/incident/19559';
	window.location.href = 'https://mdt.imeroleplay.com/incident/19559';
	assert.equal(MdtDom.hasUndoSnapshot(), true);
	await MdtDom.undoLastMdtEdit();
	assert.match(quillDocText, /Reasonable Suspicion:\n__\n\nProbable Cause:\n__/);
});

test('finish() and applySectionsToMdt reject empty parsed outputs instead of reporting false success (B1)', async () => {
	const dom = installMinimalDom({ simulateQuillClipboardPaste: false });
	dom.createEditor(TEMPLATE_HTML);
	dom.installBridgeResponder(() => ({ ok: true, hasQuill: false }));

	const MdtDom = require('../src/content/mdt-dom.js');
	const emptySections = { rs: '', pc: '', narrative: '', tacs: [], raw: 'Sorry, cannot help.' };

	await assert.rejects(
		() => MdtDom.applySectionsToMdt(emptySections),
		/tidak memiliki bagian laporan yang valid/
	);

	const session = MdtDom.createStreamApplySession({ throttleMs: 1 });
	await session.prepare();
	const res = await session.finish(emptySections);
	assert.equal(res.ok, false);
	assert.equal(res.reason, 'empty');
});

test('readCriminalsFromPage and applyProcessedSuspectsViaDomFallback match live iMe MDT incident DOM', async () => {
	const dom = installMinimalDom({ simulateQuillClipboardPaste: true });
	const editorHtml = [
		'<p><strong>Narrative:</strong></p>',
		'<p>Patrol summary.</p>',
		'<p></p>',
		'<p><strong>Processed Suspect :</strong></p>',
		'<p>Suspect Name A - Processed by #XXX Officer/Deputy Name</p>',
		'<p>Suspect Name B - Processed by #XXX Officer/Deputy Name</p>',
		'<p>__</p>',
		'<p></p>',
		'<p><strong>Approval by Supervisor :</strong></p>',
		'<p></p>'
	].join('');
	const editorEl = dom.createEditor(editorHtml);

	// Mount realistic iMe MDT topbar officer badge + right-column Criminals section
	const rootEl = editorEl.closest('.card').parentNode;

	const topbar = document.createElement('div');
	topbar.classList.add('topbar-right');
	const ob = document.createElement('div');
	ob.classList.add('officer-badge');
	const oname = document.createElement('span');
	oname.classList.add('officer-name');
	oname.textContent = 'Mat Anee';
	ob.appendChild(oname);
	topbar.appendChild(ob);
	rootEl.appendChild(topbar);

	const crimSec = document.createElement('div');
	crimSec.classList.add('section');
	const secHead = document.createElement('div');
	secHead.classList.add('section-header');
	secHead.textContent = 'Criminals';
	crimSec.appendChild(secHead);

	const addCriminalCard = (name, id, processedOn) => {
		const c = document.createElement('div');
		c.classList.add('card');
		const info = document.createElement('div');
		const nameDiv = document.createElement('div');
		nameDiv.setAttribute('style', 'font-weight: 600; font-size: 14px;');
		nameDiv.textContent = name;
		const idDiv = document.createElement('div');
		idDiv.textContent = `ID: ${id}`;
		info.appendChild(nameDiv);
		info.appendChild(idDiv);
		c.appendChild(info);

		const lbl = document.createElement('label');
		const tog = document.createElement('div');
		tog.classList.add('toggle');
		tog.className = processedOn ? 'toggle active' : 'toggle ';
		lbl.appendChild(tog);
		lbl.appendChild(document.createTextNode(' Processed'));
		c.appendChild(lbl);
		crimSec.appendChild(c);
	};

	addCriminalCard('ParagaS JagindaS', 'A1B2C3', true);
	addCriminalCard('Bido Saputra', 'F8U4ELL5', false);
	rootEl.appendChild(crimSec);

	const MdtDom = require('../src/content/mdt-dom.js');
	const Parser = require('../src/shared/report-parser.js');
	const scraped = MdtDom.readCriminalsFromPage();

	assert.equal(scraped.foundSection, true);
	assert.equal(scraped.loggedInOfficer, 'Mat Anee');
	assert.equal(scraped.criminals.length, 2);
	assert.deepEqual(
		scraped.criminals.map(c => ({ name: c.name, citizenId: c.citizenId, processed: c.processed })),
		[
			{ name: 'ParagaS JagindaS', citizenId: 'A1B2C3', processed: true },
			{ name: 'Bido Saputra', citizenId: 'F8U4ELL5', processed: false }
		]
	);

	const lines = Parser.formatProcessedSuspectLines(scraped.criminals, '#4021 Deputy Mat Anee');
	await MdtDom.applyProcessedSuspectsViaDomFallback(editorEl, lines, { useClipboard: true });

	assert.deepEqual(dom.editorToLines(editorEl), [
		'Narrative:',
		'Patrol summary.',
		'',
		'Processed Suspect :',
		'ParagaS JagindaS - Processed by #4021 Deputy Mat Anee',
		'Bido Saputra - Processed by #4021 Deputy Mat Anee',
		'',
		'Approval by Supervisor :',
		''
	]);
});
