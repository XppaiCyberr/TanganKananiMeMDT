(function (root, factory) {
	root.TKDrawerUI = factory(root.TKConstants, root.TKReportParser, root.TKClient, root.TKFactGuard);
})(typeof globalThis !== 'undefined' ? globalThis : self, function (Constants, Parser, Client, FactGuard) {
	'use strict';

	const DRAWER_CSS = `
		:host {
			all: initial;
			--bg: #090a0c;
			--surface: #101216;
			--elevated: #161920;
			--ink: #f0f3f6;
			--soft: #8b949e;
			--muted: #6e7681;
			--line: #1f242c;
			--line-strong: #30363d;
			--tint: #15181e;
			--focus: #58a6ff;
			--ok: #3fb950;
			--h4: #39d353;
			--h3: #26a641;
			--danger: #f85149;
			--warn: #d29922;
			--mono: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace;
			--sans: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
			font-family: var(--sans);
			color: var(--ink);
		}
		*, *::before, *::after { box-sizing: border-box; }
		[hidden] { display: none !important; }
		button, input, select, textarea { font: inherit; color: inherit; }
		button:focus-visible, input:focus-visible, select:focus-visible, textarea:focus-visible, a:focus-visible, [contenteditable]:focus-visible {
			outline: 2px solid var(--focus);
			outline-offset: 2px;
		}

		.tk-stack { display: flex; flex-direction: column; gap: 8px; }
		.tk-stack-sm { display: flex; flex-direction: column; gap: 4px; }
		.tk-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }

		.tk-toast {
			position: fixed;
			right: 20px;
			bottom: 20px;
			z-index: 2147483646;
			display: flex;
			align-items: center;
			gap: 10px;
			max-width: 480px;
			background: var(--surface);
			color: var(--ink);
			border: 1px solid var(--line-strong);
			border-radius: 10px;
			padding: 10px 14px;
			font-size: 12.5px;
			line-height: 1.4;
			box-shadow: 0 12px 32px rgba(0, 0, 0, 0.55);
			backdrop-filter: blur(10px);
			transition: transform 0.18s ease, opacity 0.18s ease;
		}
		.tk-toast.ok { border-color: rgba(63, 185, 80, 0.55); }
		.tk-toast.err { border-color: rgba(248, 81, 73, 0.65); }
		.tk-toast.busy { border-color: rgba(88, 166, 255, 0.55); }
		.tk-toast-msg { flex: 1; min-width: 0; word-break: break-word; }
		.tk-toast-actions { display: flex; gap: 6px; flex-shrink: 0; flex-wrap: wrap; }

		.tk-backdrop {
			position: fixed;
			inset: 0;
			background: rgba(6, 8, 10, 0.55);
			z-index: 2147483645;
			backdrop-filter: blur(2px);
			opacity: 0;
			pointer-events: none;
			visibility: hidden;
			transition: opacity 0.2s ease, visibility 0.2s ease;
		}
		.tk-backdrop.open {
			opacity: 1;
			pointer-events: auto;
			visibility: visible;
		}

		.tk-drawer {
			position: fixed;
			top: 0;
			right: 0;
			bottom: 0;
			width: min(var(--tk-drawer-w, 540px), 95vw);
			z-index: 2147483647;
			background: var(--bg);
			color: var(--ink);
			border-left: 1px solid var(--line-strong);
			box-shadow: -12px 0 40px rgba(0, 0, 0, 0.65);
			display: flex;
			flex-direction: column;
			font-size: 13px;
			line-height: 1.45;
			transform: translateX(100%);
			opacity: 0;
			visibility: hidden;
			pointer-events: none;
			transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.18s ease, visibility 0.22s ease;
		}
		.tk-drawer.open {
			transform: translateX(0);
			opacity: 1;
			visibility: visible;
			pointer-events: auto;
		}
		.tk-drawer.resizing {
			transition: none;
			user-select: none;
		}

		.tk-resizer {
			position: absolute;
			top: 0;
			bottom: 0;
			left: -3px;
			width: 7px;
			cursor: ew-resize;
			z-index: 5;
		}
		.tk-resizer:hover::after,
		.tk-drawer.resizing .tk-resizer::after {
			content: '';
			position: absolute;
			top: 0;
			bottom: 0;
			left: 3px;
			width: 2px;
			background: var(--focus);
		}

		.tk-head {
			display: flex;
			align-items: center;
			justify-content: space-between;
			gap: 8px;
			padding: 11px 14px;
			background: var(--surface);
			border-bottom: 1px solid var(--line);
		}
		.tk-brand {
			display: flex;
			align-items: center;
			gap: 8px;
			font-family: var(--mono);
			font-size: 12.5px;
			font-weight: 600;
			min-width: 0;
		}
		.tk-dot {
			width: 8px;
			height: 8px;
			border-radius: 99px;
			background: var(--h4);
			box-shadow: 0 0 8px var(--h3);
			flex-shrink: 0;
		}
		.tk-dot.busy {
			background: var(--focus);
			box-shadow: 0 0 8px var(--focus);
			animation: tkDrawerPulse 1s ease-in-out infinite;
		}
		.tk-dot.err { background: var(--danger); box-shadow: 0 0 8px var(--danger); }

		@keyframes tkDrawerPulse {
			0%, 100% { opacity: 1; transform: scale(1); }
			50% { opacity: 0.45; transform: scale(0.85); }
		}

		.tk-pill {
			font-family: var(--mono);
			font-size: 10.5px;
			color: var(--soft);
			background: var(--tint);
			border: 1px solid var(--line);
			padding: 2px 7px;
			border-radius: 99px;
			white-space: nowrap;
			overflow: hidden;
			text-overflow: ellipsis;
			max-width: 170px;
		}
		.tk-pill.ok { color: var(--ok); border-color: rgba(63, 185, 80, 0.4); }
		.tk-pill.err { color: var(--danger); border-color: rgba(248, 81, 73, 0.45); }
		.tk-pill.busy { color: var(--focus); border-color: rgba(88, 166, 255, 0.45); }
		.tk-pill.warn { color: #e3b341; border-color: rgba(210, 153, 34, 0.45); }

		.tk-tabs {
			display: flex;
			gap: 4px;
			padding: 7px 14px;
			background: var(--surface);
			border-bottom: 1px solid var(--line);
		}
		.tk-tab-btn {
			appearance: none;
			border: 1px solid transparent;
			background: transparent;
			color: var(--soft);
			font-size: 12px;
			font-weight: 500;
			padding: 5px 11px;
			border-radius: 6px;
			cursor: pointer;
			display: inline-flex;
			align-items: center;
			gap: 5px;
		}
		.tk-tab-btn:hover { color: var(--ink); background: var(--tint); }
		.tk-tab-btn.active {
			color: var(--ink);
			background: var(--elevated);
			border-color: var(--line-strong);
		}
		.tk-badge-num {
			font-family: var(--mono);
			font-size: 10.5px;
			background: var(--tint);
			color: var(--soft);
			padding: 0 5px;
			border-radius: 99px;
		}

		.tk-body {
			flex: 1;
			overflow-y: auto;
			padding: 12px 14px 20px;
			display: flex;
			flex-direction: column;
			gap: 11px;
		}
		.tk-view {
			display: flex;
			flex-direction: column;
			gap: 11px;
		}

		.tk-row { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
		.tk-between { justify-content: space-between; }

		.tk-seg {
			display: inline-flex;
			background: var(--surface);
			border: 1px solid var(--line);
			border-radius: 7px;
			padding: 2px;
			gap: 2px;
		}
		.tk-seg-btn {
			appearance: none;
			border: none;
			background: transparent;
			color: var(--soft);
			font-size: 11.5px;
			padding: 4px 10px;
			border-radius: 5px;
			cursor: pointer;
		}
		.tk-seg-btn.on {
			background: var(--elevated);
			color: var(--ink);
			font-weight: 600;
		}

		.tk-ctrl {
			appearance: none;
			background: var(--surface);
			border: 1px solid var(--line-strong);
			border-radius: 6px;
			padding: 5px 8px;
			font-size: 12px;
			color: var(--ink);
			outline: none;
		}
		.tk-ctrl:focus { border-color: var(--focus); }

		.tk-btn {
			appearance: none;
			border: 1px solid var(--line-strong);
			background: var(--surface);
			color: var(--ink);
			font-size: 12px;
			font-weight: 500;
			padding: 5px 10px;
			border-radius: 6px;
			cursor: pointer;
			transition: border-color 0.12s, background 0.12s;
			white-space: nowrap;
		}
		.tk-btn:hover:not(:disabled) { border-color: var(--focus); background: var(--elevated); }
		.tk-btn:disabled { opacity: 0.45; cursor: not-allowed; }
		.tk-btn-sm { padding: 3px 8px; font-size: 11px; }
		.tk-btn-xs { padding: 2px 6px; font-size: 10.5px; }
		.tk-btn-active {
			border-color: rgba(88, 166, 255, 0.55);
			background: rgba(88, 166, 255, 0.14);
			color: #b7d7ff;
		}
		.tk-btn-primary {
			background: var(--h4);
			border-color: var(--h4);
			color: #061409;
			font-weight: 600;
		}
		.tk-btn-primary:hover:not(:disabled) { background: #4ade80; border-color: #4ade80; }
		.tk-btn-stop {
			background: rgba(248, 81, 73, 0.18);
			border-color: var(--danger);
			color: #ffaba8;
		}
		.tk-btn-danger { color: #ff9c98; border-color: rgba(248, 81, 73, 0.4); }
		.tk-btn-danger:hover:not(:disabled) { border-color: var(--danger); background: rgba(248, 81, 73, 0.16); }

		.tk-card {
			background: var(--surface);
			border: 1px solid var(--line);
			border-radius: 8px;
			padding: 10px 12px;
			display: flex;
			flex-direction: column;
			gap: 8px;
		}
		.tk-card-head {
			display: flex;
			align-items: center;
			justify-content: space-between;
			gap: 8px;
			font-size: 12px;
			font-weight: 600;
			color: var(--ink);
			flex-wrap: wrap;
		}
		.tk-muted { color: var(--soft); font-weight: 400; font-size: 11px; font-family: var(--mono); }
		.tk-muted.warn { color: var(--warn); }
		.tk-muted.ok { color: var(--ok); }
		.tk-muted.err { color: var(--danger); }

		.tk-alert {
			border-radius: 7px;
			padding: 8px 10px;
			font-size: 11.5px;
			line-height: 1.45;
			border: 1px solid var(--line-strong);
			background: var(--elevated);
		}
		.tk-alert.warn {
			border-color: rgba(210, 153, 34, 0.55);
			background: rgba(210, 153, 34, 0.1);
			color: #f2cc60;
		}
		.tk-alert.ok {
			border-color: rgba(63, 185, 80, 0.45);
			background: rgba(63, 185, 80, 0.08);
			color: #8ce99a;
		}
		.tk-alert.err {
			border-color: rgba(248, 81, 73, 0.55);
			background: rgba(248, 81, 73, 0.1);
			color: #ffb8b4;
		}

		.tk-onboard {
			background: linear-gradient(135deg, rgba(57, 211, 83, 0.08), rgba(88, 166, 255, 0.08));
			border: 1px solid rgba(88, 166, 255, 0.35);
			border-radius: 8px;
			padding: 12px;
			display: flex;
			flex-direction: column;
			gap: 8px;
		}
		.tk-onboard-title { font-size: 12.5px; font-weight: 600; color: var(--ink); }
		.tk-onboard-links { display: flex; gap: 10px; flex-wrap: wrap; font-size: 11.5px; }
		.tk-link { color: var(--focus); text-decoration: none; }
		.tk-link:hover { text-decoration: underline; }

		.tk-textarea {
			width: 100%;
			min-height: 110px;
			resize: vertical;
			background: var(--bg);
			border: 1px solid var(--line-strong);
			border-radius: 6px;
			padding: 9px 10px;
			color: var(--ink);
			font-size: 12.5px;
			line-height: 1.5;
			outline: none;
		}
		.tk-textarea:focus { border-color: var(--focus); }
		.tk-textarea-sm { min-height: 68px; }

		.tk-5w-bar {
			display: flex;
			align-items: center;
			gap: 4px;
			flex-wrap: wrap;
		}
		.tk-5w-pill {
			font-family: var(--mono);
			font-size: 10px;
			padding: 1px 6px;
			border-radius: 99px;
			border: 1px solid var(--line);
			background: var(--bg);
			color: var(--muted);
		}
		.tk-5w-pill.hit {
			color: var(--ok);
			border-color: rgba(63, 185, 80, 0.45);
			background: rgba(63, 185, 80, 0.09);
		}

		.tk-stepper {
			display: flex;
			align-items: center;
			gap: 5px;
			flex-wrap: wrap;
		}
		.tk-step-pill {
			font-family: var(--mono);
			font-size: 10.5px;
			padding: 2px 7px;
			border-radius: 99px;
			background: var(--bg);
			border: 1px solid var(--line);
			color: var(--muted);
		}
		.tk-step-pill.active {
			color: var(--focus);
			border-color: rgba(88, 166, 255, 0.55);
			background: rgba(88, 166, 255, 0.1);
		}
		.tk-step-pill.done {
			color: var(--ok);
			border-color: rgba(63, 185, 80, 0.45);
			background: rgba(63, 185, 80, 0.08);
		}

		.tk-refine-bar {
			display: flex;
			align-items: center;
			gap: 4px;
			flex-wrap: wrap;
			margin-bottom: 5px;
			padding: 5px 7px;
			background: var(--elevated);
			border: 1px solid var(--line);
			border-radius: 6px;
		}

		.tk-output-box {
			background: var(--bg);
			border: 1px solid var(--line);
			border-radius: 6px;
			padding: 9px 10px;
			min-height: 58px;
			max-height: 240px;
			overflow-y: auto;
			font-size: 12.5px;
			line-height: 1.55;
			white-space: pre-wrap;
			word-break: break-word;
		}
		.tk-output-box[contenteditable="true"]:hover {
			border-color: var(--line-strong);
		}
		.tk-output-box[contenteditable="true"]:focus {
			border-color: var(--focus);
			outline: none;
		}
		.tk-output-expanded .tk-output-box {
			max-height: 440px;
		}
		.tk-output-box:empty::before {
			content: attr(data-placeholder);
			color: var(--muted);
		}
		.tk-output-box strong { color: #ffffff; font-weight: 700; }

		.tk-raw-pre {
			margin: 0;
			background: var(--bg);
			border: 1px solid rgba(248, 81, 73, 0.35);
			border-radius: 6px;
			padding: 8px 10px;
			font-family: var(--mono);
			font-size: 11.5px;
			max-height: 200px;
			overflow: auto;
			white-space: pre-wrap;
			word-break: break-word;
			color: var(--ink);
		}

		.tk-diff-wrap {
			display: flex;
			flex-direction: column;
			gap: 8px;
		}
		.tk-diff-sec {
			border: 1px solid var(--line);
			border-radius: 6px;
			background: var(--bg);
			overflow: hidden;
		}
		.tk-diff-head {
			padding: 5px 9px;
			font-family: var(--mono);
			font-size: 11px;
			color: var(--soft);
			background: var(--elevated);
			border-bottom: 1px solid var(--line);
		}
		.tk-diff-old {
			padding: 7px 9px;
			font-size: 12px;
			background: rgba(248, 81, 73, 0.09);
			border-left: 3px solid var(--danger);
			color: #ffb8b4;
			white-space: pre-wrap;
			word-break: break-word;
		}
		.tk-diff-new {
			padding: 7px 9px;
			font-size: 12px;
			background: rgba(63, 185, 80, 0.09);
			border-left: 3px solid var(--ok);
			color: #c8f7d0;
			white-space: pre-wrap;
			word-break: break-word;
		}

		.tk-tac-head {
			display: flex;
			align-items: center;
			justify-content: space-between;
			gap: 8px;
		}
		.tk-tac-num {
			width: 52px;
			background: var(--bg);
			border: 1px solid var(--line-strong);
			border-radius: 5px;
			padding: 2px 6px;
			font-size: 12px;
			font-family: var(--mono);
		}

		.tk-check {
			display: inline-flex;
			align-items: center;
			gap: 6px;
			font-size: 12px;
			color: var(--soft);
			cursor: pointer;
			user-select: none;
		}

		.tk-chips {
			display: flex;
			gap: 5px;
			flex-wrap: wrap;
		}
		.tk-chip {
			appearance: none;
			border: 1px solid var(--line-strong);
			background: var(--surface);
			color: var(--soft);
			font-size: 11px;
			padding: 3px 9px;
			border-radius: 99px;
			cursor: pointer;
		}
		.tk-chip:hover { color: var(--ink); border-color: var(--focus); }
		.tk-chip.on {
			background: rgba(88, 166, 255, 0.14);
			border-color: rgba(88, 166, 255, 0.55);
			color: var(--ink);
		}

		.tk-hist-item {
			background: var(--bg);
			border: 1px solid var(--line);
			border-radius: 7px;
			padding: 9px 10px;
			display: flex;
			flex-direction: column;
			gap: 6px;
		}
		.tk-hist-item.pinned {
			border-color: rgba(210, 153, 34, 0.5);
		}
		.tk-hist-preview {
			font-size: 11.5px;
			color: var(--soft);
			display: -webkit-box;
			-webkit-line-clamp: 2;
			-webkit-box-orient: vertical;
			overflow: hidden;
		}
		.tk-hist-out {
			font-size: 11.5px;
			color: var(--ink);
			background: var(--surface);
			border: 1px solid var(--line);
			border-radius: 5px;
			padding: 7px 8px;
			max-height: 180px;
			overflow-y: auto;
			white-space: pre-wrap;
			word-break: break-word;
		}
		.tk-hist-out strong { color: #fff; }
		.tk-tag {
			font-family: var(--mono);
			font-size: 10px;
			padding: 1px 6px;
			border-radius: 4px;
			background: var(--elevated);
			border: 1px solid var(--line-strong);
			color: var(--soft);
		}
		.tk-tag.or { color: #79c0ff; border-color: rgba(88, 166, 255, 0.35); }
		.tk-tag.groq { color: #f2cc60; border-color: rgba(210, 153, 34, 0.4); }
		.tk-tag.ok { color: var(--ok); border-color: rgba(63, 185, 80, 0.4); }
		.tk-tag.err { color: var(--danger); border-color: rgba(248, 81, 73, 0.45); }
		.tk-tag.warn { color: #e3b341; border-color: rgba(210, 153, 34, 0.45); }

		.tk-key-row {
			display: flex;
			align-items: center;
			justify-content: space-between;
			gap: 8px;
			padding: 7px 9px;
			background: var(--bg);
			border: 1px solid var(--line);
			border-radius: 6px;
			flex-wrap: wrap;
		}
		.tk-key-row.active {
			border-color: rgba(63, 185, 80, 0.45);
		}
		.tk-key-code {
			font-family: var(--mono);
			font-size: 11.5px;
			color: var(--ink);
			word-break: break-all;
		}

		.tk-field-label {
			font-size: 12px;
			font-weight: 600;
			color: var(--ink);
		}
		.tk-hint { font-size: 11.5px; color: var(--soft); line-height: 1.4; }

		@media (prefers-reduced-motion: reduce) {
			.tk-drawer, .tk-backdrop, .tk-toast, .tk-btn { transition: none; }
			.tk-dot.busy { animation: none; }
		}
	`;

	const REFINE_PRESETS = [
		{ id: 'concise', labelKey: 'refineConcise', instruction: 'Make this section tighter and more concise while keeping all 5W+1H facts.' },
		{ id: 'formal', labelKey: 'refineFormal', instruction: 'Elevate to formal police MDT legal phrasing while keeping every fact accurate.' },
		{ id: 'detail', labelKey: 'refineDetail', instruction: 'Include all relevant chronological details from the original notes without inventing any facts.' },
		{ id: 'fix', labelKey: 'refineFix', instruction: 'Fix grammar, spelling, and 5W+1H bold formatting cleanly.' }
	];

	function createDrawerController(callbacks) {
		const host = document.createElement('div');
		host.id = 'tk-xpp-ext-host';
		// S1: Closed shadow root prevents third-party MDT page scripts from reading drawer DOM or inputs
		const shadow = host.attachShadow({ mode: 'closed' });

		const style = document.createElement('style');
		style.textContent = DRAWER_CSS;
		shadow.appendChild(style);

		const container = document.createElement('div');
		container.innerHTML = `
			<div class="tk-toast" id="tkToast" hidden role="status" aria-live="polite">
				<span class="tk-dot" id="tkToastDot"></span>
				<span class="tk-toast-msg" id="tkToastMsg"></span>
				<div class="tk-toast-actions" id="tkToastActions"></div>
			</div>
			<div class="tk-backdrop" id="tkBackdrop"></div>
			<aside class="tk-drawer" id="tkDrawer" role="dialog" aria-label="Tangan Kanan XPP" aria-hidden="true">
				<div class="tk-resizer" id="tkResizer" title="Drag to resize"></div>
				<div class="tk-head">
					<div class="tk-brand">
						<span class="tk-dot" id="tkStatusDot"></span>
						<span>Tangan Kanan XPP</span>
						<span class="tk-pill" id="tkStatusPill" aria-live="polite">siap</span>
					</div>
					<div class="tk-row">
						<button type="button" class="tk-btn tk-btn-sm" id="tkDockBtn" title="Dock mode">Dock</button>
						<button type="button" class="tk-btn tk-btn-sm" id="tkCloseBtn" title="Esc">Tutup</button>
					</div>
				</div>

				<div class="tk-tabs" role="tablist">
					<button type="button" class="tk-tab-btn active" role="tab" aria-selected="true" data-tab="editor" id="tkTabEditor">Editor</button>
					<button type="button" class="tk-tab-btn" role="tab" aria-selected="false" data-tab="history" id="tkTabHistory"><span id="tkTabHistoryLbl">Riwayat</span> <span class="tk-badge-num" id="tkHistBadge">0</span></button>
					<button type="button" class="tk-tab-btn" role="tab" aria-selected="false" data-tab="settings" id="tkTabSettings"><span id="tkTabSettingsLbl">Pengaturan</span> <span class="tk-pill warn" id="tkUnsavedPill" hidden>belum disimpan</span></button>
				</div>

				<div class="tk-body">
					<!-- EDITOR TAB -->
					<div class="tk-view" data-view="editor">
						<div class="tk-onboard" id="tkOnboardBanner" hidden>
							<div class="tk-onboard-title" id="tkOnboardTitle">Siapkan API Key untuk Mulai</div>
							<div class="tk-hint" id="tkOnboardDesc"></div>
							<div class="tk-onboard-links">
								<a class="tk-link" href="https://openrouter.ai/settings/keys" target="_blank" rel="noopener noreferrer">OpenRouter Keys ↗</a>
								<a class="tk-link" href="https://console.groq.com/keys" target="_blank" rel="noopener noreferrer">Groq Console Keys ↗</a>
							</div>
							<div>
								<button type="button" class="tk-btn tk-btn-sm tk-btn-primary" id="tkOnboardCta">Buka Pengaturan Key</button>
							</div>
						</div>

						<div class="tk-row tk-between">
							<div class="tk-seg" id="tkModeSeg">
								<button type="button" class="tk-seg-btn on" data-mode="standard">Standard</button>
								<button type="button" class="tk-seg-btn" data-mode="90">90 (Robbery)</button>
							</div>
							<div class="tk-row">
								<select class="tk-ctrl" id="tkModelSelect" aria-label="AI Model">
									<option value="auto">Auto (Gemma 4 31B)</option>
									<option value="openrouter:google/gemma-4-31b-it">Gemma 4 31B</option>
									<option value="groq:qwen/qwen3.8-27b">Qwen 3.8 27B</option>
								</select>
								<select class="tk-ctrl" id="tkLangSelect" aria-label="Output Language">
									<option value="auto">Lang: Auto</option>
									<option value="id">ID</option>
									<option value="en">EN</option>
								</select>
							</div>
						</div>

						<div class="tk-card" id="tkInputCard">
							<div class="tk-card-head">
								<span><span id="tkNotesTitle">Catatan Insiden</span> <span class="tk-muted" id="tkWordStats">0w</span> <span class="tk-muted ok" id="tkDraftBadge" hidden></span></span>
								<div class="tk-row">
									<button type="button" class="tk-btn tk-btn-sm" id="tkPullMdtBtn">Tarik MDT</button>
									<button type="button" class="tk-btn tk-btn-sm" id="tkPresetIdBtn">Contoh ID</button>
									<button type="button" class="tk-btn tk-btn-sm" id="tkPresetEnBtn">Contoh EN</button>
									<button type="button" class="tk-btn tk-btn-sm tk-btn-danger" id="tkClearInBtn">Hapus</button>
									<button type="button" class="tk-btn tk-btn-sm" id="tkCollapseInBtn">Lipat</button>
								</div>
							</div>

							<div id="tkInputBody" class="tk-stack">
								<div id="tkStandardInputWrap">
									<textarea class="tk-textarea" id="tkStandardInput" spellcheck="false"></textarea>
								</div>

								<div id="tkRobberyInputWrap" class="tk-stack" hidden>
									<textarea class="tk-textarea tk-textarea-sm" id="tkRobberyMainInput" spellcheck="false"></textarea>
									<div id="tkTacList" class="tk-stack"></div>
									<div>
										<button type="button" class="tk-btn tk-btn-sm" id="tkAddTacBtn">+ Tambah TAC</button>
									</div>
								</div>

								<!-- F4: Pre-flight 5W+1H coverage indicators -->
								<div class="tk-5w-bar" id="tk5wBar" aria-label="5W+1H Coverage">
									<span class="tk-5w-pill" data-5w="when">When</span>
									<span class="tk-5w-pill" data-5w="who">Who</span>
									<span class="tk-5w-pill" data-5w="where">Where</span>
									<span class="tk-5w-pill" data-5w="what">What</span>
									<span class="tk-5w-pill" data-5w="why">Why</span>
									<span class="tk-5w-pill" data-5w="how">How</span>
								</div>

								<div class="tk-row tk-between">
									<label class="tk-check">
										<input type="checkbox" id="tkAutoApplyChk">
										<span id="tkAutoFillLbl">Otomatis isi MDT setelah generate</span>
									</label>
									<div class="tk-row">
										<span class="tk-muted" id="tkCostEst"></span>
										<button type="button" class="tk-btn tk-btn-primary" id="tkGenerateBtn">Generate &amp; Isi MDT</button>
									</div>
								</div>
							</div>
						</div>

						<div class="tk-card" id="tkOutputCard">
							<div class="tk-card-head">
								<span><span id="tkOutputTitle">Hasil Bagian MDT</span> <span class="tk-muted" id="tkActualCost"></span></span>
								<div class="tk-row">
									<button type="button" class="tk-btn tk-btn-sm tk-btn-primary" id="tkApplyMdtBtn" disabled>Terapkan ke MDT</button>
									<button type="button" class="tk-btn tk-btn-sm tk-btn-danger" id="tkUndoMdtBtn" hidden>Undo MDT</button>
									<button type="button" class="tk-btn tk-btn-sm" id="tkDiffToggleBtn" disabled>Diff</button>
									<button type="button" class="tk-btn tk-btn-sm" id="tkCopyAllBtn" disabled>Salin</button>
									<button type="button" class="tk-btn tk-btn-sm" id="tkCopyDiscordBtn" disabled title="Copy with **5W+1H** markdown bold for Discord">Discord MD</button>
								</div>
							</div>

							<div class="tk-stepper" id="tkStepper">
								<span class="tk-step-pill" data-step="rs">RS</span>
								<span class="tk-step-pill" data-step="pc">PC</span>
								<span class="tk-step-pill" data-step="narrative">Narrative</span>
							</div>

							<!-- B7: Truncated output warning -->
							<div class="tk-alert warn" id="tkTruncatedBanner" hidden></div>

							<!-- F3: Local Fact Guard results -->
							<div class="tk-alert" id="tkFactGuardBanner" hidden></div>

							<!-- U2/B1: Raw fallback box when AI output has no valid headers -->
							<div class="tk-stack-sm" id="tkRawFallbackWrap" hidden>
								<div class="tk-row tk-between">
									<span class="tk-muted err" id="tkRawFallbackTitle">Output Mentah AI</span>
									<button type="button" class="tk-btn tk-btn-xs" id="tkCopyRawBtn">copy</button>
								</div>
								<pre class="tk-raw-pre" id="tkRawFallbackPre"></pre>
							</div>

							<div id="tkPreviewPane" class="tk-stack">
								<span class="tk-hint" id="tkEditableHint"></span>

								<div>
									<div class="tk-row tk-between" style="margin-bottom:4px;">
										<span class="tk-muted">Reasonable Suspicion</span>
										<div class="tk-row">
											<button type="button" class="tk-btn tk-btn-xs" data-refine-toggle="rs">↻</button>
											<button type="button" class="tk-btn tk-btn-xs" data-copy-sec="rs">copy</button>
										</div>
									</div>
									<div class="tk-refine-bar" data-refine-bar="rs" hidden></div>
									<div class="tk-output-box" id="tkOutRs" contenteditable="true" spellcheck="false" data-placeholder="Reasonable suspicion..."></div>
								</div>

								<div>
									<div class="tk-row tk-between" style="margin-bottom:4px;">
										<span class="tk-muted">Probable Cause</span>
										<div class="tk-row">
											<button type="button" class="tk-btn tk-btn-xs" data-refine-toggle="pc">↻</button>
											<button type="button" class="tk-btn tk-btn-xs" data-copy-sec="pc">copy</button>
										</div>
									</div>
									<div class="tk-refine-bar" data-refine-bar="pc" hidden></div>
									<div class="tk-output-box" id="tkOutPc" contenteditable="true" spellcheck="false" data-placeholder="Probable cause..."></div>
								</div>

								<div>
									<div class="tk-row tk-between" style="margin-bottom:4px;">
										<span class="tk-muted">Narrative</span>
										<div class="tk-row">
											<button type="button" class="tk-btn tk-btn-xs" data-refine-toggle="narrative">↻</button>
											<button type="button" class="tk-btn tk-btn-xs" data-copy-sec="narrative">copy</button>
										</div>
									</div>
									<div class="tk-refine-bar" data-refine-bar="narrative" hidden></div>
									<div class="tk-output-box" id="tkOutNar" contenteditable="true" spellcheck="false" data-placeholder="Chronological narrative..."></div>
								</div>

								<div id="tkOutTacList" class="tk-stack"></div>
							</div>

							<div id="tkDiffPane" class="tk-diff-wrap" hidden></div>
						</div>
					</div>

					<!-- HISTORY TAB -->
					<div class="tk-view" data-view="history" hidden>
						<div class="tk-row tk-between">
							<input type="search" class="tk-ctrl" id="tkHistSearch" placeholder="Cari riwayat laporan..." style="flex:1;">
							<button type="button" class="tk-btn tk-btn-sm tk-btn-danger" id="tkClearHistBtn">Hapus Semua</button>
						</div>
						<div class="tk-chips" id="tkHistFilters">
							<button type="button" class="tk-chip on" data-filter="all">Semua</button>
							<button type="button" class="tk-chip" data-filter="standard">Standard</button>
							<button type="button" class="tk-chip" data-filter="90">90</button>
							<button type="button" class="tk-chip" data-filter="incident">Incident Ini</button>
							<button type="button" class="tk-chip" data-filter="pinned">Disematkan</button>
						</div>
						<div id="tkHistList" class="tk-stack"></div>
					</div>

					<!-- SETTINGS TAB -->
					<div class="tk-view" data-view="settings" hidden>
						<div class="tk-card">
							<div class="tk-row tk-between">
								<span class="tk-field-label" id="tkUiLangLabel">Bahasa Antarmuka (UI)</span>
								<div class="tk-seg" id="tkUiLangSeg">
									<button type="button" class="tk-seg-btn on" data-uilang="id">ID</button>
									<button type="button" class="tk-seg-btn" data-uilang="en">EN</button>
								</div>
							</div>
						</div>

						<!-- S3: Read-only Execution Mode summary; editable only in privileged Full Options -->
						<div class="tk-card">
							<div class="tk-card-head">
								<span id="tkExecModeLabel">Mode Eksekusi</span>
								<button type="button" class="tk-btn tk-btn-sm" id="tkOpenOptionsBtn">Buka Full Options</button>
							</div>
							<div class="tk-row">
								<span class="tk-tag or" id="tkExecModeBadge">Direct AI API</span>
								<span class="tk-muted" id="tkProxyHostLabel"></span>
							</div>
							<span class="tk-hint" id="tkExecHint"></span>
						</div>

						<!-- S2: Stream-Safe Write-Only / ID-based Key Manager (zero raw keys in content world) -->
						<div class="tk-card" id="tkSetKeysCard">
							<div class="tk-card-head">
								<span id="tkKeyManagerTitle">API Keys (Aman untuk Stream)</span>
								<button type="button" class="tk-btn tk-btn-sm" id="tkTestAllKeysBtn">Tes Semua Key</button>
							</div>
							<div class="tk-row">
								<input type="password" class="tk-ctrl" id="tkAddKeyInput" style="flex:1;" autocomplete="off" spellcheck="false">
								<button type="button" class="tk-btn tk-btn-sm tk-btn-primary" id="tkAddKeyBtn">Tambah Key</button>
							</div>
							<div id="tkKeyList" class="tk-stack"></div>
							<span class="tk-hint" id="tkKeyHint"></span>
						</div>

						<!-- F5: Officer Profile -->
						<div class="tk-card">
							<span class="tk-field-label" id="tkOfficerProfileTitle">Profil Petugas (Opsional)</span>
							<div class="tk-grid-2">
								<input type="text" class="tk-ctrl" id="tkProfRank" placeholder="Rank (e.g. Deputy)">
								<input type="text" class="tk-ctrl" id="tkProfName" placeholder="Name (e.g. Mat Anee)">
								<input type="text" class="tk-ctrl" id="tkProfBadge" placeholder="Badge # (e.g. #4021)">
								<input type="text" class="tk-ctrl" id="tkProfCallsign" placeholder="Callsign (e.g. 62-KING-002)">
							</div>
							<input type="text" class="tk-ctrl" id="tkProfDept" placeholder="Department (e.g. BCSO / Alta PD)">
							<span class="tk-hint" id="tkOfficerProfileHint"></span>
						</div>

						<div class="tk-card">
							<span class="tk-field-label" id="tkBehaviorTitle">Perilaku Auto-Edit MDT</span>
							<label class="tk-check"><input type="checkbox" id="tkSetAutoJoin"> <span id="tkOptAutoJoin"></span></label>
							<label class="tk-check"><input type="checkbox" id="tkSetStreamEdit"> <span id="tkOptStreamEdit"></span></label>
							<label class="tk-check"><input type="checkbox" id="tkSetAutoLeave"> <span id="tkOptAutoLeave"></span></label>
							<label class="tk-check"><input type="checkbox" id="tkSetStrictMin"> <span id="tkOptStrictMin"></span></label>
						</div>

						<div class="tk-row tk-between">
							<span class="tk-muted" id="tkSettingsMsg"></span>
							<button type="button" class="tk-btn tk-btn-primary" id="tkSaveSettingsBtn">Simpan Pengaturan</button>
						</div>
					</div>
				</div>
			</aside>
		`;
		shadow.appendChild(container);
		document.documentElement.appendChild(host);

		const q = (sel) => shadow.querySelector(sel);
		const el = {
			toast: q('#tkToast'),
			toastDot: q('#tkToastDot'),
			toastMsg: q('#tkToastMsg'),
			toastActions: q('#tkToastActions'),
			backdrop: q('#tkBackdrop'),
			drawer: q('#tkDrawer'),
			resizer: q('#tkResizer'),
			statusDot: q('#tkStatusDot'),
			statusPill: q('#tkStatusPill'),
			dockBtn: q('#tkDockBtn'),
			closeBtn: q('#tkCloseBtn'),
			tabEditor: q('#tkTabEditor'),
			tabHistoryLbl: q('#tkTabHistoryLbl'),
			tabSettingsLbl: q('#tkTabSettingsLbl'),
			unsavedPill: q('#tkUnsavedPill'),
			onboardBanner: q('#tkOnboardBanner'),
			onboardTitle: q('#tkOnboardTitle'),
			onboardDesc: q('#tkOnboardDesc'),
			onboardCta: q('#tkOnboardCta'),
			modeSeg: q('#tkModeSeg'),
			modelSelect: q('#tkModelSelect'),
			langSelect: q('#tkLangSelect'),
			notesTitle: q('#tkNotesTitle'),
			wordStats: q('#tkWordStats'),
			draftBadge: q('#tkDraftBadge'),
			pullMdtBtn: q('#tkPullMdtBtn'),
			presetIdBtn: q('#tkPresetIdBtn'),
			presetEnBtn: q('#tkPresetEnBtn'),
			clearInBtn: q('#tkClearInBtn'),
			collapseInBtn: q('#tkCollapseInBtn'),
			inputBody: q('#tkInputBody'),
			stdWrap: q('#tkStandardInputWrap'),
			stdInput: q('#tkStandardInput'),
			robWrap: q('#tkRobberyInputWrap'),
			robMainInput: q('#tkRobberyMainInput'),
			tacList: q('#tkTacList'),
			addTacBtn: q('#tkAddTacBtn'),
			fiveWBar: q('#tk5wBar'),
			autoApplyChk: q('#tkAutoApplyChk'),
			autoFillLbl: q('#tkAutoFillLbl'),
			costEst: q('#tkCostEst'),
			generateBtn: q('#tkGenerateBtn'),
			outputCard: q('#tkOutputCard'),
			outputTitle: q('#tkOutputTitle'),
			actualCost: q('#tkActualCost'),
			applyMdtBtn: q('#tkApplyMdtBtn'),
			undoMdtBtn: q('#tkUndoMdtBtn'),
			diffToggleBtn: q('#tkDiffToggleBtn'),
			copyAllBtn: q('#tkCopyAllBtn'),
			copyDiscordBtn: q('#tkCopyDiscordBtn'),
			stepper: q('#tkStepper'),
			truncatedBanner: q('#tkTruncatedBanner'),
			factGuardBanner: q('#tkFactGuardBanner'),
			rawFallbackWrap: q('#tkRawFallbackWrap'),
			rawFallbackTitle: q('#tkRawFallbackTitle'),
			rawFallbackPre: q('#tkRawFallbackPre'),
			copyRawBtn: q('#tkCopyRawBtn'),
			previewPane: q('#tkPreviewPane'),
			editableHint: q('#tkEditableHint'),
			diffPane: q('#tkDiffPane'),
			outRs: q('#tkOutRs'),
			outPc: q('#tkOutPc'),
			outNar: q('#tkOutNar'),
			outTacList: q('#tkOutTacList'),
			histBadge: q('#tkHistBadge'),
			histSearch: q('#tkHistSearch'),
			clearHistBtn: q('#tkClearHistBtn'),
			histFilters: q('#tkHistFilters'),
			histList: q('#tkHistList'),
			uiLangLabel: q('#tkUiLangLabel'),
			uiLangSeg: q('#tkUiLangSeg'),
			execModeLabel: q('#tkExecModeLabel'),
			execModeBadge: q('#tkExecModeBadge'),
			proxyHostLabel: q('#tkProxyHostLabel'),
			execHint: q('#tkExecHint'),
			openOptionsBtn: q('#tkOpenOptionsBtn'),
			setKeysCard: q('#tkSetKeysCard'),
			keyManagerTitle: q('#tkKeyManagerTitle'),
			testAllKeysBtn: q('#tkTestAllKeysBtn'),
			addKeyInput: q('#tkAddKeyInput'),
			addKeyBtn: q('#tkAddKeyBtn'),
			keyList: q('#tkKeyList'),
			keyHint: q('#tkKeyHint'),
			officerProfileTitle: q('#tkOfficerProfileTitle'),
			officerProfileHint: q('#tkOfficerProfileHint'),
			profRank: q('#tkProfRank'),
			profName: q('#tkProfName'),
			profBadge: q('#tkProfBadge'),
			profCallsign: q('#tkProfCallsign'),
			profDept: q('#tkProfDept'),
			behaviorTitle: q('#tkBehaviorTitle'),
			optAutoJoin: q('#tkOptAutoJoin'),
			optStreamEdit: q('#tkOptStreamEdit'),
			optAutoLeave: q('#tkOptAutoLeave'),
			optStrictMin: q('#tkOptStrictMin'),
			setAutoJoin: q('#tkSetAutoJoin'),
			setStreamEdit: q('#tkSetStreamEdit'),
			setAutoLeave: q('#tkSetAutoLeave'),
			setStrictMin: q('#tkSetStrictMin'),
			saveSettingsBtn: q('#tkSaveSettingsBtn'),
			settingsMsg: q('#tkSettingsMsg')
		};

		let state = {
			isOpen: false,
			reportMode: 'standard',
			tacEntries: [{ num: 1, text: '' }, { num: 2, text: '' }, { num: 3, text: '' }],
			sections: { rs: '', pc: '', narrative: '', tacs: [], raw: '' },
			baselineSections: null,
			isStreaming: false,
			isGenerating: false,
			parseFailed: false,
			inputCollapsed: false,
			diffMode: false,
			settingsDirty: false,
			settings: {
				...Constants.DEFAULT_SETTINGS,
				hasApiKeys: false,
				hasPhpProxy: false,
				phpProxyHost: '',
				keys: []
			},
			promptOverhead: null,
			keyHealth: new Map(), // keyId -> test result
			history: [],
			currentIncidentId: '',
			histFilter: 'all',
			expandedHistIds: new Set()
		};

		const renderedCache = { rs: null, pc: null, narrative: null, tacMap: new Map() };
		let outputDirty = false;
		let outputRaf = null;
		let toastTimer = null;
		let draftBadgeTimer = null;
		let histSearchTimer = null;
		let clearConfirmTimer = null;
		let clearConfirmArmed = false;

		// U1: Track original page marginRight so Docked mode pushes MDT cleanly and restores on close
		let savedPageMarginRight = null;
		let pagePushed = false;

		const tr = (key) => Client.t(state.settings.uiLang, key);

		function syncPagePush(widthPx = state.settings.drawerWidth) {
			const shouldPush = state.isOpen && state.settings.drawerDocked !== false;
			if (shouldPush) {
				if (!pagePushed) {
					savedPageMarginRight = document.documentElement.style.marginRight;
					pagePushed = true;
				}
				const clamped = Math.min(780, Math.max(420, parseInt(widthPx, 10) || 540));
				// Only push if viewport is wide enough to keep MDT readable
				if (window.innerWidth > clamped + 320) {
					document.documentElement.style.marginRight = `${clamped}px`;
				} else {
					document.documentElement.style.marginRight = savedPageMarginRight || '';
				}
			} else if (pagePushed) {
				document.documentElement.style.marginRight = savedPageMarginRight || '';
				pagePushed = false;
			}
		}

		function setSettingsDirty(flag) {
			state.settingsDirty = Boolean(flag);
			el.unsavedPill.hidden = !state.settingsDirty;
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
					const currentText = getSectionTextByKey(sectionKey);
					const active = getRawInputs();
					callbacks.onRefineSection?.({
						sectionKey,
						sectionLabel,
						currentText,
						instruction: preset.instruction,
						originalNotes: active.combined,
						model: el.modelSelect.value,
						lang: el.langSelect.value
					});
				});
				barEl.appendChild(btn);
			}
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

		function applyTranslations() {
			el.closeBtn.textContent = tr('close');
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
			const filterMap = {
				all: 'filterAll',
				standard: 'filterStd',
				90: 'filter90',
				incident: 'filterIncident',
				pinned: 'filterPinned'
			};
			el.histFilters.querySelectorAll('[data-filter]').forEach(btn => {
				btn.textContent = tr(filterMap[btn.dataset.filter] || 'filterAll');
			});
			el.uiLangLabel.textContent = tr('uiLangLabel');
			el.execModeLabel.textContent = tr('execMode');
			el.execHint.textContent = tr('execHint');
			el.openOptionsBtn.textContent = tr('openFullOptions');
			el.keyManagerTitle.textContent = tr('keyManagerTitle');
			el.testAllKeysBtn.textContent = tr('testAllKeys');
			el.addKeyInput.placeholder = tr('addKeyPlaceholder');
			el.addKeyBtn.textContent = tr('addKeyBtn');
			el.keyHint.textContent = tr('keyHint');
			el.officerProfileTitle.textContent = tr('officerProfileTitle');
			el.officerProfileHint.textContent = tr('officerProfileHint');
			el.behaviorTitle.textContent = tr('behaviorTitle');
			el.optAutoJoin.textContent = tr('optAutoJoin');
			el.optStreamEdit.textContent = tr('optStreamEdit');
			el.optAutoLeave.textContent = tr('optAutoLeave');
			el.optStrictMin.textContent = tr('optStrictMin');
			el.saveSettingsBtn.textContent = tr('saveSettings');

			// Refresh static refine bars
			populateRefineBar(q('[data-refine-bar="rs"]'), 'rs', 'Reasonable Suspicion');
			populateRefineBar(q('[data-refine-bar="pc"]'), 'pc', 'Probable Cause');
			populateRefineBar(q('[data-refine-bar="narrative"]'), 'narrative', 'Narrative');

			syncDockButton();
			updateStats();
		}

		function syncDockButton() {
			const docked = state.settings.drawerDocked !== false;
			el.dockBtn.textContent = docked ? tr('dockLabel') : tr('overlayLabel');
			el.dockBtn.title = docked ? tr('dockTitle') : tr('overlayTitle');
			el.dockBtn.classList.toggle('tk-btn-active', docked);
			el.backdrop.classList.toggle('open', state.isOpen && !docked);
			syncPagePush();
		}

		function applyDrawerWidth(px) {
			const clamped = Math.min(780, Math.max(420, parseInt(px, 10) || 540));
			el.drawer.style.setProperty('--tk-drawer-w', `${clamped}px`);
			syncPagePush(clamped);
		}

		function showToast(message, kind = '', actions = [], autoHideMs = 0) {
			if (toastTimer) {
				clearTimeout(toastTimer);
				toastTimer = null;
			}
			el.toast.hidden = false;
			el.toast.className = `tk-toast ${kind}`.trim();
			el.toastDot.className = `tk-dot ${kind}`.trim();
			el.toastMsg.textContent = message;
			el.toastActions.innerHTML = '';

			for (const act of actions) {
				const btn = document.createElement('button');
				btn.type = 'button';
				btn.className = `tk-btn tk-btn-sm ${act.primary ? 'tk-btn-primary' : ''} ${act.danger ? 'tk-btn-danger' : ''}`.trim();
				btn.textContent = act.label;
				btn.addEventListener('click', act.onClick);
				el.toastActions.appendChild(btn);
			}

			const closeBtn = document.createElement('button');
			closeBtn.type = 'button';
			closeBtn.className = 'tk-btn tk-btn-sm';
			closeBtn.setAttribute('aria-label', 'Close notification');
			closeBtn.textContent = '×';
			closeBtn.addEventListener('click', hideToast);
			el.toastActions.appendChild(closeBtn);

			if (autoHideMs > 0) {
				toastTimer = setTimeout(hideToast, autoHideMs);
			}
		}

		function hideToast() {
			if (toastTimer) {
				clearTimeout(toastTimer);
				toastTimer = null;
			}
			el.toast.hidden = true;
		}

		function setStatus(text, kind = '') {
			el.statusPill.textContent = text;
			el.statusPill.className = `tk-pill ${kind}`.trim();
			el.statusDot.className = `tk-dot ${kind}`.trim();
		}

		function openDrawer(tab = 'editor') {
			state.isOpen = true;
			el.drawer.classList.add('open');
			el.drawer.setAttribute('aria-hidden', 'false');
			syncDockButton();
			switchTab(tab);
			if (outputDirty) {
				flushOutputDom();
			}
		}

		function closeDrawer() {
			state.isOpen = false;
			el.drawer.classList.remove('open');
			el.drawer.setAttribute('aria-hidden', 'true');
			el.backdrop.classList.remove('open');
			syncPagePush();
		}

		function switchTab(tabName) {
			shadow.querySelectorAll('.tk-tab-btn').forEach(b => {
				const isMatch = b.dataset.tab === tabName;
				b.classList.toggle('active', isMatch);
				b.setAttribute('aria-selected', isMatch ? 'true' : 'false');
			});
			shadow.querySelectorAll('.tk-view').forEach(v => {
				v.hidden = v.dataset.view !== tabName;
			});
			if (tabName === 'history') {
				callbacks.onOpenHistory?.();
			} else if (tabName === 'settings') {
				callbacks.onOpenSettings?.();
			}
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

		function emitDraftUpdate() {
			callbacks.onDraftChange?.({
				reportMode: state.reportMode,
				standardText: el.stdInput.value,
				robberyMain: el.robMainInput.value,
				tacs: state.tacEntries.map(t => ({ num: t.num, text: t.text }))
			});
		}

		function update5W1H(text) {
			if (!FactGuard || !el.fiveWBar) return;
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

			if (state.isGenerating) {
				el.generateBtn.textContent = tr('stop');
				el.generateBtn.className = 'tk-btn tk-btn-stop';
				el.generateBtn.disabled = false;
			} else {
				el.generateBtn.textContent = el.autoApplyChk.checked ? tr('generateFill') : tr('generateOnly');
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
					emitDraftUpdate();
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
						emitDraftUpdate();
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
					emitDraftUpdate();
				});
				ta.addEventListener('keydown', e => {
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
			if (state.reportMode === '90') {
				renderTacInputs();
			}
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
					if (steps[i].has) {
						activeIdx = i;
						break;
					}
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
			if (truncated) {
				el.truncatedBanner.textContent = `⚠ ${tr('truncatedWarn')}`;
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
				el.factGuardBanner.textContent = `✓ ${tr('factGuardOk')}`;
				return;
			}
			el.factGuardBanner.className = 'tk-alert warn';
			const lines = [];
			if (audit.missing?.length) {
				lines.push(`⚠ ${tr('factGuardMissing')} ${audit.missing.map(m => m.value).join(', ')}`);
			}
			if (audit.added?.length) {
				lines.push(`⚠ ${tr('factGuardAdded')} ${audit.added.map(a => a.value).join(', ')}`);
			}
			el.factGuardBanner.textContent = lines.join('\n');
			el.factGuardBanner.style.whiteSpace = 'pre-line';
		}

		function flushOutputDom() {
			outputRaf = null;
			outputDirty = false;
			const sections = state.sections || { rs: '', pc: '', narrative: '', tacs: [], raw: '' };
			const isStreaming = state.isStreaming;

			// U2 / B1: Show Raw fallback box if parsing produced zero sections
			const showRaw = state.parseFailed && Boolean(sections.raw);
			el.rawFallbackWrap.hidden = !showRaw;
			if (showRaw) {
				el.rawFallbackPre.textContent = sections.raw;
			}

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
					refineToggle.title = tr('refineBtn');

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
					refineToggle.addEventListener('click', () => {
						refineBar.hidden = !refineBar.hidden;
					});

					const box = document.createElement('div');
					box.className = 'tk-output-box';
					box.setAttribute('contenteditable', editableVal);
					box.spellcheck = false;
					box.addEventListener('blur', () => {
						const md = Parser.htmlBoldToMd(box);
						const cur = (state.sections.tacs || []).find(t => t.num === tac.num);
						if (cur) {
							cur.text = md;
							entry.text = md;
						}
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
			if (state.diffMode) {
				renderDiffPane();
			}

			const hasAny = Parser.hasAnySection(sections);
			el.applyMdtBtn.disabled = !hasAny || state.isGenerating;
			el.copyAllBtn.disabled = !hasAny;
			el.copyDiscordBtn.disabled = !hasAny;
			el.diffToggleBtn.disabled = !hasAny;
		}

		function renderSectionsOutput(sections, { isStreaming = false, parseFailed = false } = {}) {
			state.sections = sections;
			state.isStreaming = Boolean(isStreaming);
			state.parseFailed = Boolean(parseFailed);
			outputDirty = true;

			if (!state.isOpen) {
				return;
			}
			if (!isStreaming) {
				if (outputRaf) {
					cancelAnimationFrame(outputRaf);
					outputRaf = null;
				}
				flushOutputDom();
				return;
			}
			if (!outputRaf) {
				outputRaf = requestAnimationFrame(flushOutputDom);
			}
		}

		function updateSingleSection(sectionKey, mdText, isStreaming) {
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
			renderSectionsOutput(next, { isStreaming, parseFailed: false });
		}

		async function copySectionToClipboard(mdText, btn, markdownOnly = false) {
			if (!mdText) return;
			const plain = markdownOnly ? String(mdText).trim() : Parser.stripMarkdownBold(mdText);
			const html = Parser.mdToHtmlBold(mdText).replace(/\n/g, '<br>');
			try {
				if (!markdownOnly && window.ClipboardItem && navigator.clipboard?.write) {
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

		function setGenerating(flag) {
			state.isGenerating = flag;
			updateStats();
			const hasAny = Parser.hasAnySection(state.sections);
			el.applyMdtBtn.disabled = !hasAny || flag;
		}

		function triggerGenerate() {
			if (state.isGenerating) {
				callbacks.onAbort?.();
				return;
			}
			const active = getRawInputs();
			if (!active.combined) return;
			callbacks.onGenerate?.({
				input: active.combined,
				reportMode: active.mode,
				mainInput: active.main,
				tacs: active.tacs,
				model: el.modelSelect.value,
				lang: el.langSelect.value,
				autoApply: el.autoApplyChk.checked
			});
		}

		// S2 + B4: Key Manager strictly uses sanitized key summaries + fingerprint IDs (no raw keys!)
		function renderKeyManager() {
			const keys = Array.isArray(state.settings.keys) ? state.settings.keys : [];
			el.keyList.innerHTML = '';

			if (!keys.length) {
				el.keyList.innerHTML = `<div class="tk-hint">${Parser.escHtml(tr('noKeysYet'))}</div>`;
				return;
			}

			for (const entry of keys) {
				const health = state.keyHealth.get(entry.id);
				const row = document.createElement('div');
				row.className = `tk-key-row ${entry.active ? 'active' : ''}`.trim();

				const left = document.createElement('div');
				left.className = 'tk-row';
				left.style.minWidth = '0';

				const provTag = document.createElement('span');
				provTag.className = `tk-tag ${entry.provider === 'groq' ? 'groq' : 'or'}`;
				provTag.textContent = entry.provider === 'groq' ? 'Groq' : (entry.provider === 'openrouter' ? 'OpenRouter' : 'Key');

				const code = document.createElement('span');
				code.className = 'tk-key-code';
				code.textContent = entry.masked;

				left.appendChild(provTag);
				left.appendChild(code);

				if (entry.active) {
					const activeTag = document.createElement('span');
					activeTag.className = 'tk-tag ok';
					activeTag.textContent = tr('keyActiveBadge');
					left.appendChild(activeTag);
				}

				if (entry.cooldownMs > 0) {
					const cdTag = document.createElement('span');
					cdTag.className = `tk-tag ${entry.cooldownReason === 'invalid' ? 'err' : 'warn'}`;
					cdTag.textContent = `${entry.cooldownReason || 'cooldown'} ${Math.ceil(entry.cooldownMs / 1000)}s`;
					left.appendChild(cdTag);
				}

				if (health) {
					const hTag = document.createElement('span');
					hTag.className = `tk-tag ${health.ok ? 'ok' : 'err'}`;
					hTag.textContent = `${health.ok ? '✓' : '✗'} ${health.message}`;
					left.appendChild(hTag);
				}

				const right = document.createElement('div');
				right.className = 'tk-row';
				if (!entry.active) {
					const useBtn = document.createElement('button');
					useBtn.type = 'button';
					useBtn.className = 'tk-btn tk-btn-sm';
					useBtn.textContent = tr('setActive');
					useBtn.addEventListener('click', () => callbacks.onSetActiveKey?.(entry.id));
					right.appendChild(useBtn);
				}

				const rmBtn = document.createElement('button');
				rmBtn.type = 'button';
				rmBtn.className = 'tk-btn tk-btn-sm tk-btn-danger';
				rmBtn.textContent = '×';
				rmBtn.title = tr('remove');
				rmBtn.addEventListener('click', () => {
					state.keyHealth.delete(entry.id);
					callbacks.onRemoveKey?.(entry.id);
				});
				right.appendChild(rmBtn);

				row.appendChild(left);
				row.appendChild(right);
				el.keyList.appendChild(row);
			}
		}

		function applySettingsToUi(settings, overhead = null, { fromStorageEvent = false, forceKeysSync = false } = {}) {
			state.settings = { ...state.settings, ...settings };
			if (overhead) state.promptOverhead = overhead;

			el.modelSelect.value = state.settings.model || 'auto';
			el.langSelect.value = state.settings.lang || 'auto';
			el.autoApplyChk.checked = state.settings.autoApplyOnGenerate !== false;

			// Read-only execution mode indicator
			const isProxy = state.settings.executionMode === 'php-proxy';
			el.execModeBadge.textContent = isProxy ? 'PHP Proxy' : 'Direct AI API';
			el.execModeBadge.className = `tk-tag ${isProxy ? 'groq' : 'or'}`;
			el.proxyHostLabel.textContent = isProxy ? (state.settings.phpProxyHost || '(URL not set)') : '';

			// B3: Do not wipe unsaved Settings form edits when external storage events arrive
			if (!fromStorageEvent || !state.settingsDirty) {
				el.setAutoJoin.checked = state.settings.autoJoinEditor !== false;
				el.setStreamEdit.checked = state.settings.streamEditToMdt !== false;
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

			applyDrawerWidth(state.settings.drawerWidth);
			if (!fromStorageEvent || forceKeysSync || !state.settingsDirty) {
				renderKeyManager();
			} else {
				// Always reflect saved server key list cleanly
				renderKeyManager();
			}

			el.onboardBanner.hidden = !(
				state.settings.executionMode === 'direct' &&
				!state.settings.hasApiKeys
			);
			applyTranslations();
		}

		function renderHistory(items, incidentId = state.currentIncidentId) {
			state.history = Array.isArray(items) ? items : [];
			state.currentIncidentId = incidentId || state.currentIncidentId || '';
			el.histBadge.textContent = String(state.history.length);

			const qText = el.histSearch.value.trim().toLowerCase();
			const filtered = state.history.filter(it => {
				if (state.histFilter === 'standard' && it.reportMode === '90') return false;
				if (state.histFilter === '90' && it.reportMode !== '90') return false;
				if (state.histFilter === 'pinned' && !it.pinned) return false;
				if (state.histFilter === 'incident') {
					const sameId = state.currentIncidentId && it.incidentId === state.currentIncidentId;
					const sameUrl = !state.currentIncidentId && it.incidentUrl === window.location.href;
					if (!sameId && !sameUrl) return false;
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
				const timeStr = Number.isNaN(d.getTime()) ? '' : d.toLocaleString();
				const meta = document.createElement('span');
				meta.className = 'tk-muted';
				meta.textContent = `${item.pinned ? '★ ' : ''}${timeStr}`;
				metaWrap.appendChild(meta);

				if (item.incidentId) {
					const idTag = document.createElement('span');
					idTag.className = 'tk-tag';
					idTag.textContent = `#${item.incidentId}`;
					metaWrap.appendChild(idTag);
				}
				if (item.reportMode === '90') {
					const mTag = document.createElement('span');
					mTag.className = 'tk-tag groq';
					mTag.textContent = '90';
					metaWrap.appendChild(mTag);
				}
				if (item.model) {
					const pricing = Constants.MODEL_PRICING[item.model];
					const modTag = document.createElement('span');
					modTag.className = 'tk-tag';
					modTag.textContent = pricing?.label || item.model.split('/').pop();
					metaWrap.appendChild(modTag);
				}

				const acts = document.createElement('div');
				acts.className = 'tk-row';

				const isExpanded = state.expandedHistIds.has(item.id);
				const prevBtn = document.createElement('button');
				prevBtn.type = 'button';
				prevBtn.className = 'tk-btn tk-btn-sm';
				prevBtn.textContent = isExpanded ? tr('hide') : tr('preview');
				prevBtn.addEventListener('click', () => {
					if (state.expandedHistIds.has(item.id)) state.expandedHistIds.delete(item.id);
					else state.expandedHistIds.add(item.id);
					renderHistory(state.history, state.currentIncidentId);
				});

				const loadBtn = document.createElement('button');
				loadBtn.type = 'button';
				loadBtn.className = 'tk-btn tk-btn-sm';
				loadBtn.textContent = tr('load');
				loadBtn.addEventListener('click', () => {
					loadHistoryItem(item);
					switchTab('editor');
				});

				const applyBtn = document.createElement('button');
				applyBtn.type = 'button';
				applyBtn.className = 'tk-btn tk-btn-sm tk-btn-primary';
				applyBtn.textContent = tr('applyMdt');
				applyBtn.addEventListener('click', () => {
					const parsed = Parser.parseUnifiedToSections(item.output, false);
					renderSectionsOutput(parsed, { isStreaming: false, parseFailed: !Parser.hasAnySection(parsed) });
					callbacks.onApplyToMdt?.(parsed);
				});

				const pinBtn = document.createElement('button');
				pinBtn.type = 'button';
				pinBtn.className = 'tk-btn tk-btn-sm';
				pinBtn.textContent = item.pinned ? '★' : '☆';
				pinBtn.title = item.pinned ? tr('unpin') : tr('pin');
				pinBtn.addEventListener('click', () => callbacks.onTogglePinHistory?.(item.id));

				const delBtn = document.createElement('button');
				delBtn.type = 'button';
				delBtn.className = 'tk-btn tk-btn-sm tk-btn-danger';
				delBtn.textContent = '×';
				delBtn.title = tr('del');
				delBtn.addEventListener('click', () => callbacks.onDeleteHistoryItem?.(item.id));

				acts.appendChild(prevBtn);
				acts.appendChild(loadBtn);
				acts.appendChild(applyBtn);
				acts.appendChild(pinBtn);
				acts.appendChild(delBtn);

				top.appendChild(metaWrap);
				top.appendChild(acts);

				const prev = document.createElement('div');
				prev.className = 'tk-hist-preview';
				prev.textContent = item.incidentTitle ? `${item.incidentTitle} — ${item.input}` : item.input;

				card.appendChild(top);
				card.appendChild(prev);

				if (isExpanded && item.output) {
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

		function loadDraft(draft) {
			if (!draft || typeof draft !== 'object') return;
			// Do not overwrite if officer has already typed notes in the drawer
			const cur = getRawInputs();
			if (cur.combined) return;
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

		// Drag-to-resize drawer width
		(function bindResizer() {
			let dragging = false;
			let lastWidth = 540;
			const onMove = (e) => {
				if (!dragging) return;
				lastWidth = Math.min(780, Math.max(420, window.innerWidth - e.clientX));
				applyDrawerWidth(lastWidth);
			};
			const onUp = () => {
				if (!dragging) return;
				dragging = false;
				el.drawer.classList.remove('resizing');
				window.removeEventListener('pointermove', onMove);
				window.removeEventListener('pointerup', onUp);
				state.settings.drawerWidth = lastWidth;
				callbacks.onQuickSettingChange?.({ drawerWidth: lastWidth });
			};
			el.resizer.addEventListener('pointerdown', (e) => {
				e.preventDefault();
				dragging = true;
				lastWidth = el.drawer.getBoundingClientRect().width;
				el.drawer.classList.add('resizing');
				window.addEventListener('pointermove', onMove);
				window.addEventListener('pointerup', onUp);
			});
		})();

		// B8: Esc only closes drawer in Overlay mode or when focus is inside the drawer
		document.addEventListener('keydown', (e) => {
			if (e.key !== 'Escape' || !state.isOpen) return;
			const isOverlay = state.settings.drawerDocked === false;
			const insideDrawer = typeof e.composedPath === 'function' && e.composedPath().includes(host);
			if (isOverlay || insideDrawer) {
				closeDrawer();
			}
		});

		window.addEventListener('resize', () => {
			if (state.isOpen) syncPagePush();
		});

		// Wire DOM events
		el.closeBtn.addEventListener('click', closeDrawer);
		el.backdrop.addEventListener('click', closeDrawer);
		el.dockBtn.addEventListener('click', () => {
			const nextDocked = !(state.settings.drawerDocked !== false);
			state.settings.drawerDocked = nextDocked;
			syncDockButton();
			callbacks.onQuickSettingChange?.({ drawerDocked: nextDocked });
		});
		el.onboardCta.addEventListener('click', () => switchTab('settings'));

		shadow.querySelectorAll('.tk-tab-btn').forEach(btn => {
			btn.addEventListener('click', () => switchTab(btn.dataset.tab));
		});
		el.modeSeg.addEventListener('click', e => {
			const btn = e.target.closest('button[data-mode]');
			if (!btn || state.isGenerating) return;
			setReportMode(btn.dataset.mode);
			emitDraftUpdate();
		});
		el.stdInput.addEventListener('input', () => {
			updateStats();
			emitDraftUpdate();
		});
		el.robMainInput.addEventListener('input', () => {
			updateStats();
			emitDraftUpdate();
		});
		el.stdInput.addEventListener('keydown', e => {
			if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
				e.preventDefault();
				triggerGenerate();
			}
		});
		el.robMainInput.addEventListener('keydown', e => {
			if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
				e.preventDefault();
				triggerGenerate();
			}
		});
		el.modelSelect.addEventListener('change', () => {
			updateStats();
			callbacks.onQuickSettingChange?.({ model: el.modelSelect.value });
		});
		el.langSelect.addEventListener('change', () => {
			updateStats();
			callbacks.onQuickSettingChange?.({ lang: el.langSelect.value });
		});
		el.autoApplyChk.addEventListener('change', () => {
			updateStats();
			callbacks.onQuickSettingChange?.({ autoApplyOnGenerate: el.autoApplyChk.checked });
		});
		el.collapseInBtn.addEventListener('click', () => setInputCollapsed(!state.inputCollapsed));

		el.addTacBtn.addEventListener('click', () => {
			const maxN = state.tacEntries.reduce((m, t) => Math.max(m, Number(t.num) || 0), 0);
			state.tacEntries.push({ num: Math.min(99, maxN + 1), text: '' });
			renderTacInputs();
			updateStats();
			emitDraftUpdate();
		});
		el.pullMdtBtn.addEventListener('click', () => callbacks.onPullFromMdt?.());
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
			emitDraftUpdate();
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
			emitDraftUpdate();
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
			emitDraftUpdate();
		});
		el.generateBtn.addEventListener('click', triggerGenerate);
		el.applyMdtBtn.addEventListener('click', () => {
			syncEditedOutputsToState();
			callbacks.onApplyToMdt?.(state.sections);
		});
		el.undoMdtBtn.addEventListener('click', () => callbacks.onUndoMdt?.());

		// F2: Sync contenteditable edits back to state.sections preserving **bold**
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

		el.outRs.addEventListener('blur', syncEditedOutputsToState);
		el.outPc.addEventListener('blur', syncEditedOutputsToState);
		el.outNar.addEventListener('blur', syncEditedOutputsToState);

		shadow.querySelectorAll('[data-refine-toggle]').forEach(btn => {
			btn.addEventListener('click', () => {
				const k = btn.dataset.refineToggle;
				const bar = q(`[data-refine-bar="${k}"]`);
				if (bar) bar.hidden = !bar.hidden;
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

		shadow.querySelectorAll('[data-copy-sec]').forEach(btn => {
			btn.addEventListener('click', () => {
				syncEditedOutputsToState();
				const k = btn.dataset.copySec;
				copySectionToClipboard(state.sections[k], btn);
			});
		});

		// History events
		el.histSearch.addEventListener('input', () => {
			if (histSearchTimer) clearTimeout(histSearchTimer);
			histSearchTimer = setTimeout(() => {
				histSearchTimer = null;
				renderHistory(state.history, state.currentIncidentId);
			}, 150);
		});
		el.histFilters.addEventListener('click', (e) => {
			const chip = e.target.closest('[data-filter]');
			if (!chip) return;
			state.histFilter = chip.dataset.filter;
			el.histFilters.querySelectorAll('.tk-chip').forEach(c => c.classList.toggle('on', c === chip));
			renderHistory(state.history, state.currentIncidentId);
		});
		el.clearHistBtn.addEventListener('click', () => {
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
			callbacks.onClearHistory?.();
		});

		// Settings & Write-Only Key Manager events
		el.uiLangSeg.addEventListener('click', (e) => {
			const btn = e.target.closest('[data-uilang]');
			if (!btn) return;
			const nextLang = btn.dataset.uilang === 'en' ? 'en' : 'id';
			state.settings.uiLang = nextLang;
			el.uiLangSeg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.uilang === nextLang));
			applyTranslations();
			renderKeyManager();
			renderHistory(state.history, state.currentIncidentId);
			callbacks.onQuickSettingChange?.({ uiLang: nextLang });
		});

		const submitKeysFromInput = (rawText) => {
			const incoming = Client.normalizeKeyList(rawText);
			if (!incoming.length) return;
			el.addKeyInput.value = '';
			callbacks.onAddKeys?.(incoming, (res) => {
				if (res?.ok) {
					el.settingsMsg.textContent = `+${res.addedCount || incoming.length} key saved.`;
				}
			});
		};

		el.addKeyBtn.addEventListener('click', () => submitKeysFromInput(el.addKeyInput.value));
		el.addKeyInput.addEventListener('keydown', (e) => {
			if (e.key === 'Enter') {
				e.preventDefault();
				submitKeysFromInput(el.addKeyInput.value);
			}
		});
		el.addKeyInput.addEventListener('paste', (e) => {
			const pasted = e.clipboardData?.getData('text') || '';
			if (/[\r\n,]/.test(pasted)) {
				const incoming = Client.normalizeKeyList(pasted);
				if (incoming.length) {
					e.preventDefault();
					submitKeysFromInput(pasted);
				}
			}
		});

		// Track dirty state on Settings inputs (B3 + U3)
		for (const inputEl of [
			el.setAutoJoin, el.setStreamEdit, el.setAutoLeave, el.setStrictMin,
			el.profRank, el.profName, el.profBadge, el.profCallsign, el.profDept
		]) {
			inputEl.addEventListener('input', () => setSettingsDirty(true));
			inputEl.addEventListener('change', () => setSettingsDirty(true));
		}

		const gatherSettingsForm = () => ({
			autoJoinEditor: el.setAutoJoin.checked,
			streamEditToMdt: el.setStreamEdit.checked,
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
		});

		el.saveSettingsBtn.addEventListener('click', () => {
			// Also flush any key sitting in the Add Key box
			if (el.addKeyInput.value.trim()) {
				submitKeysFromInput(el.addKeyInput.value);
			}
			callbacks.onSaveSettings?.(gatherSettingsForm(), (msg) => {
				setSettingsDirty(false);
				el.settingsMsg.textContent = msg;
			});
		});

		el.testAllKeysBtn.addEventListener('click', () => {
			el.settingsMsg.textContent = 'Testing keys...';
			callbacks.onTestKeys?.((res) => {
				state.keyHealth.clear();
				if (Array.isArray(res?.keyResults)) {
					for (const kr of res.keyResults) {
						if (kr.id) state.keyHealth.set(kr.id, kr);
					}
				}
				renderKeyManager();
				el.settingsMsg.textContent = res?.message || (res?.ok ? 'Connected' : 'Failed');
			});
		});

		el.openOptionsBtn.addEventListener('click', () => callbacks.onOpenOptions?.());

		applyTranslations();

		return {
			openDrawer,
			closeDrawer,
			toggleDrawer: () => (state.isOpen ? closeDrawer() : openDrawer('editor')),
			isOpen: () => state.isOpen,
			setStandardInput: (txt) => {
				el.stdInput.value = txt;
				setReportMode('standard');
				updateStats();
				emitDraftUpdate();
			},
			setCode90Inputs: (mainTxt, tacNotes) => {
				el.robMainInput.value = mainTxt || '';
				if (Array.isArray(tacNotes) && tacNotes.length) {
					state.tacEntries = tacNotes.map(t => ({ num: t.num, text: t.text }));
				}
				setReportMode('90');
				updateStats();
				emitDraftUpdate();
			},
			loadDraft,
			setDraftSavedIndicator: () => {
				el.draftBadge.textContent = `· ${tr('draftSaved')}`;
				el.draftBadge.hidden = false;
				if (draftBadgeTimer) clearTimeout(draftBadgeTimer);
				draftBadgeTimer = setTimeout(() => { el.draftBadge.hidden = true; }, 2200);
			},
			setBaselineSections: (baseline) => {
				state.baselineSections = baseline;
				if (state.diffMode) renderDiffPane();
			},
			setStatus,
			setGenerating,
			renderSectionsOutput,
			updateSingleSection,
			getCurrentSections: () => {
				syncEditedOutputsToState();
				return state.sections;
			},
			setTruncatedWarning,
			setFactAudit,
			setActualCost: (txt) => { el.actualCost.textContent = txt || ''; },
			setUndoVisible: (visible) => { el.undoMdtBtn.hidden = !visible; },
			applySettingsToUi,
			renderHistory,
			showToast,
			hideToast
		};
	}

	return {
		createDrawerController
	};
});
