import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Engine = require('../src/shared/ai-engine.js');

function makeSseResponse(chunks, { status = 200, headers = {} } = {}) {
	const encoder = new TextEncoder();
	let idx = 0;
	const stream = new ReadableStream({
		async pull(controller) {
			if (idx >= chunks.length) {
				controller.close();
				return;
			}
			const chunk = chunks[idx++];
			if (typeof chunk === 'function') {
				await chunk(controller, encoder);
			} else {
				controller.enqueue(encoder.encode(chunk));
			}
		}
	});
	return {
		ok: status >= 200 && status < 300,
		status,
		headers: new Headers(headers),
		body: stream,
		text: async () => ''
	};
}

test('maskApiKey and detectKeyProvider handle OpenRouter, Groq, and short keys safely', () => {
	assert.equal(Engine.detectKeyProvider('sk-or-v1-1234567890abcdef'), 'openrouter');
	assert.equal(Engine.detectKeyProvider('gsk_1234567890abcdef'), 'groq');
	assert.equal(Engine.detectKeyProvider('other-key'), 'unknown');

	assert.equal(Engine.maskApiKey('sk-or-v1-1234567890abcdef'), 'sk-or-v1-••••cdef');
	assert.equal(Engine.maskApiKey('gsk_1234567890abcdef'), 'gsk_12••••cdef');
	assert.equal(Engine.maskApiKey('short'), '••••••');
});

test('buildDirectAttemptQueue deprioritizes keys currently in 429 cooldown', () => {
	const cooldowns = Engine.createCooldownTracker(60_000);
	const now = 1_000_000;
	cooldowns.markCooldown('sk-or-v1-keyA', 30_000, now);

	const queue = Engine.buildDirectAttemptQueue(
		'auto',
		['sk-or-v1-keyA', 'sk-or-v1-keyB', 'gsk_keyC'],
		0,
		'auto',
		{ cooldowns, now }
	);

	assert.deepEqual(
		queue.map(q => ({ key: q.apiKey, coolingDown: q.coolingDown })),
		[
			{ key: 'sk-or-v1-keyB', coolingDown: false },
			{ key: 'gsk_keyC', coolingDown: false },
			{ key: 'sk-or-v1-keyA', coolingDown: true }
		]
	);
});

test('consumeSseResponse emits delta-only chunks and flushes trailing line without newline', async () => {
	const events = [];
	const response = makeSseResponse([
		'data: {"model":"google/gemma-4-31b-it","choices":[{"delta":{"content":"Reasonable "}}]}\n',
		'data: {"choices":[{"delta":{"content":"Suspicion:"}}]}\n',
		// Deliberately NO trailing newline on the final SSE frame
		'data: {"choices":[{"delta":{"content":" Done."}}],"usage":{"prompt_tokens":120,"completion_tokens":35}}'
	]);

	const res = await Engine.consumeSseResponse({
		response,
		defaultModel: 'google/gemma-4-31b-it',
		provider: 'openrouter',
		onEvent: (ev) => events.push(ev),
		ttfbTimeoutMs: 5000,
		heartbeatMs: 0
	});

	assert.equal(res.fullOutput, 'Reasonable Suspicion: Done.');
	assert.deepEqual(res.usage, { prompt_tokens: 120, completion_tokens: 35 });

	const chunkEvents = events.filter(e => e.type === 'chunk');
	assert.equal(chunkEvents.length, 3);
	assert.equal(chunkEvents[0].delta, 'Reasonable ');
	assert.equal(chunkEvents[2].delta, ' Done.');
	assert.equal('fullOutput' in chunkEvents[0], false, 'chunk events must be delta-only');
});

test('consumeSseResponse throws TTFB_TIMEOUT if provider stalls before first token', async () => {
	const stalledStream = new ReadableStream({
		start() {
			// Never enqueues anything
		}
	});
	const response = {
		ok: true,
		status: 200,
		headers: new Headers(),
		body: stalledStream
	};

	await assert.rejects(
		() => Engine.consumeSseResponse({
			response,
			defaultModel: 'google/gemma-4-31b-it',
			provider: 'openrouter',
			onEvent: () => {},
			ttfbTimeoutMs: 40,
			heartbeatMs: 0
		}),
		(err) => err?.code === 'TTFB_TIMEOUT'
	);
});

test('executeDirectQueue handles 429 cooldown failover and mid-stream reset cleanly', async () => {
	const cooldowns = Engine.createCooldownTracker(60_000);
	const events = [];
	const rotatedTo = [];
	const capturedBodies = [];

	let callCount = 0;
	const fakeFetch = async (_url, init) => {
		callCount += 1;
		capturedBodies.push(JSON.parse(init.body));
		if (callCount === 1) {
			return {
				ok: false,
				status: 429,
				headers: new Headers({ 'Retry-After': '45' }),
				text: async () => JSON.stringify({ error: { message: 'Rate limited' } })
			};
		}
		if (callCount === 2) {
			// Emits 1 partial chunk then errors mid-stream
			return makeSseResponse([
				'data: {"choices":[{"delta":{"content":"Partial..."}}]}\n',
				async (controller) => {
					controller.error(new Error('Upstream reset'));
				}
			]);
		}
		return makeSseResponse([
			'data: {"choices":[{"delta":{"content":"Clean backup output"}}]}\n',
			'data: [DONE]\n'
		]);
	};

	const queue = Engine.buildDirectAttemptQueue(
		'auto',
		['sk-or-v1-first', 'sk-or-v1-second', 'gsk_backup'],
		0,
		'auto',
		{ cooldowns }
	);

	const res = await Engine.executeDirectQueue({
		queue,
		messages: [{ role: 'user', content: 'notes' }],
		totalKeys: 3,
		fetchImpl: fakeFetch,
		onEvent: (ev) => events.push(ev),
		onRotateKey: async (idx) => rotatedTo.push(idx),
		cooldowns,
		ttfbTimeoutMs: 2000,
		totalTimeoutMs: 5000,
		heartbeatMs: 0
	});

	assert.equal(res.fullOutput, 'Clean backup output');
	assert.equal(res.provider, 'groq');
	assert.equal(cooldowns.isCoolingDown('sk-or-v1-first'), true);
	assert.ok(events.some(e => e.type === 'retry' && e.reason === 'HTTP 429'));
	assert.ok(events.some(e => e.type === 'reset' && e.toProvider === 'groq'));
	assert.deepEqual(capturedBodies[0].usage, { include: true });
	assert.deepEqual(capturedBodies[2].stream_options, { include_usage: true });
	assert.ok(rotatedTo.length >= 2);
});

test('testSingleApiKey reports OpenRouter remaining limit and Groq validity', async () => {
	const fakeFetch = async (url) => {
		if (url.includes('openrouter.ai')) {
			return {
				ok: true,
				status: 200,
				json: async () => ({ data: { label: 'Main Key', limit_remaining: 4.25, usage: 0.75 } })
			};
		}
		return { ok: true, status: 200, text: async () => '' };
	};

	const orRes = await Engine.testSingleApiKey('sk-or-v1-1234567890abcd', fakeFetch);
	assert.equal(orRes.ok, true);
	assert.equal(orRes.provider, 'openrouter');
	assert.match(orRes.message, /Main Key/);
	assert.match(orRes.message, /\$4\.25 left/);

	const groqRes = await Engine.testSingleApiKey('gsk_1234567890abcd', fakeFetch);
	assert.equal(groqRes.ok, true);
	assert.equal(groqRes.provider, 'groq');
});

test('consumeSseResponse detects finish_reason length truncation and strips <think> blocks (B7/R5)', async () => {
	const events = [];
	const response = makeSseResponse([
		'data: {"choices":[{"delta":{"reasoning":"analyzing notes..."}}]}\n',
		'data: {"choices":[{"delta":{"content":"<think>draft</think>Reasonable Suspicion:\\nObserved **suspect**."}}]}\n',
		'data: {"choices":[{"delta":{"content":" Cut off here"},"finish_reason":"length"}]}\n'
	]);

	const res = await Engine.consumeSseResponse({
		response,
		defaultModel: 'qwen/qwen3.8-27b',
		provider: 'groq',
		onEvent: (ev) => events.push(ev),
		ttfbTimeoutMs: 5000,
		idleTimeoutMs: 5000,
		heartbeatMs: 0
	});

	assert.equal(res.truncated, true);
	assert.equal(res.finishReason, 'length');
	assert.doesNotMatch(res.fullOutput, /<think>/);
	assert.match(res.fullOutput, /^Reasonable Suspicion:/);
});

test('consumeSseResponse enforces mid-stream idle timeout while allowing steady long streams (B6)', async () => {
	// Steady stream: 3 chunks spaced 25ms apart (> idleTimeoutMs=50ms total, each gap < 50ms)
	const steady = makeSseResponse([
		'data: {"choices":[{"delta":{"content":"A"}}]}\n',
		async (controller, encoder) => {
			await new Promise(r => setTimeout(r, 25));
			controller.enqueue(encoder.encode('data: {"choices":[{"delta":{"content":"B"}}]}\n'));
		},
		async (controller, encoder) => {
			await new Promise(r => setTimeout(r, 25));
			controller.enqueue(encoder.encode('data: {"choices":[{"delta":{"content":"C"}}]}\n'));
		}
	]);
	const steadyRes = await Engine.consumeSseResponse({
		response: steady,
		defaultModel: 'google/gemma-4-31b-it',
		provider: 'openrouter',
		onEvent: () => {},
		ttfbTimeoutMs: 200,
		idleTimeoutMs: 55,
		heartbeatMs: 0
	});
	assert.equal(steadyRes.fullOutput, 'ABC');

	// Stalled mid-stream: 1 chunk then hangs > idleTimeoutMs
	const stalledMid = makeSseResponse([
		'data: {"choices":[{"delta":{"content":"Start"}}]}\n',
		async () => new Promise(() => {})
	]);
	await assert.rejects(
		() => Engine.consumeSseResponse({
			response: stalledMid,
			defaultModel: 'google/gemma-4-31b-it',
			provider: 'openrouter',
			onEvent: () => {},
			ttfbTimeoutMs: 200,
			idleTimeoutMs: 40,
			heartbeatMs: 0
		}),
		(err) => err?.code === 'IDLE_TIMEOUT'
	);
});

test('executeDirectQueue fails over fast on header timeout and tracks 401/402 typed cooldowns (R1/R2/R4)', async () => {
	const cooldowns = Engine.createCooldownTracker(60_000);
	let call = 0;
	const fakeFetch = async (_url, init) => {
		call += 1;
		if (call === 1) {
			// Hang before headers until aborted by headerTimeoutMs
			return new Promise((_resolve, reject) => {
				init.signal.addEventListener('abort', () => {
					const e = new Error('Aborted');
					e.name = 'AbortError';
					reject(e);
				});
			});
		}
		if (call === 2) {
			return {
				ok: false,
				status: 402,
				headers: new Headers(),
				text: async () => JSON.stringify({ error: { message: 'Insufficient credits' } })
			};
		}
		return makeSseResponse([
			'data: {"choices":[{"delta":{"content":"Recovered on key 3"}}]}\n'
		]);
	};

	const queue = Engine.buildDirectAttemptQueue(
		'auto',
		['sk-or-v1-hung', 'sk-or-v1-nocredit', 'gsk_healthy'],
		0,
		'auto',
		{ cooldowns }
	);

	const res = await Engine.executeDirectQueue({
		queue,
		messages: [{ role: 'user', content: 'notes' }],
		totalKeys: 3,
		fetchImpl: fakeFetch,
		cooldowns,
		headerTimeoutMs: 45,
		ttfbTimeoutMs: 500,
		idleTimeoutMs: 500,
		totalTimeoutMs: 5000,
		heartbeatMs: 0
	});

	assert.equal(res.fullOutput, 'Recovered on key 3');
	assert.equal(cooldowns.getCooldownInfo('sk-or-v1-nocredit').reason, 'no-credit');

	// Verify export/import round-trip for chrome.storage.session persistence (R1)
	const exported = cooldowns.exportState();
	const restored = Engine.createCooldownTracker(60_000);
	restored.importState(exported);
	assert.equal(restored.getCooldownInfo('sk-or-v1-nocredit').reason, 'no-credit');
	assert.equal(Engine.computeMaxTokens('standard', 0), 3072);
	assert.equal(Engine.computeMaxTokens('90', 4), 4848);
	assert.equal(Engine.computeMaxTokens('refine', 0), 1536);
});
