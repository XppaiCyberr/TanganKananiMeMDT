(function (root, factory) {
	const constants = typeof module === 'object' && module.exports && typeof require === 'function'
		? require('./constants.js')
		: root.TKConstants;
	const api = factory(constants);
	if (typeof module === 'object' && module.exports) {
		module.exports = api;
	}
	root.TKAiEngine = api;
})(typeof globalThis !== 'undefined' ? globalThis : self, function (Constants) {
	'use strict';

	const {
		APP_NAME,
		DEFAULT_PROVIDER,
		OPENROUTER_MODEL,
		GROQ_MODEL,
		OPENROUTER_ENDPOINT,
		GROQ_ENDPOINT
	} = Constants;

	const DEFAULT_COOLDOWN_MS = 60_000;
	const DEFAULT_TTFB_TIMEOUT_MS = 25_000;
	const DEFAULT_TOTAL_TIMEOUT_MS = 120_000;
	const DEFAULT_HEARTBEAT_MS = 15_000;

	function normalizeKeyList(raw) {
		const list = Array.isArray(raw)
			? raw
			: String(raw || '').split(/[\r\n,]+/);
		const seen = new Set();
		const out = [];
		for (const item of list) {
			const k = String(item || '').trim().replace(/^["']|["']$/g, '');
			if (k && !k.startsWith('#') && !seen.has(k)) {
				seen.add(k);
				out.push(k);
			}
		}
		return out;
	}

	function detectKeyProvider(key) {
		const k = String(key || '').trim();
		if (k.startsWith('sk-or-')) return 'openrouter';
		if (k.startsWith('gsk_')) return 'groq';
		return 'unknown';
	}

	function maskApiKey(key) {
		const k = String(key || '').trim();
		if (!k) return '';
		if (k.length <= 10) return '••••••';
		const prefixLen = k.startsWith('sk-or-v1-') ? 9 : (k.startsWith('sk-or-') ? 6 : (k.startsWith('gsk_') ? 6 : 5));
		return `${k.slice(0, prefixLen)}••••${k.slice(-4)}`;
	}

	function resolveProviderMode(requestedProvider, requestedModel) {
		const provider = String(requestedProvider || '').trim().toLowerCase();
		const model = String(requestedModel || '').trim();

		if (model.includes(':')) {
			const prefix = model.split(':', 1)[0].trim().toLowerCase();
			if (prefix === 'openrouter' || prefix === 'groq') {
				return prefix;
			}
		}
		if (provider === 'auto' || provider === 'openrouter' || provider === 'groq') {
			return provider;
		}
		if (model && model !== 'auto') {
			if (model === OPENROUTER_MODEL || model.startsWith('google/')) return 'openrouter';
			if (model === GROQ_MODEL) return 'groq';
		}
		return 'auto';
	}

	function parseSelectedModel(rawModel) {
		const raw = String(rawModel || 'auto').trim();
		if (!raw || raw === 'auto') {
			return { provider: 'auto', model: OPENROUTER_MODEL };
		}
		const sep = raw.indexOf(':');
		if (sep > 0) {
			return {
				provider: raw.slice(0, sep).trim().toLowerCase(),
				model: raw.slice(sep + 1).trim()
			};
		}
		return { provider: resolveProviderMode('', raw), model: raw };
	}

	function rotateArray(items, startIndex) {
		if (items.length <= 1) return [...items];
		const s = ((startIndex % items.length) + items.length) % items.length;
		return [...items.slice(s), ...items.slice(0, s)];
	}

	function createCooldownTracker(defaultMs = DEFAULT_COOLDOWN_MS) {
		const map = new Map();

		function markCooldown(key, durationMs = defaultMs, now = Date.now()) {
			if (!key) return;
			map.set(key, now + Math.max(1000, Number(durationMs) || defaultMs));
		}

		function clearCooldown(key) {
			map.delete(key);
		}

		function getRemainingMs(key, now = Date.now()) {
			const until = map.get(key);
			if (!until) return 0;
			const rem = until - now;
			if (rem <= 0) {
				map.delete(key);
				return 0;
			}
			return rem;
		}

		function isCoolingDown(key, now = Date.now()) {
			return getRemainingMs(key, now) > 0;
		}

		function snapshot(now = Date.now()) {
			const out = {};
			for (const [k, until] of map.entries()) {
				const rem = until - now;
				if (rem > 0) out[k] = rem;
				else map.delete(k);
			}
			return out;
		}

		return {
			markCooldown,
			clearCooldown,
			getRemainingMs,
			isCoolingDown,
			snapshot
		};
	}

	/**
	 * Build prioritized attempt queue. Keys currently in 429 cooldown are deprioritized
	 * behind healthy keys of the same provider (and kept at the tail as last-resort fallback).
	 */
	function buildDirectAttemptQueue(mode, apiKeys, keyIndex, requestedModel, options = {}) {
		const cooldowns = options.cooldowns || null;
		const now = options.now ?? Date.now();
		const rotated = rotateArray(apiKeys.map((k, idx) => ({ key: k, origIdx: idx })), keyIndex);
		const openrouterKeys = [];
		const groqKeys = [];

		for (const entry of rotated) {
			const prov = detectKeyProvider(entry.key);
			if (prov === 'openrouter') {
				openrouterKeys.push(entry);
			} else if (prov === 'groq') {
				groqKeys.push(entry);
			} else {
				if (mode === 'groq') groqKeys.push(entry);
				else openrouterKeys.push(entry);
			}
		}

		const partitionHealthy = (entries) => {
			if (!cooldowns) return { healthy: entries, cooled: [] };
			const healthy = [];
			const cooled = [];
			for (const e of entries) {
				if (cooldowns.isCoolingDown(e.key, now)) cooled.push(e);
				else healthy.push(e);
			}
			return { healthy, cooled };
		};

		const primary = DEFAULT_PROVIDER === 'groq' ? 'groq' : 'openrouter';
		const secondary = primary === 'openrouter' ? 'groq' : 'openrouter';
		const providers = mode === 'auto' ? [primary, secondary] : [mode];
		const customModel = requestedModel && requestedModel !== 'auto' ? requestedModel : '';

		const buildEntry = (provider, entry, coolingDown) => {
			if (provider === 'openrouter') {
				return {
					provider: 'openrouter',
					endpoint: OPENROUTER_ENDPOINT,
					model: (mode === 'openrouter' && customModel) ? customModel : OPENROUTER_MODEL,
					apiKey: entry.key,
					keyIdx: entry.origIdx,
					coolingDown
				};
			}
			return {
				provider: 'groq',
				endpoint: GROQ_ENDPOINT,
				model: (mode === 'groq' && customModel) ? customModel : GROQ_MODEL,
				apiKey: entry.key,
				keyIdx: entry.origIdx,
				coolingDown
			};
		};

		const healthyQueue = [];
		const cooledQueue = [];

		for (const provider of providers) {
			const pool = provider === 'openrouter' ? openrouterKeys : groqKeys;
			const { healthy, cooled } = partitionHealthy(pool);
			for (const entry of healthy) healthyQueue.push(buildEntry(provider, entry, false));
			for (const entry of cooled) cooledQueue.push(buildEntry(provider, entry, true));
		}

		return [...healthyQueue, ...cooledQueue];
	}

	function extractErrorMessage(rawText, status) {
		if (rawText) {
			try {
				const parsed = JSON.parse(rawText);
				if (parsed?.error?.message) return String(parsed.error.message);
				if (parsed?.message) return String(parsed.message);
			} catch (_) {
				const trimmed = rawText.trim();
				if (trimmed.length < 300) return trimmed;
			}
		}
		return `Upstream provider returned HTTP ${status}.`;
	}

	function parseRetryAfterMs(headers, fallbackMs = DEFAULT_COOLDOWN_MS) {
		if (!headers || typeof headers.get !== 'function') return fallbackMs;
		const ra = headers.get('Retry-After');
		if (!ra) return fallbackMs;
		const secs = Number(ra);
		if (Number.isFinite(secs) && secs > 0) {
			return Math.min(300_000, Math.max(5_000, Math.round(secs * 1000)));
		}
		const dt = Date.parse(ra);
		if (Number.isFinite(dt)) {
			const diff = dt - Date.now();
			if (diff > 0) return Math.min(300_000, Math.max(5_000, diff));
		}
		return fallbackMs;
	}

	function processSseLine(line, state, onDelta) {
		const trimmed = String(line || '').trim();
		if (!trimmed || trimmed.startsWith(':') || trimmed === 'data: [DONE]') return;
		if (!trimmed.startsWith('data:')) return;
		const payloadStr = trimmed.slice(5).trim();
		if (!payloadStr || payloadStr === '[DONE]') return;

		let json;
		try {
			json = JSON.parse(payloadStr);
		} catch (_) {
			return;
		}
		if (json.error?.message) {
			throw new Error(json.error.message);
		}
		if (json.model) state.usedModel = json.model;
		if (json.usage) state.usage = json.usage;
		else if (json.x_groq?.usage) state.usage = json.x_groq.usage;

		const delta = json.choices?.[0]?.delta?.content || '';
		if (delta) {
			state.fullOutput += delta;
			state.emittedChunks += 1;
			onDelta(delta);
		}
	}

	async function consumeSseResponse({
		response,
		defaultModel,
		provider,
		onEvent,
		signal,
		ttfbTimeoutMs = DEFAULT_TTFB_TIMEOUT_MS,
		heartbeatMs = DEFAULT_HEARTBEAT_MS
	}) {
		if (!response.body) {
			throw new Error('Streaming response body unavailable.');
		}

		const reader = response.body.getReader();
		const decoder = new TextDecoder('utf-8');
		let buffer = '';
		const state = {
			fullOutput: '',
			usedModel: response.headers?.get?.('X-AI-Model') || defaultModel,
			usedProvider: response.headers?.get?.('X-AI-Provider') || provider,
			usage: null,
			emittedChunks: 0
		};

		const emit = (msg) => {
			try { onEvent?.(msg); } catch (_) {}
		};

		emit({ type: 'meta', provider: state.usedProvider, model: state.usedModel });

		let receivedFirstChunk = false;
		let ttfbTimedOut = false;
		let ttfbTimer = null;
		let heartbeatTimer = null;

		const clearTimers = () => {
			if (ttfbTimer) { clearTimeout(ttfbTimer); ttfbTimer = null; }
			if (heartbeatTimer) { clearInterval(heartbeatTimer); heartbeatTimer = null; }
		};

		if (ttfbTimeoutMs > 0) {
			ttfbTimer = setTimeout(() => {
				if (!receivedFirstChunk) {
					ttfbTimedOut = true;
					try { reader.cancel('TTFB timeout'); } catch (_) {}
				}
			}, ttfbTimeoutMs);
		}

		if (heartbeatMs > 0) {
			heartbeatTimer = setInterval(() => {
				emit({ type: 'ping' });
			}, heartbeatMs);
		}

		const emitDelta = (delta) => {
			if (!receivedFirstChunk) {
				receivedFirstChunk = true;
				if (ttfbTimer) { clearTimeout(ttfbTimer); ttfbTimer = null; }
			}
			// Delta-only IPC payload to avoid O(N^2) serialization
			emit({
				type: 'chunk',
				delta,
				model: state.usedModel,
				provider: state.usedProvider
			});
		};

		try {
			while (true) {
				if (signal?.aborted) {
					try { await reader.cancel(); } catch (_) {}
					const err = new Error('Generation aborted.');
					err.name = 'AbortError';
					throw err;
				}
				const { done, value } = await reader.read();
				if (ttfbTimedOut) {
					const err = new Error(`Provider ${state.usedProvider} timed out waiting for first token.`);
					err.code = 'TTFB_TIMEOUT';
					throw err;
				}
				if (done) break;

				buffer += decoder.decode(value, { stream: true });
				const lines = buffer.split('\n');
				buffer = lines.pop() || '';

				for (const line of lines) {
					processSseLine(line, state, emitDelta);
				}
			}

			// Flush remaining UTF-8 bytes and any trailing SSE line without a final newline
			buffer += decoder.decode();
			if (buffer.trim()) {
				for (const line of buffer.split('\n')) {
					processSseLine(line, state, emitDelta);
				}
			}
		} catch (err) {
			if (ttfbTimedOut && err?.code !== 'TTFB_TIMEOUT') {
				const timeoutErr = new Error(`Provider ${state.usedProvider} timed out waiting for first token.`);
				timeoutErr.code = 'TTFB_TIMEOUT';
				timeoutErr.emittedChunks = state.emittedChunks;
				throw timeoutErr;
			}
			if (err && typeof err === 'object') {
				err.emittedChunks = state.emittedChunks;
			}
			throw err;
		} finally {
			clearTimers();
			try { reader.releaseLock(); } catch (_) {}
		}

		const finalOut = state.fullOutput.trim();
		if (!finalOut) {
			const err = new Error('Empty response received from AI provider.');
			err.emittedChunks = state.emittedChunks;
			throw err;
		}

		return {
			fullOutput: finalOut,
			model: state.usedModel,
			provider: state.usedProvider,
			usage: state.usage
		};
	}

	function buildDirectRequestInit(attempt, messages, signal) {
		const headers = {
			'Content-Type': 'application/json',
			'Authorization': `Bearer ${attempt.apiKey}`
		};
		if (attempt.provider === 'openrouter') {
			headers['X-Title'] = APP_NAME;
			headers['HTTP-Referer'] = 'https://mdt.imeroleplay.com';
		}

		const body = {
			model: attempt.model,
			messages,
			temperature: 0.2,
			max_tokens: 4096,
			stream: true
		};
		if (attempt.provider === 'groq') {
			body.stream_options = { include_usage: true };
		} else if (attempt.provider === 'openrouter') {
			body.usage = { include: true };
		}

		return {
			method: 'POST',
			headers,
			body: JSON.stringify(body),
			signal
		};
	}

	async function executeDirectQueue({
		queue,
		messages,
		totalKeys,
		fetchImpl = fetch,
		onEvent,
		onRotateKey,
		cooldowns,
		signal,
		ttfbTimeoutMs = DEFAULT_TTFB_TIMEOUT_MS,
		totalTimeoutMs = DEFAULT_TOTAL_TIMEOUT_MS,
		heartbeatMs = DEFAULT_HEARTBEAT_MS
	}) {
		let lastError = null;

		for (let i = 0; i < queue.length; i++) {
			if (signal?.aborted) {
				const err = new Error('Generation aborted.');
				err.name = 'AbortError';
				throw err;
			}

			const attempt = queue[i];
			const attemptCtrl = new AbortController();
			const onParentAbort = () => attemptCtrl.abort();
			signal?.addEventListener?.('abort', onParentAbort, { once: true });

			let requestTimedOut = false;
			const reqTimer = totalTimeoutMs > 0
				? setTimeout(() => {
					requestTimedOut = true;
					attemptCtrl.abort();
				}, totalTimeoutMs)
				: null;

			try {
				const init = buildDirectRequestInit(attempt, messages, attemptCtrl.signal);
				const response = await fetchImpl(attempt.endpoint, init);

				if (!response.ok) {
					const errText = await response.text().catch(() => '');
					const msg = extractErrorMessage(errText, response.status);
					if (response.status === 429 && cooldowns) {
						cooldowns.markCooldown(attempt.apiKey, parseRetryAfterMs(response.headers));
					}
					lastError = new Error(`[${attempt.provider}] HTTP ${response.status}: ${msg}`);
					const retryable = [401, 402, 403, 408, 429, 500, 502, 503, 504].includes(response.status);
					if (retryable && i < queue.length - 1) {
						if (totalKeys > 1) {
							await onRotateKey?.((attempt.keyIdx + 1) % totalKeys);
						}
						const next = queue[i + 1];
						onEvent?.({
							type: 'retry',
							fromProvider: attempt.provider,
							toProvider: next.provider,
							toModel: next.model,
							reason: `HTTP ${response.status}`
						});
						continue;
					}
					throw lastError;
				}

				cooldowns?.clearCooldown(attempt.apiKey);

				const result = await consumeSseResponse({
					response,
					defaultModel: attempt.model,
					provider: attempt.provider,
					onEvent,
					signal: attemptCtrl.signal,
					ttfbTimeoutMs,
					heartbeatMs
				});

				if (totalKeys > 1) {
					await onRotateKey?.((attempt.keyIdx + 1) % totalKeys);
				}
				return result;
			} catch (err) {
				if (signal?.aborted) {
					const abortErr = new Error('Generation aborted.');
					abortErr.name = 'AbortError';
					throw abortErr;
				}
				const effectiveErr = requestTimedOut
					? new Error(`[${attempt.provider}] Request timed out after ${Math.round(totalTimeoutMs / 1000)}s.`)
					: err;
				lastError = effectiveErr;

				if (i < queue.length - 1) {
					const next = queue[i + 1];
					if (effectiveErr?.emittedChunks > 0) {
						onEvent?.({
							type: 'reset',
							fromProvider: attempt.provider,
							toProvider: next.provider,
							toModel: next.model,
							reason: effectiveErr?.message || 'Stream interrupted'
						});
					} else {
						onEvent?.({
							type: 'retry',
							fromProvider: attempt.provider,
							toProvider: next.provider,
							toModel: next.model,
							reason: effectiveErr?.message || 'Connection error'
						});
					}
					continue;
				}
				throw effectiveErr;
			} finally {
				if (reqTimer) clearTimeout(reqTimer);
				signal?.removeEventListener?.('abort', onParentAbort);
			}
		}

		throw lastError || new Error('All AI providers failed.');
	}

	async function testSingleApiKey(key, fetchImpl = fetch, cooldowns = null) {
		const provider = detectKeyProvider(key);
		const masked = maskApiKey(key);
		const cooldownMs = cooldowns ? cooldowns.getRemainingMs(key) : 0;

		if (provider === 'groq') {
			try {
				const res = await fetchImpl('https://api.groq.com/openai/v1/models', {
					headers: { Authorization: `Bearer ${key}` }
				});
				if (!res.ok) {
					const txt = await res.text().catch(() => '');
					return {
						provider: 'groq',
						masked,
						ok: false,
						cooldownMs,
						message: `HTTP ${res.status}: ${extractErrorMessage(txt, res.status)}`
					};
				}
				return {
					provider: 'groq',
					masked,
					ok: true,
					cooldownMs,
					message: cooldownMs > 0 ? `Valid (cooldown ${Math.ceil(cooldownMs / 1000)}s)` : 'Valid'
				};
			} catch (err) {
				return { provider: 'groq', masked, ok: false, cooldownMs, message: err?.message || 'Network error' };
			}
		}

		try {
			const res = await fetchImpl('https://openrouter.ai/api/v1/auth/key', {
				headers: { Authorization: `Bearer ${key}` }
			});
			if (!res.ok) {
				const txt = await res.text().catch(() => '');
				return {
					provider: 'openrouter',
					masked,
					ok: false,
					cooldownMs,
					message: `HTTP ${res.status}: ${extractErrorMessage(txt, res.status)}`
				};
			}
			const json = await res.json().catch(() => null);
			const data = json?.data || {};
			const label = data.label ? String(data.label) : '';
			const limitRem = typeof data.limit_remaining === 'number' ? data.limit_remaining : null;
			const usage = typeof data.usage === 'number' ? data.usage : null;
			let detail = label || 'Valid';
			if (limitRem !== null) {
				detail += ` · $${limitRem.toFixed(2)} left`;
			} else if (usage !== null) {
				detail += ` · $${usage.toFixed(3)} used`;
			}
			if (cooldownMs > 0) {
				detail += ` · cooldown ${Math.ceil(cooldownMs / 1000)}s`;
			}
			return {
				provider: 'openrouter',
				masked,
				ok: true,
				label,
				limitRemaining: limitRem,
				usage,
				cooldownMs,
				message: detail
			};
		} catch (err) {
			return { provider: 'openrouter', masked, ok: false, cooldownMs, message: err?.message || 'Network error' };
		}
	}

	return {
		DEFAULT_COOLDOWN_MS,
		DEFAULT_TTFB_TIMEOUT_MS,
		DEFAULT_TOTAL_TIMEOUT_MS,
		DEFAULT_HEARTBEAT_MS,
		normalizeKeyList,
		detectKeyProvider,
		maskApiKey,
		resolveProviderMode,
		parseSelectedModel,
		rotateArray,
		createCooldownTracker,
		buildDirectAttemptQueue,
		extractErrorMessage,
		parseRetryAfterMs,
		consumeSseResponse,
		buildDirectRequestInit,
		executeDirectQueue,
		testSingleApiKey
	};
});
