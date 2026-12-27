# Changelog

## 1.3.1 — 2026-12-28

### Token-Saving Compact Prompt Toggle
- Added a toggleable **Compact Prompt** mode (`compactPrompt`, enabled by default) in **Side Panel Settings** and **Full Options**, cutting fixed input prompt overhead by **~62–64%** (~752 tok EN / ~841 tok ID using tightened rules + 1 few-shot example) while preserving concise 1–2 sentence RS/PC formatting, 5W+1H bolding, and anti-hallucination rules.
- Updated the Editor's live cost estimator to dynamically reflect Compact vs Full prompt overhead.

## 1.3.0 — 2026-12-28

### Tangan Kanan MDT Rebrand, UI/UX Pro Max & Streamlined Architecture
- **Rebrand & Cleaner Status Chrome:** Rebranded to **Tangan Kanan MDT**, unified status badges to `Ready`, and removed status dots across the Side Panel, Options page, injected MDT bar, and Toast notifications.
- **UI/UX Pro Max Overhaul:** Introduced shared tactical design tokens (`src/shared/tokens.css`) with WCAG AA 4.5:1+ dark-mode contrast, unified 1.75px-stroke SVG icons, semantic heading/ARIA tablist landmarks with keyboard navigation, visible `<label for>` pairs, 3-tier CTA hierarchy, custom `<select>` chevrons, tabular numerals, responsive Options layout, and `prefers-reduced-motion` support.
- **Concise RS & PC Prompt Refinement:** Tightened `Reasonable Suspicion` and `Probable Cause` prompts and few-shots to strictly 1–2 short sentences focused on the core legal trigger/arrest basis (leaving pursuit progression, medical care, and transport/booking exclusively to `Narrative`), reducing fixed input prompt overhead by ~11%.
- **Streamlined Direct-Only Engine:** Removed the legacy PHP backend proxy (`generate.php`) along with `localhost` / `127.0.0.1` and `optional_host_permissions`, and removed the 90 (Robbery) / Multi-TAC mode UI and prompts.
- **Support Link:** Added a compact BagiBagi support button (`https://bagibagi.co/xppaicyberr`) to the Side Panel header and injected MDT inline bar.

## 1.2.0 — 2026-12-23

### Chrome Sidebar & Processed Suspect Auto-Fill
- Migrated extension UI from the injected Shadow DOM drawer and popup to Chrome's native **Side Panel (`chrome.sidePanel`)**, with toolbar icon toggle, `Alt+Shift+K`, and lightweight closed-shadow toast notifications on MDT.
- Made the inline MDT bar compact and removed the inline language dropdown.
- Added automatic **`Processed Suspect :`** filling from the iMe MDT **Criminals** section (`<Suspect Name> - Processed by #XXX Officer/Deputy Name`), with smart deduplication preserving existing manually filled entries, 1-click inline `+ Suspects (N)`, optional auto-fill during `Auto-Complete`, and an interactive suspect checklist in the Chrome Sidebar.

## 1.1.0 — 2026-12-23

### Security Hardening
- Switched `TK Panel` Shadow DOM to `mode: 'closed'` so third-party scripts on `mdt.imeroleplay.com` cannot inspect drawer DOM or key inputs.
- Removed raw API keys from content-script `GET_SETTINGS` / `SAVE_SETTINGS` responses; content scripts now receive only fingerprint IDs and masked key previews, using write-only/ID-based `ADD_KEYS`, `REMOVE_KEY`, `SET_ACTIVE_KEY`, and `TEST_KEYS`.
- Enforced privileged sender validation (`chrome-extension://`) on `executionMode`, `phpProxyUrl`, and raw key access.

### Bug Fixes
- Fixed false-positive "MDT updated" toast when AI output lacks valid section headers; added Raw AI Output fallback viewer and Retry action.
- Fixed bold headers (`**Reasonable Suspicion:**`) leaving literal `**` lines in Quill/MDT and added `<think>` block stripping + section body sanitization.
- Separated `tk_ext_key_state` (`activeKeyId`) from `tk_ext_settings` and added `settingsDirty` tracking so key rotation and external storage events never wipe unsaved Settings edits.
- Fixed "Set Active" key and key removal index drift by tracking active keys via deterministic fingerprint IDs.
- Fixed UI getting stuck in "Generating..." after an extension reload with an `isExtensionAlive()` guard and Refresh toast.
- Scoped `Escape` key closing in Docked mode so typing in the MDT page is not interrupted.
- Fixed re-running inline Auto-Complete on an already-formatted Narrative by offering to regenerate from the original rough notes.
- Re-attached inline editor input watcher automatically if `Join Editor` remounts `.ql-editor`.
- Removed fabricated patrol location from Standard Few-Shot #2 and added an explicit anti-hallucination rule to Standard EN/ID prompts.

### Reliability & Performance
- Added 15s response-header timeout, 30s mid-stream idle timeout, and 300s total cap so long multi-TAC Code 90 reports are never prematurely aborted.
- Added `finish_reason === 'length'` truncation detection with warning banner and dynamic `max_tokens` scaling by TAC count.
- Persisted typed key cooldowns (429 rate-limit, 401/403 invalid, 402 no-credit) in `chrome.storage.session`.
- Upgraded keepalive heartbeat to bidirectional `ping` / `PONG` + `chrome.runtime.getPlatformInfo()` backup.
- Serialized service-worker storage mutations through a promise queue to eliminate read-modify-write races.

### New Features & UX
- **Per-Incident Auto-Saved Drafts** (LRU 50 incidents) restoring Standard & Code 90 TAC inputs automatically.
- **Editable Output Boxes & Per-Section Refine** (`More concise`, `More formal`, `Add detail`, `Fix grammar`) preserving `**5W+1H**` bold formatting.
- **Fact Guard** (zero-cost local cross-check of license plates, MDT IDs, callsigns, and times between rough notes and generated output).
- **Pre-Flight 5W+1H Checklist** live badges under the input area.
- **Officer Profile** (Rank, Name, Badge #, Callsign, Department) & **MDT Template Metadata** (`Date`, `Unit Responding`, `First Responder`, `Location Occured`, `Processed Suspect`) injected automatically into prompts.
- **Page-Pushing Dock Mode**, **Discord MD** action in success toasts, bilingual Popup & Options UI, `pnpm check`, `pnpm pack:ext`, and GitHub Actions CI.

## 1.0.0 — 2026-12-14
- Initial MV3 Chrome Extension release with 1-click Auto-Complete, Code 90 Multi-TAC drawer, live Quill Delta streaming, multi-key rotation/failover, Dock mode, Diff preview, Discord MD copy, History filters/pinning, and global keyboard shortcuts.
