import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const tag = process.argv[2] || process.env.GITHUB_REF_NAME || '';
const outFile = process.argv[3] || '';
const ver = tag.replace(/^v/i, '').trim();

const md = fs.readFileSync(path.join(ROOT, 'CHANGELOG.md'), 'utf8').replace(/\r\n/g, '\n');
const esc = ver.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const re = new RegExp(`^## ${esc}\\b[^\\n]*\\n([\\s\\S]*?)(?=^## |$)`, 'm');
const match = ver ? md.match(re) : null;
const body = match && match[1].trim()
	? match[1].trim()
	: `Release ${tag || ver || 'latest'}`;

if (outFile) {
	fs.writeFileSync(path.resolve(ROOT, outFile), `${body}\n`, 'utf8');
} else {
	console.log(body);
}
