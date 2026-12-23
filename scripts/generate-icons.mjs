import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const SIZES = [16, 32, 48, 128];
const OUT_DIR = path.resolve(import.meta.dirname, '..', 'assets', 'icons');

function crc32(buf) {
	let crc = 0xffffffff;
	for (let i = 0; i < buf.length; i++) {
		crc ^= buf[i];
		for (let b = 0; b < 8; b++) {
			crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
		}
	}
	return (crc ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
	const typeBuf = Buffer.from(type, 'ascii');
	const lenBuf = Buffer.alloc(4);
	lenBuf.writeUInt32BE(data.length, 0);
	const crcInput = Buffer.concat([typeBuf, data]);
	const crcBuf = Buffer.alloc(4);
	crcBuf.writeUInt32BE(crc32(crcInput), 0);
	return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
	const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
	const ihdr = Buffer.alloc(13);
	ihdr.writeUInt32BE(width, 0);
	ihdr.writeUInt32BE(height, 4);
	ihdr[8] = 8; // bit depth
	ihdr[9] = 6; // RGBA
	ihdr[10] = 0;
	ihdr[11] = 0;
	ihdr[12] = 0;

	const stride = width * 4 + 1;
	const raw = Buffer.alloc(stride * height);
	for (let y = 0; y < height; y++) {
		raw[y * stride] = 0;
		rgba.copy(raw, y * stride + 1, y * width * 4, (y + 1) * width * 4);
	}

	const idat = zlib.deflateSync(raw, { level: 9 });
	return Buffer.concat([
		sig,
		makeChunk('IHDR', ihdr),
		makeChunk('IDAT', idat),
		makeChunk('IEND', Buffer.alloc(0))
	]);
}

function clamp(v, min = 0, max = 1) {
	return Math.max(min, Math.min(max, v));
}

function smoothstep(edge0, edge1, x) {
	const t = clamp((x - edge0) / (edge1 - edge0));
	return t * t * (3 - 2 * t);
}

function sdSegment(px, py, ax, ay, bx, by) {
	const pax = px - ax;
	const pay = py - ay;
	const bax = bx - ax;
	const bay = by - ay;
	const h = clamp((pax * bax + pay * bay) / (bax * bax + bay * bay), 0, 1);
	return Math.hypot(pax - bax * h, pay - bay * h);
}

function renderIcon(size) {
	const buf = Buffer.alloc(size * size * 4);
	const half = size / 2;
	const radius = size * 0.22;
	const boxHalf = half - size * 0.04;
	const arm = size * 0.22;
	const strokeR = Math.max(1.1, size * 0.064);
	const aa = Math.max(0.6, size * 0.008);

	for (let y = 0; y < size; y++) {
		for (let x = 0; x < size; x++) {
			const px = x + 0.5;
			const py = y + 0.5;
			const cx = px - half;
			const cy = py - half;

			const dx = Math.abs(cx) - (boxHalf - radius);
			const dy = Math.abs(cy) - (boxHalf - radius);
			const sdfBox = Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - radius;
			const bgAlpha = 1 - smoothstep(-aa, aa, sdfBox);

			// Minimalist dark card (#090a0c) + subtle hairline border (#262b33)
			let r = 9;
			let g = 10;
			let b = 12;

			const borderWidth = Math.max(0.9, size * 0.025);
			const borderBand = smoothstep(-borderWidth - aa, -borderWidth + aa, sdfBox) * (1 - smoothstep(-aa, aa, sdfBox));
			r = Math.round(r * (1 - borderBand) + 38 * borderBand);
			g = Math.round(g * (1 - borderBand) + 43 * borderBand);
			b = Math.round(b * (1 - borderBand) + 51 * borderBand);

			// Minimalist geometric "X" (#f0f3f6)
			const d1 = sdSegment(cx, cy, -arm, -arm, arm, arm) - strokeR;
			const d2 = sdSegment(cx, cy, -arm, arm, arm, -arm) - strokeR;
			const sdfX = Math.min(d1, d2);
			const xMask = 1 - smoothstep(-aa, aa, sdfX);

			r = Math.round(r * (1 - xMask) + 240 * xMask);
			g = Math.round(g * (1 - xMask) + 243 * xMask);
			b = Math.round(b * (1 - xMask) + 246 * xMask);

			const idx = (y * size + x) * 4;
			buf[idx] = r;
			buf[idx + 1] = g;
			buf[idx + 2] = b;
			buf[idx + 3] = Math.round(bgAlpha * 255);
		}
	}

	return encodePng(size, size, buf);
}

fs.mkdirSync(OUT_DIR, { recursive: true });
for (const size of SIZES) {
	const png = renderIcon(size);
	const outPath = path.join(OUT_DIR, `icon${size}.png`);
	fs.writeFileSync(outPath, png);
	console.log(`Generated ${outPath} (${png.length} bytes)`);
}
