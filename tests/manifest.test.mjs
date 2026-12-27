import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');

test('manifest.json is valid MV3 with Chrome Side Panel and all referenced files exist', () => {
	const manifestPath = path.join(ROOT, 'manifest.json');
	const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

	assert.equal(manifest.manifest_version, 3);
	assert.equal(manifest.version, '1.3.0');
	assert.ok(manifest.permissions.includes('sidePanel'));
	assert.ok(manifest.side_panel?.default_path);
	assert.ok(fs.existsSync(path.join(ROOT, manifest.side_panel.default_path)));
	assert.equal(manifest.action.default_popup, undefined, 'action click should open Side Panel directly');
	assert.equal(manifest.optional_host_permissions, undefined, 'legacy backend optional_host_permissions should be removed');
	assert.ok(!manifest.host_permissions.some(h => /localhost|127\.0\.0\.1/i.test(h)), 'legacy localhost backend host permissions should be removed');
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

function hexLuminance(hex) {
	const clean = hex.replace('#', '');
	const [r, g, b] = [0, 2, 4].map((i) => {
		const c = parseInt(clean.slice(i, i + 2), 16) / 255;
		return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(fgHex, bgHex) {
	const l1 = hexLuminance(fgHex);
	const l2 = hexLuminance(bgHex);
	const [hi, lo] = l1 >= l2 ? [l1, l2] : [l2, l1];
	return (hi + 0.05) / (lo + 0.05);
}

test('UI/UX Pro Max: shared tokens meet WCAG AA contrast and surfaces implement a11y landmarks & SVG icons', () => {
	const tokensCss = fs.readFileSync(path.join(ROOT, 'src/shared/tokens.css'), 'utf8');
	assert.match(tokensCss, /color-scheme:\s*dark/);
	assert.match(tokensCss, /prefers-reduced-motion:\s*reduce/);
	assert.match(tokensCss, /:focus-visible/);

	const getToken = (name) => {
		const m = tokensCss.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`));
		assert.ok(m, `Missing color token --${name}`);
		return m[1];
	};
	for (const surface of ['bg', 'surface', 'elevated']) {
		for (const fg of ['ink', 'soft', 'muted', 'ok-text', 'focus-text', 'warn-text', 'danger-text']) {
			const ratio = contrastRatio(getToken(fg), getToken(surface));
			assert.ok(ratio >= 4.5, `Contrast --${fg} on --${surface} is ${ratio.toFixed(2)}:1 (< 4.5:1)`);
		}
	}
	const primaryBtnRatio = contrastRatio(getToken('on-primary'), getToken('h4'));
	assert.ok(primaryBtnRatio >= 4.5, `Primary CTA contrast is ${primaryBtnRatio.toFixed(2)}:1 (< 4.5:1)`);

	const spHtml = fs.readFileSync(path.join(ROOT, 'src/sidepanel/sidepanel.html'), 'utf8');
	const optHtml = fs.readFileSync(path.join(ROOT, 'src/options/options.html'), 'utf8');

	for (const [name, html] of [['sidepanel.html', spHtml], ['options.html', optHtml]]) {
		assert.match(html, /<meta\s+name="viewport"\s+content="width=device-width,\s*initial-scale=1">/i, `${name} missing viewport meta`);
		assert.match(html, /href="\.\.\/shared\/tokens\.css"/, `${name} must load shared tokens.css`);
		assert.match(html, /<h1\b/, `${name} missing semantic h1`);
		assert.match(html, /<h2\b/, `${name} missing semantic h2`);
		assert.doesNotMatch(html, /[⚠↻★☆↗]/, `${name} should use SVG icons instead of raw structural unicode glyphs`);
		assert.match(html, /<svg[^>]+aria-hidden="true"/, `${name} decorative SVGs must set aria-hidden="true"`);
	}

	assert.match(spHtml, /role="tablist"/);
	assert.match(spHtml, /aria-controls="spViewEditor"/);
	assert.match(spHtml, /role="tabpanel"\s+aria-labelledby="spTabEditor"/);
	assert.match(spHtml, /aria-label="Refresh MDT tab status"/);
	assert.match(spHtml, /aria-label="Refine Reasonable Suspicion"/);
	assert.match(spHtml, /aria-label="Refresh Criminals from MDT"/);
	assert.match(optHtml, /<label[^>]+for="modelSelect"/);
	assert.match(optHtml, /<label[^>]+for="profRank"/);

	const swSrc = fs.readFileSync(path.join(ROOT, 'src/background/service-worker.js'), 'utf8');
	assert.doesNotMatch(swSrc, /runPhpProxyGeneration|php-proxy/i, 'legacy PHP backend proxy should be completely removed');

	assert.doesNotMatch(spHtml, /spModeSeg|spRobberyInputWrap|90 \(Robbery\)/i, '90 Robbery UI controls should be removed');
	const promptsSrc = fs.readFileSync(path.join(ROOT, 'src/shared/prompts.js'), 'utf8');
	assert.doesNotMatch(promptsSrc, /SYSTEM_PROMPT_90|FEW_SHOT_90/i, '90 Robbery prompts should be removed');

	assert.match(spHtml, /href="https:\/\/bagibagi\.co\/xppaicyberr"[^>]*rel="noopener noreferrer"/, 'sidepanel should include BagiBagi support link');
	assert.match(spHtml, /Tangan Kanan MDT/, 'sidepanel should be branded Tangan Kanan MDT');
	assert.doesNotMatch(spHtml, /Tangan Kanan XPP|spStatusDot|spMdtDot|class="tk-dot"|>siap</i, 'sidepanel should not contain old brand, siap, or status dots');
	assert.doesNotMatch(optHtml, /Tangan Kanan XPP|class="dot"/i, 'options should not contain old brand or status dot');
	const contentSrc = fs.readFileSync(path.join(ROOT, 'src/content/content.js'), 'utf8');
	assert.match(contentSrc, /DONATE_URL|https:\/\/bagibagi\.co\/xppaicyberr/, 'injected MDT bar should include BagiBagi support link');
	assert.doesNotMatch(contentSrc, /Tangan Kanan XPP|tk-mdt-dot/, 'content script should use Tangan Kanan MDT brand without status dot');
});
