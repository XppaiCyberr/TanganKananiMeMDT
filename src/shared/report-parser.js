(function (root, factory) {
	const api = factory();
	if (typeof module === 'object' && module.exports) {
		module.exports = api;
	}
	root.TKReportParser = api;
})(typeof globalThis !== 'undefined' ? globalThis : self, function () {
	'use strict';

	function escHtml(s) {
		return String(s || '').replace(/[&<>"]/g, c => ({
			'&': '&amp;',
			'<': '&lt;',
			'>': '&gt;',
			'"': '&quot;'
		}[c]));
	}

	function cleanStreamingTail(text, nextHeaderList) {
		if (!text) return '';
		const cleaned = text.trim();
		const headers = Array.isArray(nextHeaderList) ? nextHeaderList : [nextHeaderList];
		const lower = cleaned.toLowerCase();
		for (const nextHeader of headers) {
			const lowerNext = String(nextHeader || '').toLowerCase();
			for (let len = lowerNext.length - 1; len >= 3; len--) {
				const prefix = lowerNext.slice(0, len);
				if (lower.endsWith('\n' + prefix) || lower.endsWith('\n\n' + prefix)) {
					return cleaned.slice(0, cleaned.length - prefix.length).trim();
				}
			}
		}
		return cleaned;
	}

	function stripThinkBlocks(rawText) {
		return String(rawText || '')
			.replace(/<think>[\s\S]*?<\/think>/gi, '')
			.replace(/<think>[\s\S]*$/gi, '');
	}

	function sanitizeSectionBody(text) {
		const raw = String(text || '').replace(/\r\n/g, '\n');
		const lines = raw.split('\n');
		const cleaned = [];
		for (let i = 0; i < lines.length; i++) {
			let line = lines[i].trim();
			// Skip stray lines made solely of markdown stars, hashes, or horizontal rules
			if (/^(?:\*{1,4}|#{1,4}|-{3,}|_{3,})$/.test(line)) continue;
			// Strip unmatched leading "** " left over from bold headers
			if (line.startsWith('**') && !line.slice(2).includes('**')) {
				line = line.slice(2).trim();
			}
			// Strip leading list bullets only if stray before prose
			if (line) {
				cleaned.push(line);
			}
		}
		return cleaned.join('\n').trim();
	}

	function hasAnySection(sections) {
		if (!sections || typeof sections !== 'object') return false;
		if (String(sections.rs || '').trim()) return true;
		if (String(sections.pc || '').trim()) return true;
		if (String(sections.narrative || '').trim()) return true;
		if (Array.isArray(sections.tacs) && sections.tacs.some(t => String(t?.text || '').trim())) {
			return true;
		}
		return false;
	}

	function parseUnifiedToSections(rawText, isStreaming = false, tacHints = []) {
		const text = stripThinkBlocks(rawText);

		const rsRegex = /(?:^|\n)[ \t*#0-9.)]*(?:Reasonable\s+Suspicion|Kecurigaan\s+(?:yang\s+)?(?:Beralasan|Berdasar|Masuk\s+Akal))[ \t*]*:[ \t*]*/i;
		const pcRegex = /(?:^|\n)[ \t*#0-9.)]*(?:(?:Officer\s+|Incident\s+)?Probable\s+Cause|Alasan\s+(?:yang\s+)?(?:Cukup|Beralasan)|Dasar\s+(?:yang\s+)?(?:Cukup|Kuat|Penangkapan)|Sebab\s+(?:yang\s+)?Cukup)[ \t*]*:[ \t*]*/i;
		const narRegex = /(?:^|\n)[ \t*#0-9.)]*(?:(?:Officer\s+|Incident\s+)?Narrative|Narasi(?:nya)?|Kronolog(?:i|is))[ \t*]*:[ \t*]*/i;
		const tacGlobalRegex = /(?:^|\n)[ \t*#0-9.)]*(?:POV[ \t]+)?TAC[- \t]*(\d+)[ \t*]*:[ \t*]*/gi;

		const rsMatch = rsRegex.exec(text);
		const pcMatch = pcRegex.exec(text);
		const narMatch = narRegex.exec(text);
		const tacMatches = [...text.matchAll(tacGlobalRegex)];
		const firstTacMatch = tacMatches.length ? tacMatches[0] : null;

		let rs = '';
		let pc = '';
		let narrative = '';
		const tacs = [];

		if (rsMatch) {
			const start = rsMatch.index + rsMatch[0].length;
			const end = pcMatch ? pcMatch.index : (narMatch ? narMatch.index : (firstTacMatch ? firstTacMatch.index : text.length));
			if (end >= start) {
				const slice = text.slice(start, end);
				const cleaned = isStreaming && !pcMatch
					? cleanStreamingTail(slice, ['Probable Cause:', 'Alasan yang Cukup:', 'Dasar Penangkapan:'])
					: slice.trim();
				rs = sanitizeSectionBody(cleaned);
			}
		}

		if (pcMatch) {
			const start = pcMatch.index + pcMatch[0].length;
			const end = narMatch ? narMatch.index : (firstTacMatch ? firstTacMatch.index : text.length);
			if (end >= start) {
				const slice = text.slice(start, end);
				const cleaned = isStreaming && !narMatch
					? cleanStreamingTail(slice, ['Narrative:', 'Narasi:', 'Kronologis:'])
					: slice.trim();
				pc = sanitizeSectionBody(cleaned);
			}
		}

		if (narMatch) {
			const start = narMatch.index + narMatch[0].length;
			const end = firstTacMatch ? firstTacMatch.index : text.length;
			if (end >= start) {
				const slice = text.slice(start, end);
				const firstTacNum = tacHints.length && tacHints[0]?.num ? tacHints[0].num : 1;
				const cleaned = isStreaming && !firstTacMatch
					? cleanStreamingTail(slice, [`POV TAC-${firstTacNum}:`, `TAC-${firstTacNum}:`, 'POV TAC-1:', 'TAC-1:'])
					: slice.trim();
				narrative = sanitizeSectionBody(cleaned);
			}
		}

		for (let i = 0; i < tacMatches.length; i++) {
			const m = tacMatches[i];
			const tacNum = parseInt(m[1], 10);
			const start = m.index + m[0].length;
			const nextMatch = tacMatches[i + 1] || null;
			const end = nextMatch ? nextMatch.index : text.length;
			if (end >= start) {
				const slice = text.slice(start, end);
				const nextNum = tacNum + 1;
				const cleaned = isStreaming && !nextMatch
					? cleanStreamingTail(slice, [`POV TAC-${nextNum}:`, `TAC-${nextNum}:`])
					: slice.trim();
				tacs.push({ num: tacNum, text: sanitizeSectionBody(cleaned) });
			}
		}

		return {
			rs,
			pc,
			narrative,
			tacs,
			raw: text.trim()
		};
	}

	function markdownInlineToTokens(line) {
		const input = String(line || '');
		if (!input) return [];
		const tokens = [];
		const regex = /\*\*(.+?)\*\*/g;
		let lastIdx = 0;
		let match;
		while ((match = regex.exec(input)) !== null) {
			if (match.index > lastIdx) {
				tokens.push({ text: input.slice(lastIdx, match.index), bold: false });
			}
			if (match[1]) {
				tokens.push({ text: match[1], bold: true });
			}
			lastIdx = regex.lastIndex;
		}
		if (lastIdx < input.length) {
			tokens.push({ text: input.slice(lastIdx), bold: false });
		}
		return tokens;
	}

	function splitParagraphs(mdText) {
		return String(mdText || '')
			.replace(/\r\n/g, '\n')
			.split(/\n+/)
			.map(p => p.trim())
			.filter(Boolean);
	}

	function mdToHtmlBold(md) {
		return escHtml(md).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
	}

	function htmlNodeToMd(node) {
		if (!node) return '';
		if (node.nodeType === 3) {
			return String(node.nodeValue || '').replace(/\u00A0/g, ' ');
		}
		if (node.nodeType !== 1) return '';
		const tag = String(node.tagName || '').toUpperCase();
		if (tag === 'BR') return '\n';
		let inner = '';
		for (const child of node.childNodes || []) {
			inner += htmlNodeToMd(child);
		}
		if (tag === 'STRONG' || tag === 'B') {
			const t = inner.trim();
			if (!t) return inner;
			const lead = inner.match(/^\s*/)[0];
			const trail = inner.match(/\s*$/)[0];
			return `${lead}**${t}**${trail}`;
		}
		if (tag === 'P' || tag === 'DIV') {
			return `${inner}\n`;
		}
		return inner;
	}

	function htmlBoldToMd(elOrHtml) {
		if (elOrHtml && typeof elOrHtml === 'object' && elOrHtml.childNodes) {
			let out = '';
			for (const child of elOrHtml.childNodes) {
				out += htmlNodeToMd(child);
			}
			return out.replace(/\n{3,}/g, '\n\n').trim();
		}
		return String(elOrHtml || '')
			.replace(/<(?:strong|b)\b[^>]*>([\s\S]*?)<\/(?:strong|b)>/gi, '**$1**')
			.replace(/<br\s*\/?>/gi, '\n')
			.replace(/<\/(?:p|div)>/gi, '\n')
			.replace(/<[^>]+>/g, '')
			.replace(/&lt;/g, '<')
			.replace(/&gt;/g, '>')
			.replace(/&quot;/g, '"')
			.replace(/&amp;/g, '&')
			.replace(/\n{3,}/g, '\n\n')
			.trim();
	}

	function markdownToParagraphHtml(mdText, trailingBlank = false) {
		const paragraphs = splitParagraphs(mdText);
		const parts = paragraphs.map(p => `<p>${mdToHtmlBold(p)}</p>`);
		if (trailingBlank) {
			parts.push('<p><br></p>');
		}
		return parts.join('');
	}

	function stripMarkdownBold(mdText) {
		return String(mdText || '').replace(/\*\*(.+?)\*\*/g, '$1');
	}

	function normalizeLineText(line) {
		return String(line || '')
			.replace(/[\u200B-\u200D\uFEFF]/g, '')
			.replace(/\u00A0/g, ' ')
			.trim();
	}

	function isPlaceholderLine(line) {
		const cleaned = normalizeLineText(line);
		if (!cleaned) return true;
		return /^[_\-\u2014\u2013.\s]+$/.test(cleaned);
	}

	function classifyHeaderLine(line) {
		const cleaned = normalizeLineText(line).replace(/^\*{1,2}|\*{1,2}$/g, '').trim();
		if (!cleaned) return null;

		if (/^(?:reasonable\s+suspicion|kecurigaan\s+(?:yang\s+)?(?:beralasan|berdasar|masuk\s+akal))\s*:?$/i.test(cleaned)) {
			return { kind: 'rs' };
		}
		if (/^(?:(?:officer\s+|incident\s+)?probable\s+cause|alasan\s+(?:yang\s+)?(?:cukup|beralasan)|dasar\s+(?:yang\s+)?(?:cukup|kuat|penangkapan)|sebab\s+(?:yang\s+)?cukup)\s*:?$/i.test(cleaned)) {
			return { kind: 'pc' };
		}
		if (/^(?:(?:officer\s+|incident\s+)?narrative|narasi(?:nya)?|kronolog(?:i|is))\s*:?$/i.test(cleaned)) {
			return { kind: 'narrative' };
		}
		const tacMatch = cleaned.match(/^(?:pov\s+)?tac[-\s]*(\d+)\s*:?$/i);
		if (tacMatch) {
			return { kind: 'tac', num: parseInt(tacMatch[1], 10) };
		}
		if (
			/^lssd\/lspd\s+report\b/i.test(cleaned) ||
			/^date\s*:/i.test(cleaned) ||
			/^unit\s+responding\s*:/i.test(cleaned) ||
			/^first\s+responder/i.test(cleaned) ||
			/^main\s+penal\s+code\s*:?$/i.test(cleaned) ||
			/^location\s+occur(?:red|ed)\s*:?$/i.test(cleaned) ||
			/^processed\s+suspects?\s*:?$/i.test(cleaned) ||
			/^approval\s+by\s+supervisor\s*:?$/i.test(cleaned) ||
			/^supervisor\s+approval\s*:?$/i.test(cleaned) ||
			/^(?:evidence\s+collected|witnesses|collateral\s+victims)\s*:?$/i.test(cleaned)
		) {
			return { kind: 'other' };
		}
		return null;
	}

	function indexDocumentLines(docText) {
		const raw = String(docText || '').replace(/\r\n/g, '\n');
		const lines = [];
		let pos = 0;
		while (pos < raw.length) {
			const nlIdx = raw.indexOf('\n', pos);
			if (nlIdx === -1) {
				const text = raw.slice(pos);
				lines.push({
					index: lines.length,
					text,
					start: pos,
					end: raw.length,
					hasNewline: false,
					header: classifyHeaderLine(text)
				});
				break;
			}
			const text = raw.slice(pos, nlIdx);
			lines.push({
				index: lines.length,
				text,
				start: pos,
				end: nlIdx + 1,
				hasNewline: true,
				header: classifyHeaderLine(text)
			});
			pos = nlIdx + 1;
		}
		return lines;
	}

	function findSectionSpans(lines) {
		const headers = lines.filter(l => l.header !== null);
		const spans = [];
		for (let i = 0; i < headers.length; i++) {
			const h = headers[i];
			const nextH = headers[i + 1] || null;
			spans.push({
				kind: h.header.kind,
				num: h.header.num || null,
				headerLine: h,
				bodyStartLineIndex: h.index + 1,
				bodyEndLineIndex: nextH ? nextH.index : lines.length,
				bodyStartOffset: h.end,
				bodyEndOffset: nextH ? nextH.start : (lines.length ? lines[lines.length - 1].end : 0),
				nextHeader: nextH
			});
		}
		return spans;
	}

	function extractNarrativeNotes(docText) {
		const raw = String(docText || '').replace(/\r\n/g, '\n');
		const lines = indexDocumentLines(raw);
		const spans = findSectionSpans(lines);
		const narSpan = spans.find(s => s.kind === 'narrative');
		const tacSpans = spans.filter(s => s.kind === 'tac');
		const hasTemplate = spans.some(s => s.kind === 'rs' || s.kind === 'pc' || s.kind === 'other');

		const collectLinesText = (startIdx, endIdx) => {
			const collected = [];
			for (let i = startIdx; i < endIdx; i++) {
				const cleaned = normalizeLineText(lines[i]?.text || '');
				if (!isPlaceholderLine(cleaned)) {
					collected.push(cleaned);
				}
			}
			return collected.join('\n\n').trim();
		};

		let narrativeText = '';
		if (narSpan) {
			narrativeText = collectLinesText(narSpan.bodyStartLineIndex, narSpan.bodyEndLineIndex);
		} else if (!hasTemplate) {
			narrativeText = collectLinesText(0, lines.length);
		}

		const tacNotes = tacSpans
			.map(s => ({
				num: s.num,
				text: collectLinesText(s.bodyStartLineIndex, s.bodyEndLineIndex)
			}))
			.filter(t => t.text !== '');

		return {
			narrativeText,
			tacNotes,
			hasTemplate,
			hasNarrativeHeader: Boolean(narSpan),
			hasRsHeader: spans.some(s => s.kind === 'rs'),
			hasPcHeader: spans.some(s => s.kind === 'pc')
		};
	}

	function extractExistingSections(docText) {
		const raw = String(docText || '').replace(/\r\n/g, '\n');
		const lines = indexDocumentLines(raw);
		const spans = findSectionSpans(lines);
		const collectBody = (span) => {
			if (!span) return '';
			const collected = [];
			for (let i = span.bodyStartLineIndex; i < span.bodyEndLineIndex; i++) {
				const cleaned = normalizeLineText(lines[i]?.text || '');
				if (!isPlaceholderLine(cleaned)) {
					collected.push(cleaned);
				}
			}
			return collected.join('\n').trim();
		};
		const rs = collectBody(spans.find(s => s.kind === 'rs'));
		const pc = collectBody(spans.find(s => s.kind === 'pc'));
		const narrative = collectBody(spans.find(s => s.kind === 'narrative'));
		const tacs = spans
			.filter(s => s.kind === 'tac')
			.map(s => ({ num: s.num, text: collectBody(s) }))
			.filter(t => t.text !== '');
		return { rs, pc, narrative, tacs };
	}

	function isTemplateJunkValue(val) {
		const c = normalizeLineText(val);
		if (!c || isPlaceholderLine(c)) return true;
		if (/^#0+$/i.test(c)) return true;
		if (/^XXX\b/i.test(c)) return true;
		if (/^\*notes\s*:/i.test(c)) return true;
		if (/^suspect\s+name\s+[a-z0-9]+\s*-\s*processed\s+by\b/i.test(c)) return true;
		return false;
	}

	function isProcessedSuspectHeader(line) {
		const cleaned = normalizeLineText(line).replace(/^\*{1,2}|\*{1,2}$/g, '').trim();
		return /^processed\s+suspects?\s*:?$/i.test(cleaned);
	}

	function isApprovalHeader(line) {
		const cleaned = normalizeLineText(line).replace(/^\*{1,2}|\*{1,2}$/g, '').trim();
		return /^(?:approval\s+by\s+supervisor|supervisor\s+approval)\s*:?$/i.test(cleaned);
	}

	function isProcessedSuspectPlaceholder(line) {
		const c = normalizeLineText(line);
		if (!c || isPlaceholderLine(c)) return true;
		if (/^suspect\s+name\s+[a-z0-9]+\s*-\s*processed\s+by\b/i.test(c)) return true;
		if (/^suspect\s+name\s+[a-z0-9]*$/i.test(c)) return true;
		return false;
	}

	function extractSuspectKeyFromLine(line) {
		const c = normalizeLineText(line).replace(/^[-•*\d.)\s]+/, '').trim();
		if (!c) return '';
		const dashIdx = c.search(/\s*[-–—]\s*processed\s+by\b/i);
		const rawName = dashIdx >= 0 ? c.slice(0, dashIdx) : c;
		return rawName.trim().toLowerCase().replace(/\s+/g, ' ');
	}

	function formatProcessedByLabel(officerProfile = {}, domOfficerName = '', templateMeta = {}) {
		const prof = officerProfile && typeof officerProfile === 'object' ? officerProfile : {};
		const firstResp = normalizeLineText(templateMeta?.firstResponder || '');

		let badge = normalizeLineText(prof.badge || '');
		if (!badge && firstResp) {
			const bm = firstResp.match(/#([0-9]{1,6})\b/);
			if (bm && !/^0+$/.test(bm[1])) {
				badge = `#${bm[1]}`;
			}
		}
		if (badge) {
			if (!badge.startsWith('#')) badge = `#${badge}`;
		} else {
			badge = '#XXX';
		}

		let rank = normalizeLineText(prof.rank || '');
		if (!rank && firstResp) {
			const rm = firstResp.match(/\b(Chief|Assistant Chief|Commander|Captain|Capt\.?|Lieutenant|Lt\.?|Sergeant|Sgt\.?|Corporal|Cpl\.?|Senior Deputy|Deputy|Senior Officer|Officer|Trooper|Cadet|Detective|Det\.?)\b/i);
			if (rm) rank = rm[1];
		}

		let name = normalizeLineText(prof.name || '') || normalizeLineText(domOfficerName || '');
		if (!name && firstResp) {
			const stripped = firstResp.replace(/#[0-9]+\s*/g, '').replace(rank ? new RegExp(`^${rank.replace('.', '\\.')}\\s*`, 'i') : /^$/, '').trim();
			if (stripped && !/^officer\/deputy\s+name$/i.test(stripped)) {
				name = stripped;
			}
		}
		if (!name) name = 'Officer/Deputy Name';

		return [badge, rank, name].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
	}

	function formatProcessedSuspectLines(suspectNames, officerLabel) {
		const officer = normalizeLineText(officerLabel || '') || '#XXX Officer/Deputy Name';
		const seen = new Set();
		const out = [];
		for (const item of (Array.isArray(suspectNames) ? suspectNames : [])) {
			const name = normalizeLineText(typeof item === 'string' ? item : item?.name);
			if (!name) continue;
			const key = name.toLowerCase().replace(/\s+/g, ' ');
			if (seen.has(key)) continue;
			seen.add(key);
			out.push(`${name} - Processed by ${officer}`);
		}
		return out;
	}

	function mergeProcessedSuspectLines(existingLines, newLines) {
		const merged = [];
		const seenKeys = new Set();

		for (const line of (Array.isArray(existingLines) ? existingLines : [])) {
			const cleaned = normalizeLineText(line);
			if (isProcessedSuspectPlaceholder(cleaned)) continue;
			const key = extractSuspectKeyFromLine(cleaned);
			if (!key || seenKeys.has(key)) continue;
			seenKeys.add(key);
			merged.push(cleaned);
		}

		for (const line of (Array.isArray(newLines) ? newLines : [])) {
			const cleaned = normalizeLineText(line);
			if (isProcessedSuspectPlaceholder(cleaned)) continue;
			const key = extractSuspectKeyFromLine(cleaned);
			if (!key || seenKeys.has(key)) continue;
			seenKeys.add(key);
			merged.push(cleaned);
		}

		return merged;
	}

	function buildPlainLinesDeltaOps(linesList, trailingBlank = false) {
		const ops = [];
		for (const line of (Array.isArray(linesList) ? linesList : [])) {
			const txt = normalizeLineText(line);
			if (!txt) continue;
			ops.push({ insert: txt });
			ops.push({ insert: '\n' });
		}
		if (trailingBlank) {
			ops.push({ insert: '\n' });
		}
		return ops;
	}

	function planProcessedSuspectReplacement(raw, lines, spans, suspectLines, editableEnd) {
		const incoming = Array.isArray(suspectLines)
			? suspectLines.map(normalizeLineText).filter(l => !isProcessedSuspectPlaceholder(l))
			: [];
		if (!incoming.length) return null;

		const clampEnd = (offset) => Math.min(offset, editableEnd);
		const processedSpan = spans.find(s => s.kind === 'other' && isProcessedSuspectHeader(s.headerLine.text));

		if (processedSpan) {
			const existingBody = [];
			for (let i = processedSpan.bodyStartLineIndex; i < processedSpan.bodyEndLineIndex; i++) {
				existingBody.push(lines[i]?.text || '');
			}
			const merged = mergeProcessedSuspectLines(existingBody, incoming);
			if (!merged.length) return null;
			const end = clampEnd(processedSpan.bodyEndOffset);
			const trailingBlank = Boolean(processedSpan.nextHeader);
			return {
				start: processedSpan.bodyStartOffset,
				deleteLen: Math.max(0, end - processedSpan.bodyStartOffset),
				insertOps: buildPlainLinesDeltaOps(merged, trailingBlank),
				mergedLines: merged
			};
		}

		const approvalSpan = spans.find(s => s.kind === 'other' && isApprovalHeader(s.headerLine.text));
		if (approvalSpan) {
			const insertOps = [];
			if (approvalSpan.headerLine.index > 0) {
				const prevLine = lines[approvalSpan.headerLine.index - 1];
				if (prevLine && !isPlaceholderLine(prevLine.text)) {
					insertOps.push({ insert: '\n' });
				}
			}
			insertOps.push(
				{ insert: 'Processed Suspect :', attributes: { bold: true } },
				{ insert: '\n' },
				...buildPlainLinesDeltaOps(incoming, true)
			);
			return {
				start: approvalSpan.headerLine.start,
				deleteLen: 0,
				insertOps,
				mergedLines: incoming
			};
		}

		const insertOps = [];
		if (editableEnd > 0 && !raw.slice(0, editableEnd).endsWith('\n\n')) {
			insertOps.push({ insert: raw.slice(0, editableEnd).endsWith('\n') ? '\n' : '\n\n' });
		}
		insertOps.push(
			{ insert: 'Processed Suspect :', attributes: { bold: true } },
			{ insert: '\n' },
			...buildPlainLinesDeltaOps(incoming, false)
		);
		return {
			start: editableEnd,
			deleteLen: 0,
			insertOps,
			mergedLines: incoming
		};
	}

	function planProcessedSuspectDeltaOps(docText, suspectLines) {
		const raw = String(docText || '').replace(/\r\n/g, '\n');
		const lines = indexDocumentLines(raw);
		const spans = findSectionSpans(lines);
		const editableEnd = raw.endsWith('\n') ? Math.max(0, raw.length - 1) : raw.length;
		const rep = planProcessedSuspectReplacement(raw, lines, spans, suspectLines, editableEnd);
		if (!rep) return [];

		if (raw.endsWith('\n') && rep.start + rep.deleteLen === editableEnd && rep.insertOps.length >= 2) {
			const tail = rep.insertOps[rep.insertOps.length - 1];
			if (tail && tail.insert === '\n' && !tail.attributes) {
				rep.insertOps.pop();
			}
		}

		const deltaOps = [];
		if (rep.start > 0) deltaOps.push({ retain: rep.start });
		if (rep.deleteLen > 0) deltaOps.push({ delete: rep.deleteLen });
		for (const op of rep.insertOps) deltaOps.push(op);
		return deltaOps;
	}

	function extractTemplateMeta(docText) {
		const raw = String(docText || '').replace(/\r\n/g, '\n');
		const lines = indexDocumentLines(raw);
		const spans = findSectionSpans(lines);
		const meta = {
			date: '',
			unitResponding: '',
			firstResponder: '',
			mainPenalCode: '',
			locationOccurred: '',
			processedSuspect: ''
		};

		const readSpanValue = (span) => {
			if (!span) return '';
			const headerLine = normalizeLineText(span.headerLine.text);
			const colonIdx = headerLine.indexOf(':');
			const inlineVal = colonIdx >= 0 ? normalizeLineText(headerLine.slice(colonIdx + 1)) : '';
			const bodyLines = [];
			for (let i = span.bodyStartLineIndex; i < span.bodyEndLineIndex; i++) {
				const l = normalizeLineText(lines[i]?.text || '');
				if (!isTemplateJunkValue(l)) bodyLines.push(l);
			}
			if (inlineVal && !isTemplateJunkValue(inlineVal)) {
				return [inlineVal, ...bodyLines].join(' ').trim();
			}
			return bodyLines.join(', ').trim();
		};

		for (const span of spans) {
			if (span.kind !== 'other') continue;
			const h = normalizeLineText(span.headerLine.text).replace(/^\*{1,2}|\*{1,2}$/g, '');
			if (/^date\s*:/i.test(h) && !meta.date) {
				meta.date = readSpanValue(span);
			} else if (/^unit\s+responding\s*:/i.test(h) && !meta.unitResponding) {
				meta.unitResponding = readSpanValue(span);
			} else if (/^first\s+responder/i.test(h) && !meta.firstResponder) {
				meta.firstResponder = readSpanValue(span);
			} else if (/^main\s+penal\s+code\s*:?$/i.test(h) && !meta.mainPenalCode) {
				meta.mainPenalCode = readSpanValue(span);
			} else if (/^location\s+occur(?:red|ed)\s*:?$/i.test(h) && !meta.locationOccurred) {
				meta.locationOccurred = readSpanValue(span);
			} else if (/^processed\s+suspects?\s*:?$/i.test(h) && !meta.processedSuspect) {
				meta.processedSuspect = readSpanValue(span);
			}
		}

		return meta;
	}

	function buildBodyDeltaOps(mdText, trailingBlank = false) {
		const paragraphs = splitParagraphs(mdText);
		const ops = [];
		for (const p of paragraphs) {
			const tokens = markdownInlineToTokens(p);
			for (const tok of tokens) {
				if (!tok.text) continue;
				if (tok.bold) {
					ops.push({ insert: tok.text, attributes: { bold: true } });
				} else {
					ops.push({ insert: tok.text });
				}
			}
			ops.push({ insert: '\n' });
		}
		if (trailingBlank) {
			ops.push({ insert: '\n' });
		}
		return ops;
	}

	function buildHeaderAndBodyOps(headerLabel, mdText, trailingBlank = false) {
		return [
			{ insert: headerLabel, attributes: { bold: true } },
			{ insert: '\n' },
			...buildBodyDeltaOps(mdText, trailingBlank)
		];
	}

	function planQuillDeltaOps(docText, sections) {
		const raw = String(docText || '').replace(/\r\n/g, '\n');
		const lines = indexDocumentLines(raw);
		const spans = findSectionSpans(lines);
		const rsSpan = spans.find(s => s.kind === 'rs');
		const pcSpan = spans.find(s => s.kind === 'pc');
		const narSpan = spans.find(s => s.kind === 'narrative');
		const tacSpans = spans.filter(s => s.kind === 'tac');
		const tacsList = Array.isArray(sections?.tacs) ? sections.tacs : [];

		// Quill documents always end with a trailing '\n' that must not be deleted
		const editableEnd = raw.endsWith('\n') ? Math.max(0, raw.length - 1) : raw.length;
		const clampEnd = (offset) => Math.min(offset, editableEnd);

		const replacements = [];
		const hasAnyTargetHeader = Boolean(rsSpan || pcSpan || narSpan);

		if (!hasAnyTargetHeader) {
			const hasTemplateHeaders = spans.some(s => s.kind === 'other');
			const processedSpan = spans.find(s => s.kind === 'other' && /^processed\s+suspects?/i.test(normalizeLineText(s.headerLine.text)));
			const insertAt = hasTemplateHeaders && processedSpan ? processedSpan.headerLine.start : 0;
			const deleteLen = hasTemplateHeaders ? 0 : editableEnd;

			const insertOps = [];
			if (hasTemplateHeaders && processedSpan && processedSpan.headerLine.index > 0) {
				const prevLine = lines[processedSpan.headerLine.index - 1];
				if (prevLine && !isPlaceholderLine(prevLine.text) && prevLine.header === null) {
					insertOps.push({ insert: '\n' });
				}
			}
			if (sections.rs) {
				insertOps.push(...buildHeaderAndBodyOps('Reasonable Suspicion:', sections.rs, Boolean(sections.pc || sections.narrative || tacsList.length || hasTemplateHeaders)));
			}
			if (sections.pc) {
				insertOps.push(...buildHeaderAndBodyOps('Probable Cause:', sections.pc, Boolean(sections.narrative || tacsList.length || hasTemplateHeaders)));
			}
			if (sections.narrative) {
				insertOps.push(...buildHeaderAndBodyOps('Narrative:', sections.narrative, Boolean(tacsList.length || hasTemplateHeaders)));
			}
			for (let i = 0; i < tacsList.length; i++) {
				const tac = tacsList[i];
				const moreAfter = (i < tacsList.length - 1) || hasTemplateHeaders;
				insertOps.push(...buildHeaderAndBodyOps(`POV TAC-${tac.num}:`, tac.text, moreAfter));
			}

			replacements.push({ start: insertAt, deleteLen, insertOps });
		} else {
			const existingTacMap = new Map(tacSpans.map(s => [s.num, s]));
			const newTacs = tacsList.filter(t => !existingTacMap.has(t.num));
			const appendAfterAnchor = !narSpan && Boolean(
				sections.narrative ||
				(rsSpan && !pcSpan && sections.pc) ||
				newTacs.length
			);

			if (rsSpan && sections.rs) {
				const end = clampEnd(rsSpan.bodyEndOffset);
				const trailingBlank = Boolean(rsSpan.nextHeader || (!pcSpan && appendAfterAnchor));
				replacements.push({
					start: rsSpan.bodyStartOffset,
					deleteLen: Math.max(0, end - rsSpan.bodyStartOffset),
					insertOps: buildBodyDeltaOps(sections.rs, trailingBlank)
				});
			}

			if (pcSpan && sections.pc) {
				const end = clampEnd(pcSpan.bodyEndOffset);
				const trailingBlank = Boolean(pcSpan.nextHeader || appendAfterAnchor);
				replacements.push({
					start: pcSpan.bodyStartOffset,
					deleteLen: Math.max(0, end - pcSpan.bodyStartOffset),
					insertOps: buildBodyDeltaOps(sections.pc, trailingBlank)
				});
			}

			if (narSpan) {
				// If RS or PC was missing, insert missing header+body right before Narrative:
				const missingBeforeNar = [];
				if (!rsSpan && sections.rs) {
					missingBeforeNar.push(...buildHeaderAndBodyOps('Reasonable Suspicion:', sections.rs, true));
				}
				if (!pcSpan && sections.pc) {
					missingBeforeNar.push(...buildHeaderAndBodyOps('Probable Cause:', sections.pc, true));
				}
				if (missingBeforeNar.length) {
					replacements.push({
						start: narSpan.headerLine.start,
						deleteLen: 0,
						insertOps: missingBeforeNar
					});
				}

				if (sections.narrative) {
					const end = clampEnd(narSpan.bodyEndOffset);
					const hasNextAfterNar = Boolean(narSpan.nextHeader || newTacs.length);

					const narOps = buildBodyDeltaOps(sections.narrative, hasNextAfterNar);
					if (newTacs.length) {
						// Insert new POV TAC-N sections directly after Narrative: (and before Processed Suspect / next header)
						for (let i = 0; i < newTacs.length; i++) {
							const tac = newTacs[i];
							const moreAfter = (i < newTacs.length - 1) || Boolean(narSpan.nextHeader);
							narOps.push(...buildHeaderAndBodyOps(`POV TAC-${tac.num}:`, tac.text, moreAfter));
						}
					}
					replacements.push({
						start: narSpan.bodyStartOffset,
						deleteLen: Math.max(0, end - narSpan.bodyStartOffset),
						insertOps: narOps
					});
				}
			} else {
				// Insert missing RS above PC if PC exists without RS/Narrative
				if (!rsSpan && pcSpan && sections.rs) {
					replacements.push({
						start: pcSpan.headerLine.start,
						deleteLen: 0,
						insertOps: buildHeaderAndBodyOps('Reasonable Suspicion:', sections.rs, true)
					});
				}

				// Narrative header missing, append missing sections after PC (or RS)
				const anchor = pcSpan || rsSpan;
				if (anchor && appendAfterAnchor) {
					const missingOps = [];
					const hasAfterPcInsert = Boolean(sections.narrative || newTacs.length || anchor.nextHeader);
					if (rsSpan && !pcSpan && sections.pc) {
						missingOps.push(...buildHeaderAndBodyOps('Probable Cause:', sections.pc, hasAfterPcInsert));
					}
					if (sections.narrative) {
						missingOps.push(...buildHeaderAndBodyOps('Narrative:', sections.narrative, Boolean(anchor.nextHeader || newTacs.length)));
					}
					for (let i = 0; i < newTacs.length; i++) {
						const tac = newTacs[i];
						const moreAfter = (i < newTacs.length - 1) || Boolean(anchor.nextHeader);
						missingOps.push(...buildHeaderAndBodyOps(`POV TAC-${tac.num}:`, tac.text, moreAfter));
					}
					if (missingOps.length) {
						const at = clampEnd(anchor.bodyEndOffset);
						replacements.push({
							start: at,
							deleteLen: 0,
							insertOps: missingOps
						});
					}
				}
			}

			// Update any pre-existing POV TAC-N sections in-place
			for (const tac of tacsList) {
				const existing = existingTacMap.get(tac.num);
				if (existing) {
					const end = clampEnd(existing.bodyEndOffset);
					const moreAfter = Boolean(existing.nextHeader);
					replacements.push({
						start: existing.bodyStartOffset,
						deleteLen: Math.max(0, end - existing.bodyStartOffset),
						insertOps: buildBodyDeltaOps(tac.text, moreAfter)
					});
				}
			}
		}

		// Optional atomic Processed Suspect update in the same Delta pass
		if (Array.isArray(sections?.processedSuspects) && sections.processedSuspects.length) {
			const psRep = planProcessedSuspectReplacement(raw, lines, spans, sections.processedSuspects, editableEnd);
			if (psRep) {
				if (replacements.length > 0 && psRep.start === editableEnd && editableEnd === 0) {
					psRep.insertOps.unshift({ insert: '\n' });
				}
				replacements.push({
					start: psRep.start,
					deleteLen: psRep.deleteLen,
					insertOps: psRep.insertOps
				});
			}
		}

		// Sort ascending by start; merge or order cleanly
		replacements.sort((a, b) => a.start - b.start);

		// Avoid leaving an extra trailing blank paragraph when replacing up to Quill's final '\n'
		if (raw.endsWith('\n') && replacements.length) {
			const lastRep = replacements[replacements.length - 1];
			if (lastRep.start + lastRep.deleteLen === editableEnd && lastRep.insertOps.length >= 2) {
				const tail = lastRep.insertOps[lastRep.insertOps.length - 1];
				if (tail && tail.insert === '\n' && !tail.attributes) {
					lastRep.insertOps.pop();
				}
			}
		}

		const deltaOps = [];
		let cursor = 0;
		for (const rep of replacements) {
			const gap = rep.start - cursor;
			if (gap > 0) {
				deltaOps.push({ retain: gap });
			}
			if (rep.deleteLen > 0) {
				deltaOps.push({ delete: rep.deleteLen });
			}
			for (const op of rep.insertOps) {
				deltaOps.push(op);
			}
			cursor = rep.start + rep.deleteLen;
		}

		return deltaOps;
	}

	function buildFullReportHtml(sections) {
		const parts = [];
		if (sections.rs) {
			parts.push(`<p><strong>Reasonable Suspicion:</strong></p>${markdownToParagraphHtml(sections.rs, Boolean(sections.pc || sections.narrative || (sections.tacs && sections.tacs.length)))}`);
		}
		if (sections.pc) {
			parts.push(`<p><strong>Probable Cause:</strong></p>${markdownToParagraphHtml(sections.pc, Boolean(sections.narrative || (sections.tacs && sections.tacs.length)))}`);
		}
		if (sections.narrative) {
			parts.push(`<p><strong>Narrative:</strong></p>${markdownToParagraphHtml(sections.narrative, Boolean(sections.tacs && sections.tacs.length))}`);
		}
		const tacs = Array.isArray(sections.tacs) ? sections.tacs : [];
		for (let i = 0; i < tacs.length; i++) {
			const tac = tacs[i];
			parts.push(`<p><strong>POV TAC-${tac.num}:</strong></p>${markdownToParagraphHtml(tac.text, i < tacs.length - 1)}`);
		}
		return parts.join('');
	}

	function buildFullReportPlain(sections, withMarkdown = false) {
		const fmt = (txt) => withMarkdown ? String(txt || '').trim() : stripMarkdownBold(String(txt || '').trim());
		const parts = [];
		if (sections.rs) parts.push(`Reasonable Suspicion:\n${fmt(sections.rs)}`);
		if (sections.pc) parts.push(`Probable Cause:\n${fmt(sections.pc)}`);
		if (sections.narrative) parts.push(`Narrative:\n${fmt(sections.narrative)}`);
		const tacs = Array.isArray(sections.tacs) ? sections.tacs : [];
		for (const tac of tacs) {
			if (tac.text) parts.push(`POV TAC-${tac.num}:\n${fmt(tac.text)}`);
		}
		return parts.join('\n\n').trim();
	}

	return {
		escHtml,
		stripThinkBlocks,
		sanitizeSectionBody,
		hasAnySection,
		cleanStreamingTail,
		parseUnifiedToSections,
		markdownInlineToTokens,
		splitParagraphs,
		mdToHtmlBold,
		htmlBoldToMd,
		markdownToParagraphHtml,
		stripMarkdownBold,
		normalizeLineText,
		isPlaceholderLine,
		classifyHeaderLine,
		indexDocumentLines,
		findSectionSpans,
		extractNarrativeNotes,
		extractExistingSections,
		extractTemplateMeta,
		isProcessedSuspectHeader,
		isApprovalHeader,
		isProcessedSuspectPlaceholder,
		formatProcessedByLabel,
		formatProcessedSuspectLines,
		mergeProcessedSuspectLines,
		planProcessedSuspectDeltaOps,
		buildBodyDeltaOps,
		planQuillDeltaOps,
		buildFullReportHtml,
		buildFullReportPlain
	};
});
