(function (root, factory) {
	root.TKToastUI = factory();
})(typeof globalThis !== 'undefined' ? globalThis : self, function () {
	'use strict';

	const TOAST_CSS = `
		:host {
			all: initial;
			--surface: #101216;
			--elevated: #161920;
			--ink: #f0f3f6;
			--line-strong: #30363d;
			--focus: #58a6ff;
			--ok: #3fb950;
			--h4: #39d353;
			--h3: #26a641;
			--danger: #f85149;
			--sans: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
			font-family: var(--sans);
			color: var(--ink);
		}
		*, *::before, *::after { box-sizing: border-box; }
		[hidden] { display: none !important; }
		button { font: inherit; color: inherit; }
		button:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }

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
		}
		.tk-toast.ok { border-color: rgba(63, 185, 80, 0.55); }
		.tk-toast.err { border-color: rgba(248, 81, 73, 0.65); }
		.tk-toast.busy { border-color: rgba(88, 166, 255, 0.55); }
		.tk-toast-msg { flex: 1; min-width: 0; word-break: break-word; }
		.tk-toast-actions { display: flex; gap: 6px; flex-shrink: 0; flex-wrap: wrap; }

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
			animation: tkToastPulse 1s ease-in-out infinite;
		}
		.tk-dot.err { background: var(--danger); box-shadow: 0 0 8px var(--danger); }

		.tk-btn {
			appearance: none;
			border: 1px solid var(--line-strong);
			background: var(--surface);
			color: var(--ink);
			font-size: 11px;
			font-weight: 500;
			padding: 3px 8px;
			border-radius: 6px;
			cursor: pointer;
			white-space: nowrap;
		}
		.tk-btn:hover:not(:disabled) { border-color: var(--focus); background: var(--elevated); }
		.tk-btn-primary {
			background: var(--h4);
			border-color: var(--h4);
			color: #061409;
			font-weight: 600;
		}
		.tk-btn-primary:hover:not(:disabled) { background: #4ade80; border-color: #4ade80; }
		.tk-btn-danger { color: #ff9c98; border-color: rgba(248, 81, 73, 0.45); }
		.tk-btn-danger:hover:not(:disabled) { border-color: var(--danger); background: rgba(248, 81, 73, 0.16); }

		@keyframes tkToastPulse {
			0%, 100% { opacity: 1; transform: scale(1); }
			50% { opacity: 0.45; transform: scale(0.85); }
		}
		@media (prefers-reduced-motion: reduce) {
			.tk-dot.busy { animation: none; }
		}
	`;

	function createToastController() {
		const host = document.createElement('div');
		host.id = 'tk-xpp-toast-host';
		const shadow = host.attachShadow({ mode: 'closed' });

		const style = document.createElement('style');
		style.textContent = TOAST_CSS;
		shadow.appendChild(style);

		const wrap = document.createElement('div');
		wrap.innerHTML = `
			<div class="tk-toast" id="tkToast" hidden role="status" aria-live="polite">
				<span class="tk-dot" id="tkToastDot"></span>
				<span class="tk-toast-msg" id="tkToastMsg"></span>
				<div class="tk-toast-actions" id="tkToastActions"></div>
			</div>
		`;
		shadow.appendChild(wrap);
		document.documentElement.appendChild(host);

		const toastEl = shadow.querySelector('#tkToast');
		const dotEl = shadow.querySelector('#tkToastDot');
		const msgEl = shadow.querySelector('#tkToastMsg');
		const actionsEl = shadow.querySelector('#tkToastActions');
		let timer = null;

		function hideToast() {
			if (timer) {
				clearTimeout(timer);
				timer = null;
			}
			toastEl.hidden = true;
		}

		function showToast(message, kind = '', actions = [], autoHideMs = 0) {
			if (timer) {
				clearTimeout(timer);
				timer = null;
			}
			toastEl.hidden = false;
			toastEl.className = `tk-toast ${kind}`.trim();
			dotEl.className = `tk-dot ${kind}`.trim();
			msgEl.textContent = message;
			actionsEl.innerHTML = '';

			for (const act of actions) {
				const btn = document.createElement('button');
				btn.type = 'button';
				btn.className = `tk-btn ${act.primary ? 'tk-btn-primary' : ''} ${act.danger ? 'tk-btn-danger' : ''}`.trim();
				btn.textContent = act.label;
				btn.addEventListener('click', act.onClick);
				actionsEl.appendChild(btn);
			}

			const closeBtn = document.createElement('button');
			closeBtn.type = 'button';
			closeBtn.className = 'tk-btn';
			closeBtn.setAttribute('aria-label', 'Close notification');
			closeBtn.textContent = '×';
			closeBtn.addEventListener('click', hideToast);
			actionsEl.appendChild(closeBtn);

			if (autoHideMs > 0) {
				timer = setTimeout(hideToast, autoHideMs);
			}
		}

		return {
			showToast,
			hideToast
		};
	}

	return {
		createToastController
	};
});
