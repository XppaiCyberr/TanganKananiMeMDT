import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');

test('manifest.json is valid MV3 with Chrome Side Panel and all referenced files exist', () => {
	const manifestPath = path.join(ROOT, 'manifest.json');
	const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

	assert.equal(manifest.manifest_version, 3);
	assert.equal(manifest.version, '1.2.0');
	assert.ok(manifest.permissions.includes('sidePanel'));
	assert.ok(manifest.side_panel?.default_path);
	assert.ok(fs.existsSync(path.join(ROOT, manifest.side_panel.default_path)));
	assert.equal(manifest.action.default_popup, undefined, 'action click should open Side Panel directly');
	assert.ok(manifest.background?.service_worker);
	assert.ok(fs.existsSync(path.join(ROOT, manifest.background.service_worker)));
	assert.ok(fs.existsSync(path.join(ROOT, manifest.options_page)));
	assert.ok(manifest.commands?.['auto-complete']);
	assert.ok(manifest.commands?.['toggle-panel']);
	assert.ok(fs.existsSync(path.join(ROOT, 'src/sidepanel/sidepanel.js')));
	assert.ok(fs.existsSync(path.join(ROOT, 'src/sidepanel/sidepanel.css')));
	assert.ok(fs.existsSync(path.join(ROOT, 'src/shared/ai-engine.js')));
	assert.ok(fs.existsSync(path.join(ROOT, 'src/shared/settings-policy.js')));
	assert.ok(fs.existsSync(path.join(ROOT, 'src/shared/fact-guard.js')));
	assert.ok(fs.existsSync(path.join(ROOT, 'src/shared/storage-client.js')));

	for (const iconRel of Object.values(manifest.icons)) {
		assert.ok(fs.existsSync(path.join(ROOT, iconRel)), `Missing icon: ${iconRel}`);
	}

	for (const cs of manifest.content_scripts) {
		assert.ok(cs.matches.includes('https://mdt.imeroleplay.com/*'));
		for (const jsRel of cs.js || []) {
			assert.ok(fs.existsSync(path.join(ROOT, jsRel)), `Missing content script: ${jsRel}`);
		}
		for (const cssRel of cs.css || []) {
			assert.ok(fs.existsSync(path.join(ROOT, cssRel)), `Missing content css: ${cssRel}`);
		}
	}
});

test('source files contain no hardcoded local developer paths', () => {
	const checkFiles = [
		'src/sidepanel/sidepanel.html',
		'src/sidepanel/sidepanel.js',
		'src/options/options.html',
		'src/background/service-worker.js'
	];
	for (const rel of checkFiles) {
		const txt = fs.readFileSync(path.join(ROOT, rel), 'utf8');
		assert.doesNotMatch(txt, /F:\\2026/i, `Found hardcoded local dev path in ${rel}`);
	}
});

test('content toast uses closed Shadow DOM and content scripts never reference raw apiKeys (S1/S2)', () => {
	const toastSrc = fs.readFileSync(path.join(ROOT, 'src/content/toast.js'), 'utf8');
	assert.match(toastSrc, /attachShadow\(\{\s*mode:\s*'closed'\s*\}\)/);
	assert.doesNotMatch(toastSrc, /attachShadow\(\{\s*mode:\s*'open'\s*\}\)/);
	assert.doesNotMatch(toastSrc, /\.apiKeys\b/);

	const contentSrc = fs.readFileSync(path.join(ROOT, 'src/content/content.js'), 'utf8');
	assert.doesNotMatch(contentSrc, /\.apiKeys\b/);
});
