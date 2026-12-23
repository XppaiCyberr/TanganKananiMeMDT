import fs from 'node:fs';
import path from 'node:path';

export function extractReleaseNotes(markdown, tag = '') {
	const ver = String(tag).replace(/^v/i, '').trim();
	const normalized = String(markdown || '').replace(/\r\n/g, '\n');

	if (ver) {
		const sections = normalized.split(/^## /m).slice(1);
		const esc = ver.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
		const headerRe = new RegExp(`^\\[?v?${esc}\\]?(?:\\s|:|$)`, 'i');

		for (const section of sections) {
			const nlIdx = section.indexOf('\n');
			if (nlIdx === -1) continue;
			const heading = section.slice(0, nlIdx).trim();
			if (headerRe.test(heading)) {
				const body = section.slice(nlIdx + 1).trim();
				if (body) return body;
			}
		}
	}

	return `Release ${tag || ver || 'latest'}`;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename);
if (isMain) {
	const ROOT = path.resolve(import.meta.dirname, '..');
	const tag = process.argv[2] || process.env.GITHUB_REF_NAME || '';
	const outFile = process.argv[3] || '';
	const md = fs.readFileSync(path.join(ROOT, 'CHANGELOG.md'), 'utf8');
	const body = extractReleaseNotes(md, tag);

	if (outFile) {
		const target = path.resolve(ROOT, outFile);
		fs.mkdirSync(path.dirname(target), { recursive: true });
		fs.writeFileSync(target, `${body}\n`, 'utf8');
	} else {
		console.log(body);
	}
}
