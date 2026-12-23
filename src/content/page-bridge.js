(function () {
	'use strict';

	if (window.__TK_MDT_BRIDGE_INSTALLED__) return;
	window.__TK_MDT_BRIDGE_INSTALLED__ = true;

	const REQ_EVENT = 'tk-mdt-bridge-req';
	const RES_EVENT = 'tk-mdt-bridge-res';
	const ROUTE_EVENT = 'tk-mdt-route-change';

	const quillCache = new WeakMap();

	// Notify content script immediately on React Router SPA transitions
	(function installHistoryHook() {
		try {
			const wrap = (fnName) => {
				const orig = history[fnName];
				if (typeof orig !== 'function') return;
				history[fnName] = function (...args) {
					const ret = orig.apply(this, args);
					try {
						window.dispatchEvent(new CustomEvent(ROUTE_EVENT, {
							detail: { href: window.location.href, pathname: window.location.pathname }
						}));
					} catch (_) {}
					return ret;
				};
			};
			wrap('pushState');
			wrap('replaceState');
		} catch (_) {}
	})();

	function isQuillInstance(obj) {
		return Boolean(
			obj &&
			typeof obj === 'object' &&
			typeof obj.getText === 'function' &&
			typeof obj.getContents === 'function' &&
			typeof obj.updateContents === 'function' &&
			typeof obj.getLength === 'function'
		);
	}

	function isVisibleEl(el) {
		if (!el || !el.isConnected) return false;
		const rect = el.getBoundingClientRect();
		return rect.width > 40 && rect.height > 20;
	}

	function findVisibleEditorEl() {
		const candidates = [...document.querySelectorAll('.ql-editor')].filter(isVisibleEl);
		if (!candidates.length) return null;

		for (const el of candidates) {
			const card = el.closest('.card');
			if (card && /\bDescription\b/i.test(card.textContent || '')) {
				return el;
			}
		}
		return candidates[0];
	}

	function inspectCandidateContainer(obj, depth = 0) {
		if (!obj || typeof obj !== 'object' || depth > 2) return null;
		if (isQuillInstance(obj)) return obj;
		if (Array.isArray(obj)) {
			for (let i = 0; i < Math.min(obj.length, 12); i++) {
				const found = inspectCandidateContainer(obj[i], depth + 1);
				if (found) return found;
			}
			return null;
		}
		if (typeof obj.getEditor === 'function') {
			try {
				const ed = obj.getEditor();
				if (isQuillInstance(ed)) return ed;
			} catch (_) {}
		}
		if (isQuillInstance(obj.quill)) return obj.quill;
		if (isQuillInstance(obj.editor)) return obj.editor;
		if (obj.current && typeof obj.current === 'object' && !obj.current.nodeType) {
			const fromCurrent = inspectCandidateContainer(obj.current, depth + 1);
			if (fromCurrent) return fromCurrent;
		}
		for (const refKey of ['quillRef', 'editorRef']) {
			if (obj[refKey] && typeof obj[refKey] === 'object') {
				const fromRef = inspectCandidateContainer(obj[refKey], depth + 1);
				if (fromRef) return fromRef;
			}
		}
		if (Array.isArray(obj.deps)) {
			const fromDeps = inspectCandidateContainer(obj.deps, depth + 1);
			if (fromDeps) return fromDeps;
		}
		return null;
	}

	function findQuillInReactFiber(el) {
		if (!el) return null;
		const keys = Object.keys(el);
		const fiberKey = keys.find(k => k.startsWith('__reactFiber$') || k.startsWith('__reactInternalInstance$'));
		if (!fiberKey) return null;

		let fiber = el[fiberKey];
		let steps = 0;
		while (fiber && steps < 40) {
			const fromStateNode = inspectCandidateContainer(fiber.stateNode);
			if (fromStateNode) return fromStateNode;

			const fromProps = inspectCandidateContainer(fiber.memoizedProps);
			if (fromProps) return fromProps;

			// Walk React functional component hooks linked list (e.g. useRef(quill), useEffect deps)
			let hook = fiber.memoizedState;
			let hookSteps = 0;
			while (hook && hookSteps < 40) {
				const fromHook = inspectCandidateContainer(hook.memoizedState);
				if (fromHook) return fromHook;
				hook = hook.next;
				hookSteps++;
			}

			fiber = fiber.return;
			steps++;
		}
		return null;
	}

	function findQuillInstance(editorEl) {
		if (!editorEl) return null;

		const cached = quillCache.get(editorEl);
		if (cached && isQuillInstance(cached) && (!cached.root || cached.root === editorEl)) {
			return cached;
		}

		const container = editorEl.closest('.ql-container');
		const wrapper = editorEl.closest('.quill-wrapper');
		const card = editorEl.closest('.card');

		const remember = (q) => {
			try { quillCache.set(editorEl, q); } catch (_) {}
			return q;
		};

		const directTargets = [editorEl, container, wrapper, card].filter(Boolean);
		for (const target of directTargets) {
			if (isQuillInstance(target.__quill)) return remember(target.__quill);
			if (typeof window.Quill?.find === 'function') {
				try {
					const found = window.Quill.find(target);
					if (isQuillInstance(found)) return remember(found);
				} catch (_) {}
			}
			// Check own properties in case Quill was attached under another key
			for (const prop of Object.getOwnPropertyNames(target)) {
				if (prop.startsWith('__react')) continue;
				try {
					const val = target[prop];
					if (isQuillInstance(val)) return remember(val);
				} catch (_) {}
			}
		}

		for (const target of directTargets) {
			const fromFiber = findQuillInReactFiber(target);
			if (fromFiber) return remember(fromFiber);
		}
		return null;
	}

	function buildDeltaFromOps(q, ops) {
		const base = q.getContents(0, 0);
		const DeltaCtor = base?.constructor || window.Quill?.import?.('delta');
		if (typeof DeltaCtor !== 'function') {
			throw new Error('Quill Delta constructor unavailable.');
		}
		let delta = new DeltaCtor();
		for (const op of ops) {
			if (!op || typeof op !== 'object') continue;
			if (typeof op.retain === 'number') {
				delta = delta.retain(op.retain, op.attributes);
			} else if (typeof op.delete === 'number') {
				delta = delta.delete(op.delete);
			} else if (typeof op.insert === 'string') {
				delta = op.attributes ? delta.insert(op.insert, op.attributes) : delta.insert(op.insert);
			}
		}
		return delta;
	}

	function handleRequest(detail) {
		const editorEl = findVisibleEditorEl();
		if (!editorEl) {
			return { ok: false, error: 'Visible Quill editor (.ql-editor) not found.' };
		}

		const q = findQuillInstance(editorEl);
		if (detail.action === 'READ_QUILL') {
			if (!q) {
				return { ok: true, hasQuill: false };
			}
			const contents = q.getContents();
			return {
				ok: true,
				hasQuill: true,
				text: q.getText(),
				length: q.getLength(),
				ops: Array.isArray(contents?.ops) ? contents.ops : null
			};
		}

		if (detail.action === 'APPLY_DELTA_OPS') {
			if (!q) {
				return { ok: false, hasQuill: false, error: 'Quill instance not attached.' };
			}
			const delta = buildDeltaFromOps(q, detail.ops || []);
			if (!detail.preserveFocus) {
				try { q.focus?.(); } catch (_) {}
			}
			q.updateContents(delta, 'user');
			return {
				ok: true,
				method: 'quill-delta',
				textAfter: q.getText()
			};
		}

		if (detail.action === 'RESTORE_DELTA_OPS') {
			if (!q) {
				return { ok: false, hasQuill: false, error: 'Quill instance not attached.' };
			}
			const base = q.getContents(0, 0);
			const DeltaCtor = base?.constructor;
			if (typeof DeltaCtor !== 'function') {
				return { ok: false, error: 'Delta constructor unavailable.' };
			}
			try { q.focus?.(); } catch (_) {}
			q.setContents(new DeltaCtor(detail.ops || []), 'user');
			return { ok: true, method: 'quill-restore' };
		}

		return { ok: false, error: `Unknown bridge action: ${detail.action}` };
	}

	window.addEventListener(REQ_EVENT, (ev) => {
		const detail = ev?.detail;
		if (!detail || !detail.reqId) return;
		let result;
		try {
			result = handleRequest(detail);
		} catch (err) {
			result = { ok: false, error: err?.message || String(err) };
		}
		window.dispatchEvent(new CustomEvent(RES_EVENT, {
			detail: {
				reqId: detail.reqId,
				result
			}
		}));
	});
})();
