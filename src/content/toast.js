(function (root, factory) {
	root.TKToastUI = factory();
})(typeof globalThis !== 'undefined' ? globalThis : self, function () {
	'use strict';

	const ICONS = {
		ok: '<svg class="tk-ico tk-ico-ok" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polyline points="8.5 12.5 11 15 15.5 9.5"/></svg>',
		err: '<svg class="tk-ico tk-ico-err" viewBox="0 0 24 24" aria-hidden="true"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
		busy: '<svg class="tk-ico tk-ico-busy" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>',
		default: '<svg class="tk-ico tk-ico-info" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>',
		close: '<svg class="tk-ico tk-ico-xs" viewBox="0 0 24 24" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>'
	};

	const TOAST_CSS = `
		:host {
			all: initial;
			color-scheme: dark;
			--surface: #11151d;
			--elevated: #171c26;
			--ink: #f1f5f9;
			--soft: #9aa7b8;
			--line-strong: #323c4e;
			--focus: #60a5fa;
			--ok: #3fb950;
			--ok-text: #4ade80;
			--h4: #39d353;
			--h3: #26a641;
			--danger: #f85149;
			--danger-text: #ff9c98;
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
			background: rgba(17, 21, 29, 0.96);
			color: var(--ink);
			border: 1px solid var(--line-strong);
			border-radius: 10px;
			padding: 10px 14px;
			font-size: 12.5px;
			line-height: 1.45;
			box-shadow: 0 12px 32px rgba(0, 0, 0, 0.58);
			backdrop-filter: blur(10px);
			animation: tkToastEnter 160ms cubic-bezier(0.2, 0.8, 0.2, 1);
		}
		.tk-toast.ok { border-color: rgba(63, 185, 80, 0.55); }
		.tk-toast.err { border-color: rgba(248, 81, 73, 0.65); }
		.tk-toast.busy { border-color: rgba(96, 165, 250, 0.55); }
		.tk-toast-icon { display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
		.tk-toast-msg { flex: 1; min-width: 0; overflow-wrap: anywhere; }
		.tk-toast-actions { display: flex; align-items: center; gap: 6px; flex-shrink: 0; flex-wrap: wrap; }

		.tk-ico {
			display: inline-block;
			width: 15px;
			height: 15px;
			stroke: currentColor;
			fill: none;
			stroke-width: 1.85;
			stroke-linecap: round;
			stroke-linejoin: round;
		}
		.tk-ico-xs { width: 12px; height: 12px; }
		.tk-ico-ok { color: var(--ok-text); }
		.tk-ico-err { color: var(--danger-text); }
		.tk-ico-info { color: var(--soft); }
		.tk-ico-busy { color: var(--focus); animation: tkToastSpin 0.9s linear infinite; }

		.tk-btn {
			appearance: none;
			display: inline-flex;
			align-items: center;
			justify-content: center;
			min-height: 24px;
			border: 1px solid var(--line-strong);
			background: var(--elevated);
			color: var(--ink);
			font-size: 11px;
			font-weight: 500;
			padding: 3px 9px;
			border-radius: 6px;
			cursor: pointer;
			touch-action: manipulation;
			white-space: nowrap;
			transition: border-color 110ms ease, background-color 110ms ease, transform 110ms ease;
		}
		.tk-btn:hover:not(:disabled) { border-color: var(--focus); background: #1e2533; }
		.tk-btn:active:not(:disabled) { transform: scale(0.98); }
		.tk-btn-icon { width: 24px; min-width: 24px; padding: 0; background: transparent; color: var(--soft); }
		.tk-btn-icon:hover:not(:disabled) { color: var(--ink); }
		.tk-btn-primary {
			background: var(--h4);
			border-color: var(--h4);
			color: #051608;
			font-weight: 600;
		}
		.tk-btn-primary:hover:not(:disabled) { background: #4ade80; border-color: #4ade80; }
		.tk-btn-danger { background: transparent; color: var(--danger-text); border-color: rgba(248, 81, 73, 0.45); }
		.tk-btn-danger:hover:not(:disabled) { border-color: var(--danger); background: rgba(248, 81, 73, 0.16); }

		@keyframes tkToastEnter {
			from { opacity: 0; transform: translateY(6px); }
			to { opacity: 1; transform: translateY(0); }
		}
		@keyframes tkToastSpin {
			to { transform: rotate(360deg); }
		}
		@media (prefers-reduced-motion: reduce) {
			.tk-toast { animation: none; }
			.tk-ico-busy { animation: none; }
			.tk-btn { transition: none; }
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
			<div class="tk-toast" id="tkToast" hidden role="status" aria-live="polite" aria-atomic="true">
				<span class="tk-toast-icon" id="tkToastIcon"></span>
				<span class="tk-toast-msg" id="tkToastMsg"></span>
				<div class="tk-toast-actions" id="tkToastActions"></div>
			</div>
		`;
		shadow.appendChild(wrap);
		document.documentElement.appendChild(host);

		const toastEl = shadow.querySelector('#tkToast');
		const iconEl = shadow.querySelector('#tkToastIcon');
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
			const isErr = kind === 'err';
			toastEl.setAttribute('role', isErr ? 'alert' : 'status');
			toastEl.setAttribute('aria-live', isErr ? 'assertive' : 'polite');
			iconEl.innerHTML = ICONS[kind] || ICONS.default;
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
			closeBtn.className = 'tk-btn tk-btn-icon';
			closeBtn.setAttribute('aria-label', 'Close notification');
			closeBtn.innerHTML = ICONS.close;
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
