import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
const version = manifest.version || '1.0.0';
const distDir = path.join(ROOT, 'dist');
const stageDir = path.join(distDir, `stage-${version}`);
const outZip = path.join(distDir, `tangan-kanan-xpp-v${version}.zip`);

const INCLUDE_PATHS = ['manifest.json', 'assets', 'src'];

fs.rmSync(stageDir, { recursive: true, force: true });
fs.mkdirSync(stageDir, { recursive: true });

for (const rel of INCLUDE_PATHS) {
	const srcPath = path.join(ROOT, rel);
	const dstPath = path.join(stageDir, rel);
	if (!fs.existsSync(srcPath)) continue;
	fs.cpSync(srcPath, dstPath, { recursive: true });
}

if (fs.existsSync(outZip)) fs.rmSync(outZip, { force: true });

if (process.platform === 'win32') {
	const psCmd = `Compress-Archive -Path '${stageDir}\\*' -DestinationPath '${outZip}' -Force`;
	execFileSync('powershell.exe', ['-NoProfile', '-Command', psCmd], { stdio: 'inherit' });
} else {
	execFileSync('zip', ['-rq', outZip, '.'], { cwd: stageDir, stdio: 'inherit' });
}

fs.rmSync(stageDir, { recursive: true, force: true });
const stat = fs.statSync(outZip);
console.log(`Packed ${path.relative(ROOT, outZip)} (${(stat.size / 1024).toFixed(1)} KB)`);
