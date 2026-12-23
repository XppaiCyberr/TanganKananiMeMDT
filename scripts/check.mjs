import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const TARGET_DIRS = ['src', 'scripts', 'tests'];
const files = [];

function walk(dir) {
	if (!fs.existsSync(dir)) return;
	for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
		const full = path.join(dir, entry.name);
		if (entry.isDirectory()) walk(full);
		else if (entry.isFile() && /\.(?:m?js)$/.test(entry.name)) files.push(full);
	}
}

for (const d of TARGET_DIRS) walk(path.join(ROOT, d));

let failed = 0;
for (const file of files) {
	try {
		execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
	} catch (err) {
		failed++;
		console.error(`Syntax error in ${path.relative(ROOT, file)}:`);
		console.error(err.stderr?.toString() || err.message);
	}
}

if (failed > 0) {
	process.exit(1);
}
console.log(`Syntax check passed for ${files.length} JS/MJS files.`);
