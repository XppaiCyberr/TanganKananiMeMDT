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
	const INVALID_KEY_COOLDOWN_MS = 30 * 60_000; // 30m for 401/403
	const NO_CREDIT_COOLDOWN_MS = 10 * 60_000;   // 10m for 402
	const DEFAULT_HEADER_TIMEOUT_MS = 15_000;
	const DEFAULT_TTFB_TIMEOUT_MS = 25_000;
	const DEFAULT_IDLE_TIMEOUT_MS = 30_000;
	const DEFAULT_TOTAL_TIMEOUT_MS = 300_000;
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

	function stripThinkBlocks(text) {
		const raw = String(text || '');
		// Remove closed <think>...</think> blocks, and any unclosed trailing <think>... block
		return raw
			.replace(/<think>[\s\S]*?<\/think>/gi, '')
			.replace(/<think>[\s\S]*$/gi, '');
	}

	function computeMaxTokens(reportMode = 'standard', tacCount = 0) {
		if (reportMode === 'refine') return 1536;
		if (reportMode === '90') {
			const n = Math.max(0, parseInt(tacCount, 10) || 0);
			return Math.min(8192, Math.max(3072, 2048 + 700 * n));
		}
		return 3072;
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
		const map = new Map(); // key -> { until, reason }

		function markCooldown(key, durationMs = defaultMs, reasonOrNow = 'rate-limited', maybeNow = undefined) {
			if (!key) return;
			// Backwards-compatible signature: markCooldown(key, durationMs, now) or (key, durationMs, reason, now)
			let reason = 'rate-limited';
			let now = Date.now();
			if (typeof reasonOrNow === 'number') {
				now = reasonOrNow;
			} else {
				reason = String(reasonOrNow || 'rate-limited');
				if (typeof maybeNow === 'number') now = maybeNow;
			}
			map.set(key, {
				until: now + Math.max(1000, Number(durationMs) || defaultMs),
				reason
			});
		}

		function clearCooldown(key) {
			map.delete(key);
		}

		function getCooldownInfo(key, now = Date.now()) {
			const entry = map.get(key);
			if (!entry) return { remainingMs: 0, reason: '' };
			const rem = entry.until - now;
			if (rem <= 0) {
				map.delete(key);
				return { remainingMs: 0, reason: '' };
			}
			return { remainingMs: rem, reason: entry.reason || 'rate-limited' };
		}

		function getRemainingMs(key, now = Date.now()) {
			return getCooldownInfo(key, now).remainingMs;
		}

		function isCoolingDown(key, now = Date.now()) {
			return getRemainingMs(key, now) > 0;
		}

		function snapshot(now = Date.now()) {
			const out = {};
			for (const [k, entry] of map.entries()) {
				const rem = entry.until - now;
				if (rem > 0) {
					out[k] = { remainingMs: rem, reason: entry.reason || 'rate-limited' };
				} else {
					map.delete(k);
				}
			}
			return out;
		}

		function exportState(now = Date.now()) {
			const out = {};
			for (const [k, entry] of map.entries()) {
				if (entry.until > now) {
					out[k] = { until: entry.until, reason: entry.reason || 'rate-limited' };
				}
			}
			return out;
		}

		function importState(saved, now = Date.now()) {
			map.clear();
			if (!saved || typeof saved !== 'object') return;
			for (const [k, entry] of Object.entries(saved)) {
				if (entry && typeof entry.until === 'number' && entry.until > now) {
					map.set(k, { until: entry.until, reason: String(entry.reason || 'rate-limited') });
				}
			}
		}

		return {
			markCooldown,
			clearCooldown,
			getCooldownInfo,
			getRemainingMs,
			isCoolingDown,
			snapshot,
			exportState,
			importState
		};
	}

	/**
	 * Build prioritized attempt queue. Keys currently in cooldown (429 / 401 / 402)
	 * are deprioritized behind healthy keys and kept at the tail as last-resort fallback.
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

	function classifyStatusCooldown(status, headers) {
		if (status === 429) {
			return { durationMs: parseRetryAfterMs(headers), reason: 'rate-limited' };
		}
		if (status === 401 || status === 403) {
			return { durationMs: INVALID_KEY_COOLDOWN_MS, reason: 'invalid' };
		}
		if (status === 402) {
			return { durationMs: NO_CREDIT_COOLDOWN_MS, reason: 'no-credit' };
		}
		return null;
	}

	function processSseLine(line, state, onDelta, onActivity) {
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

		const choice = json.choices?.[0];
		if (choice?.finish_reason) {
			state.finishReason = String(choice.finish_reason);
		}

		const reasoning = choice?.delta?.reasoning || choice?.delta?.reasoning_content || '';
		if (reasoning) {
			onActivity?.();
		}

		const delta = choice?.delta?.content || '';
		if (delta) {
			onActivity?.();
			state.rawOutput += delta;
			const nextClean = stripThinkBlocks(state.rawOutput);
			if (nextClean.length > state.cleanOutput.length) {
				const cleanDelta = nextClean.slice(state.cleanOutput.length);
				state.cleanOutput = nextClean;
				state.emittedChunks += 1;
				onDelta(cleanDelta);
			}
		}
	}

	async function consumeSseResponse({
		response,
		defaultModel,
		provider,
		onEvent,
		signal,
		ttfbTimeoutMs = DEFAULT_TTFB_TIMEOUT_MS,
		idleTimeoutMs = DEFAULT_IDLE_TIMEOUT_MS,
		heartbeatMs = DEFAULT_HEARTBEAT_MS,
		onHeartbeat = null
	}) {
		if (!response.body) {
			throw new Error('Streaming response body unavailable.');
		}

		const reader = response.body.getReader();
		const decoder = new TextDecoder('utf-8');
		let buffer = '';
		const state = {
			rawOutput: '',
			cleanOutput: '',
			usedModel: response.headers?.get?.('X-AI-Model') || defaultModel,
			usedProvider: response.headers?.get?.('X-AI-Provider') || provider,
			usage: null,
			finishReason: null,
			emittedChunks: 0
		};

		const emit = (msg) => {
			try { onEvent?.(msg); } catch (_) {}
		};

		emit({ type: 'meta', provider: state.usedProvider, model: state.usedModel });

		let receivedAnyActivity = false;
		let timeoutCode = null;
		let ttfbTimer = null;
		let idleTimer = null;
		let heartbeatTimer = null;

		const clearTimers = () => {
			if (ttfbTimer) { clearTimeout(ttfbTimer); ttfbTimer = null; }
			if (idleTimer) { clearTimeout(idleTimer); idleTimer = null; }
			if (heartbeatTimer) { clearInterval(heartbeatTimer); heartbeatTimer = null; }
		};

		const resetIdleTimer = () => {
			if (idleTimer) { clearTimeout(idleTimer); idleTimer = null; }
			if (idleTimeoutMs > 0) {
				idleTimer = setTimeout(() => {
					timeoutCode = 'IDLE_TIMEOUT';
					try { reader.cancel('Stream idle timeout'); } catch (_) {}
				}, idleTimeoutMs);
			}
		};

		if (ttfbTimeoutMs > 0) {
			ttfbTimer = setTimeout(() => {
				if (!receivedAnyActivity) {
					timeoutCode = 'TTFB_TIMEOUT';
					try { reader.cancel('TTFB timeout'); } catch (_) {}
				}
			}, ttfbTimeoutMs);
		}

		if (heartbeatMs > 0) {
			heartbeatTimer = setInterval(() => {
				emit({ type: 'ping' });
				try { onHeartbeat?.(); } catch (_) {}
			}, heartbeatMs);
		}

		const markActivity = () => {
			if (!receivedAnyActivity) {
				receivedAnyActivity = true;
				if (ttfbTimer) { clearTimeout(ttfbTimer); ttfbTimer = null; }
			}
			resetIdleTimer();
		};

		const emitDelta = (delta) => {
			emit({
				type: 'chunk',
				delta,
				model: state.usedModel,
				provider: state.usedProvider
			});
		};

		const makeTimeoutError = (code) => {
			const msg = code === 'IDLE_TIMEOUT'
				? `Provider ${state.usedProvider} stalled mid-stream (${Math.round(idleTimeoutMs / 1000)}s idle).`
				: `Provider ${state.usedProvider} timed out waiting for first token.`;
			const err = new Error(msg);
			err.code = code;
			err.emittedChunks = state.emittedChunks;
			return err;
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
				if (timeoutCode) {
					throw makeTimeoutError(timeoutCode);
				}
				if (done) break;

				buffer += decoder.decode(value, { stream: true });
				const lines = buffer.split('\n');
				buffer = lines.pop() || '';

				for (const line of lines) {
					processSseLine(line, state, emitDelta, markActivity);
				}
			}

			// Flush remaining UTF-8 bytes and any trailing SSE line without a final newline
			buffer += decoder.decode();
			if (buffer.trim()) {
				for (const line of buffer.split('\n')) {
					processSseLine(line, state, emitDelta, markActivity);
				}
			}
		} catch (err) {
			if (timeoutCode && err?.code !== timeoutCode) {
				throw makeTimeoutError(timeoutCode);
			}
			if (err && typeof err === 'object') {
				err.emittedChunks = state.emittedChunks;
			}
			throw err;
		} finally {
			clearTimers();
			try { reader.releaseLock(); } catch (_) {}
		}

		const finalOut = stripThinkBlocks(state.rawOutput).trim();
		if (!finalOut) {
			const err = new Error('Empty response received from AI provider.');
			err.emittedChunks = state.emittedChunks;
			throw err;
		}

		return {
			fullOutput: finalOut,
			model: state.usedModel,
			provider: state.usedProvider,
			usage: state.usage,
			finishReason: state.finishReason,
			truncated: state.finishReason === 'length'
		};
	}

	function buildDirectRequestInit(attempt, messages, signal, options = {}) {
		const headers = {
			'Content-Type': 'application/json',
			'Authorization': `Bearer ${attempt.apiKey}`
		};
		if (attempt.provider === 'openrouter') {
			headers['X-Title'] = APP_NAME;
			headers['HTTP-Referer'] = 'https://mdt.imeroleplay.com';
		}

		const maxTokens = Number(options.maxTokens) > 0 ? Number(options.maxTokens) : 3072;
		const body = {
			model: attempt.model,
			messages,
			temperature: 0.2,
			max_tokens: maxTokens,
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
		maxTokens = 3072,
		fetchImpl = fetch,
		onEvent,
		onRotateKey,
		onCooldownChange,
		onHeartbeat,
		cooldowns,
		signal,
		headerTimeoutMs = DEFAULT_HEADER_TIMEOUT_MS,
		ttfbTimeoutMs = DEFAULT_TTFB_TIMEOUT_MS,
		idleTimeoutMs = DEFAULT_IDLE_TIMEOUT_MS,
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

			let headerTimedOut = false;
			let totalTimedOut = false;
			const headerTimer = headerTimeoutMs > 0
				? setTimeout(() => {
					headerTimedOut = true;
					attemptCtrl.abort();
				}, headerTimeoutMs)
				: null;
			const totalTimer = totalTimeoutMs > 0
				? setTimeout(() => {
					totalTimedOut = true;
					attemptCtrl.abort();
				}, totalTimeoutMs)
				: null;

			try {
				const init = buildDirectRequestInit(attempt, messages, attemptCtrl.signal, { maxTokens });
				const response = await fetchImpl(attempt.endpoint, init);
				if (headerTimer) clearTimeout(headerTimer);

				if (!response.ok) {
					const errText = await response.text().catch(() => '');
					const msg = extractErrorMessage(errText, response.status);
					const cd = classifyStatusCooldown(response.status, response.headers);
					if (cd && cooldowns) {
						cooldowns.markCooldown(attempt.apiKey, cd.durationMs, cd.reason);
						await onCooldownChange?.();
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

				if (cooldowns?.isCoolingDown(attempt.apiKey)) {
					cooldowns.clearCooldown(attempt.apiKey);
					await onCooldownChange?.();
				}

				const result = await consumeSseResponse({
					response,
					defaultModel: attempt.model,
					provider: attempt.provider,
					onEvent,
					signal: attemptCtrl.signal,
					ttfbTimeoutMs,
					idleTimeoutMs,
					heartbeatMs,
					onHeartbeat
				});

				if (totalKeys > 1) {
					await onRotateKey?.((attempt.keyIdx + 1) % totalKeys);
				}
				return result;
			} catch (err) {
				if (headerTimer) clearTimeout(headerTimer);
				if (signal?.aborted) {
					const abortErr = new Error('Generation aborted.');
					abortErr.name = 'AbortError';
					throw abortErr;
				}
				let effectiveErr = err;
				if (headerTimedOut) {
					effectiveErr = new Error(`[${attempt.provider}] No response headers after ${Math.round(headerTimeoutMs / 1000)}s.`);
					effectiveErr.code = 'HEADER_TIMEOUT';
				} else if (totalTimedOut) {
					effectiveErr = new Error(`[${attempt.provider}] Request exceeded total cap of ${Math.round(totalTimeoutMs / 1000)}s.`);
					effectiveErr.code = 'TOTAL_TIMEOUT';
				}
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
				if (headerTimer) clearTimeout(headerTimer);
				if (totalTimer) clearTimeout(totalTimer);
				signal?.removeEventListener?.('abort', onParentAbort);
			}
		}

		throw lastError || new Error('All AI providers failed.');
	}

	async function testSingleApiKey(key, fetchImpl = fetch, cooldowns = null) {
		const provider = detectKeyProvider(key);
		const masked = maskApiKey(key);
		const cdInfo = cooldowns ? cooldowns.getCooldownInfo(key) : { remainingMs: 0, reason: '' };
		const cooldownMs = cdInfo.remainingMs;
		const cooldownReason = cdInfo.reason;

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
						cooldownReason,
						message: `HTTP ${res.status}: ${extractErrorMessage(txt, res.status)}`
					};
				}
				return {
					provider: 'groq',
					masked,
					ok: true,
					cooldownMs,
					cooldownReason,
					message: cooldownMs > 0 ? `Valid (${cooldownReason} ${Math.ceil(cooldownMs / 1000)}s)` : 'Valid'
				};
			} catch (err) {
				return { provider: 'groq', masked, ok: false, cooldownMs, cooldownReason, message: err?.message || 'Network error' };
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
					cooldownReason,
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
				detail += ` · ${cooldownReason} ${Math.ceil(cooldownMs / 1000)}s`;
			}
			return {
				provider: 'openrouter',
				masked,
				ok: true,
				label,
				limitRemaining: limitRem,
				usage,
				cooldownMs,
				cooldownReason,
				message: detail
			};
		} catch (err) {
			return { provider: 'openrouter', masked, ok: false, cooldownMs, cooldownReason, message: err?.message || 'Network error' };
		}
	}

	return {
		DEFAULT_COOLDOWN_MS,
		INVALID_KEY_COOLDOWN_MS,
		NO_CREDIT_COOLDOWN_MS,
		DEFAULT_HEADER_TIMEOUT_MS,
		DEFAULT_TTFB_TIMEOUT_MS,
		DEFAULT_IDLE_TIMEOUT_MS,
		DEFAULT_TOTAL_TIMEOUT_MS,
		DEFAULT_HEARTBEAT_MS,
		normalizeKeyList,
		detectKeyProvider,
		maskApiKey,
		stripThinkBlocks,
		computeMaxTokens,
		resolveProviderMode,
		parseSelectedModel,
		rotateArray,
		createCooldownTracker,
		buildDirectAttemptQueue,
		extractErrorMessage,
		parseRetryAfterMs,
		classifyStatusCooldown,
		consumeSseResponse,
		buildDirectRequestInit,
		executeDirectQueue,
		testSingleApiKey
	};
});
