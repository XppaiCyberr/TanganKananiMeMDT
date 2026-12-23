# Tangan Kanan XPP — Review & Upgrade Plan (claudeplan.md)

> Review date: 2026-12-23 · Reviewed version: `manifest 1.0.0` (post Dec-14 upgrade: ai-engine, dock drawer, key manager, shortcuts)
> Baseline: `pnpm test` → **29/29 pass**, `node --check` on all `src/**/*.js` → clean.
> Project has **no git repo** and no changes since 2026-12-14.

Priority legend: **P0** = user-visible bug / security risk, fix first · **P1** = reliability or important UX · **P2** = polish / nice-to-have.

---

## 0. Summary

| Area | Count | Highlights |
|---|---|---|
| Bugs | 11 | Wrong "MDT updated" toast on empty output, stray `**` lines in MDT, unsaved settings/keys wiped, UI stuck busy after extension reload, 120s cap cutting long reports |
| Security | 4 | Open shadow root shows API keys to the MDT page, raw keys sent to content scripts, sensitive messages accepted from content scripts |
| Reliability / Perf | 6 | Cooldowns lost on SW restart, no timeout before response headers, keepalive only goes one way, invalid keys retried every run |
| Prompt quality | 3 | Few-shot examples teach the model to invent facts, Standard prompts lack a "don't invent" rule, output cut off at max tokens without a warning |
| New features | 10 | Re-generate from original notes, per-incident drafts, editable output + per-section regen, fact guard, officer profile, template metadata, … |
| DX / Tooling | 6 | git init, pack script, README refresh, version bump, lint, CI |

---

## 1. Bugs (verified)

### B1 — P0 · "MDT updated" success toast even when nothing was written
- **Where:** [content.js](file:///f:/2026/TanganKananEXT/src/content/content.js#L364) `done` handler → [mdt-dom.js `finish()`](file:///f:/2026/TanganKananEXT/src/content/mdt-dom.js#L992-L1017)
- **Repro (verified):** model returns text without headers (refusal, wrong format) → `parseUnifiedToSections` gives all-empty sections → `planQuillDeltaOps` returns `0` ops → in streaming mode `needsFinalDelta === false` → `finish()` returns `ok:true` → green toast "MDT updated".
- **Fix:**
  1. Add `Parser.hasAnySection(sections)` and check it in the `done` handler **before** applying.
  2. If empty: don't apply, show toast "AI output could not be parsed" with actions **View Raw** / **Retry**, keep `raw` visible in the drawer (new "Raw" fallback box).
  3. In `finish()`, return `{ ok:false, reason:'empty' }` when there's nothing to commit.
- **Test:** add a unit test for empty sections → `finish()` must not report success.

### B2 — P0 · Bold headers leave a literal `**` line in the MDT
- **Where:** [report-parser.js L39-41](file:///f:/2026/TanganKananEXT/src/shared/report-parser.js#L39)
- **Repro (verified):** output `**Reasonable Suspicion:**\nRS body` → `rs = "**\nRS body"` → `splitParagraphs` makes the paragraph `"**"` → a literal `**` line is inserted into Quill/MDT.
- **Fix:** allow `\*{0,2}` after the colon in all header regexes (`...Suspicion[ \t*]*:[ \t*]*`), plus a `sanitizeSectionBody()` that strips leading/trailing unmatched `**` and stray `#`/`-` bullets.
- **Test:** parser test with bold headers (EN + ID aliases).

### B3 — P0 · Unsaved Settings / Key Manager edits get wiped silently
- **Where:** [drawer.js `applySettingsToUi` L1575-1578](file:///f:/2026/TanganKananEXT/src/content/drawer.js#L1575) is called from [content.js storage listener L742](file:///f:/2026/TanganKananEXT/src/content/content.js#L742)
- **Root cause:** any settings write resets `state.draftKeys`, exec mode, proxy URL and checkboxes. That includes the **key rotation the service worker does after every successful generation** ([service-worker.js L245](file:///f:/2026/TanganKananEXT/src/background/service-worker.js#L245)), dragging the drawer width, changing language on the inline bar, or another tab saving.
- **Fix:**
  1. Move `keyIndex` out of `tk_ext_settings` into its own key (`tk_ext_key_state`, or `chrome.storage.session`) so rotation stops touching settings.
  2. In the drawer, track a `settingsDirty` flag: while the Settings form has unsaved edits, only sync the editor fields (model/lang/autoApply) and show an "Unsaved changes" pill instead of overwriting the form.
- **Test:** simulate a storage change while `draftKeys` is dirty → the draft must survive.

### B4 — P0 · "Set Active" key uses the unsaved list's index
- **Where:** [drawer.js L1551](file:///f:/2026/TanganKananEXT/src/content/drawer.js#L1551), [options.js L92](file:///f:/2026/TanganKananEXT/src/options/options.js#L92)
- **Root cause:** `SET_KEY_INDEX` is saved right away against the **stored** key list, while the UI index belongs to the **draft** list (keys added or removed but not saved yet), so the wrong key becomes active. Afterwards `applySettingsToUi` also deletes the draft (B3).
- **Fix:** make "Set Active" change only the draft state and save it with **Save**. Or send `{ type:'SET_ACTIVE_KEY', fingerprint }` (a hash of the key) instead of an index.
- **Also:** removing a key *before* the active one doesn't shift `keyIndex` ([options.js L103](file:///f:/2026/TanganKananEXT/src/options/options.js#L103)), so the active key quietly changes.

### B5 — P0 · UI stuck in "Generating…" after the extension is reloaded or updated
- **Where:** [content.js L274-303](file:///f:/2026/TanganKananEXT/src/content/content.js#L274)
- **Root cause:** `setInlineBusy(true)` and `drawer.setGenerating(true)` run (and the stream session already joins the editor) **before** `chrome.runtime.connect()`. After an extension reload the old content script throws `Extension context invalidated`, so the UI stays busy forever and the editor stays joined.
- **Fix:** add a `isExtensionAlive()` guard (`chrome.runtime?.id`) at the start of `startGeneration`, wrap `connect` in try/catch, and on failure undo the busy state, abort the stream session and show the toast "Extension updated — refresh this MDT tab" with a **Refresh** action.

### B6 — P1 · 120s total timeout kills long reports mid-stream
- **Where:** [ai-engine.js L467](file:///f:/2026/TanganKananEXT/src/shared/ai-engine.js#L467)
- **Root cause:** `totalTimeoutMs` covers the **whole streaming time**. A Code 90 report with 4+ TACs (up to 4096 tokens on a slow route) can go past 120s → it gets aborted, resets to Groq, and the work is lost.
- **Fix:** replace it with an **idle timeout** (no SSE bytes for 30s), keep a separate **header timeout** (see R2), and make the total cap generous (300s).

### B7 — P1 · Output cut off at `max_tokens` is applied silently
- **Where:** [ai-engine.js L268 / L422](file:///f:/2026/TanganKananEXT/src/shared/ai-engine.js#L268)
- **Fix:** capture `choices[0].finish_reason` in `processSseLine`. If it's `length`, send `{ truncated:true }` in `done` and show the warning "Report may be incomplete (token limit)" plus a **Continue** action. Also scale `max_tokens` with the TAC count (e.g. `2048 + 700 × tacs`, capped at 8192).

### B8 — P1 · Esc closes the drawer while typing in the MDT (docked mode)
- **Where:** [drawer.js L1802](file:///f:/2026/TanganKananEXT/src/content/drawer.js#L1802)
- **Fix:** only close when focus is inside the drawer (`e.composedPath().includes(host)`) **or** in overlay mode.

### B9 — P1 · Re-running Auto-Complete re-formats the already-generated Narrative
- **Where:** [content.js `handleInlineAutoComplete`](file:///f:/2026/TanganKananEXT/src/content/content.js)
- **Root cause:** after a report is applied, `Narrative:` holds the *formal* text. Clicking Auto-Complete again sends that formal text as "rough notes", so quality drifts and the original notes are gone.
- **Fix:** before generating, compare the current narrative with the newest history item for the same `incidentId`. If it matches that item's generated narrative, ask: **Use original notes** (from history input) / **Use current text**. (Related feature F1.)

### B10 — P2 · Inline badge stops updating after Join Editor swaps the editor
- **Root cause:** `attachEditorWatcher` only runs when the bar is (re)injected. If MDT replaces the `.ql-editor` node while the bar stays connected, the new editor never gets an `input` listener.
- **Fix:** in `scheduleScan`, also re-check `ctx.editorEl !== lastWatchedEditor` (a cheap check).

### B11 — P2 · Few-shot examples teach the model to invent facts (prompt bug)
- **Where:** [prompts.js L105](file:///f:/2026/TanganKananEXT/src/shared/prompts.js#L105) and [L131](file:///f:/2026/TanganKananEXT/src/shared/prompts.js#L131)
- **Root cause:** `FEW_SHOT_2_USER` never mentions a patrol area, yet the assistant Narrative starts with "While patrolling **the municipal area**". The model learns to fabricate a location.
- **Fix:** rewrite that opening ("Responding to a dispatch call…" / "Menindaklanjuti panggilan dispatch…") and add rule #10 to `SYSTEM_PROMPT_EN` / `SYSTEM_PROMPT_ID` ([L36](file:///f:/2026/TanganKananEXT/src/shared/prompts.js#L36), [L73](file:///f:/2026/TanganKananEXT/src/shared/prompts.js#L73)): *"Do NOT invent officers, locations, plates, times, or facts not present in the notes."* (Only the Code 90 prompts have it today.)

---

## 2. Security hardening

### S1 — P0 · Open Shadow DOM shows API keys to the MDT page
- **Where:** [drawer.js L587](file:///f:/2026/TanganKananEXT/src/content/drawer.js#L587) `attachShadow({ mode: 'open' })`
- **Risk:** `mdt.imeroleplay.com` is a third-party site. Its JS can read `#tk-xpp-ext-host.shadowRoot`, including the **Add Key input value** and **revealed keys**, and can even click "Reveal".
- **Fix:** use `mode: 'closed'`, and adopt S2 so raw keys never reach the content-script DOM at all.

### S2 — P0 · Raw API keys are sent to content scripts
- **Where:** `GET_SETTINGS` / `SAVE_SETTINGS` responses ([service-worker.js L403-413](file:///f:/2026/TanganKananEXT/src/background/service-worker.js#L403))
- **Fix:**
  - For content-script senders, return a **sanitized** view: `keys: [{ id, provider, masked, active, cooldownMs }]` with no raw values.
  - Drawer Key Manager uses new messages: `ADD_KEYS { keys[] }` (write-only), `REMOVE_KEY { id }`, `SET_ACTIVE_KEY { id }`, `TEST_KEYS`.
  - "Reveal" exists only in the Options page (an extension origin).

### S3 — P1 · Sensitive messages accepted from any sender
- **Where:** [service-worker.js L397](file:///f:/2026/TanganKananEXT/src/background/service-worker.js#L397)
- **Fix:** check `sender`. Allow changes to `executionMode`, `phpProxyUrl` and raw-key reads **only** when `sender.url` starts with `chrome-extension://${chrome.runtime.id}/`. Content scripts may only change "safe" fields (`model`, `lang`, `uiLang`, `autoApplyOnGenerate`, `drawerDocked`, `drawerWidth`). This stops a compromised content context from pointing generation at `localhost` with keys attached.

### S4 — P2 · Page can see or spoof bridge traffic
- **Where:** [page-bridge.js](file:///f:/2026/TanganKananEXT/src/content/page-bridge.js) — `window` CustomEvents are visible to page scripts.
- **Fix (low priority, MDT is semi-trusted):** create a private `MessageChannel` at bootstrap (content → main world, transfer `port2` with a one-time handshake), so req/res travel over the private port instead of global events.

---

## 3. Reliability & performance

| ID | Pri | Item | Fix |
|---|---|---|---|
| R1 | P1 | 429 cooldowns live in SW memory and are lost when the MV3 worker restarts (~30s idle) | Persist in `chrome.storage.session` (`tk_cooldowns`), load lazily |
| R2 | P1 | No timeout before response headers; a hung provider waits for the full total timeout before failover | Add a `headerTimeoutMs` (15s) around `fetch()` separate from TTFB |
| R3 | P1 | Keepalive `ping` only goes SW → content, which doesn't reset the SW idle timer | Content replies `PONG` on the port; SW also calls `chrome.runtime.getPlatformInfo()` on each heartbeat as a backup |
| R4 | P1 | Invalid (401/403) and out-of-credit (402) keys are retried first every run | Mark them in cooldown: 401/403 → 30 min "invalid", 402 → 10 min "no credit"; show them in Key Manager |
| R5 | P2 | Reasoning models (Groq Qwen) may stream `<think>` / `reasoning` before content → false TTFB timeout, and think text gets into `raw` | Count any SSE data as activity for TTFB; strip `<think>…</think>`; send `reasoning_format:"hidden"` for Groq (verify model support) |
| R6 | P2 | `saveSettings` does read-modify-write with no locking (rotation vs user save race) | Fixed mostly by B3 (key state split); also chain writes through a promise queue in the SW |

---

## 4. New features (prioritized)

### F1 — P1 · Per-incident drafts + "Regenerate from original notes"
- Save drawer inputs (standard + Code 90 TACs) to `chrome.storage.local` under `tk_drafts[incidentId]`, debounced 500ms; restore on open/route change; keep max 50 drafts with LRU cleanup.
- Fixes B9: always keep the rough notes, even after the MDT has been overwritten.

### F2 — P1 · Editable output + per-section regenerate / refine
- Output boxes become `contenteditable` (plain text with `**bold**` preserved), and **Apply** uses the edited text.
- Per-section actions: **Regenerate**, and refine chips (`More concise`, `More formal`, `Add detail`, `Fix grammar`). Uses a new `buildRefineMessages(section, text, instruction, notes)` in `prompts.js`, which also costs fewer tokens.

### F3 — P1 · Fact Guard (local, no extra API cost)
- Pull plates (`[A-Z]{2,4}\s?\d{3,4}`), MDT IDs, times (`\d{1,2}[:.]\d{2}`), callsigns (`\d{2}-[A-Z]+-\d{3}`) and dates from the input, then cross-check them in the output.
- Show ⚠ chips: "Plate `SEP 8474` missing" / "New plate `SEP 8747` not in notes (possible hallucination)".
- Pure function in `src/shared/fact-guard.js`, fully unit-testable.

### F4 — P1 · Pre-flight 5W+1H checklist
- Live badges under the input (`When`, `Where`, `Who`, `What`, `Why`, `How`) using light ID/EN keyword and regex checks; missing ones are dimmed and hint what to add. Optional "warn before generating if fewer than 3 are covered".

### F5 — P2 · Officer Profile
- Settings: Rank, Name, Badge #, Callsign, Department (LSPD/BCSO/SASP…). Added to the user message as `[OFFICER PROFILE]` so first-person narratives use the right identity without retyping it.

### F6 — P2 · MDT template metadata context
- Read `Date`, `Unit Responding`, `First Responder`, `Location Occured`, `Main Penal Code` from the template as read-only AI context (`extractTemplateMeta()` in `report-parser.js`). Optional: auto-fill `Date :` / `Location Occured :` when they are still `__`.

### F7 — P2 · Custom models + model catalog
- Free-text model ID per provider (OpenRouter / Groq) plus a pricing override; keep the default list in `constants.js`. Optional "OpenAI-compatible endpoint" (Ollama / LM Studio).

### F8 — P2 · Incident mode presets + Department SOP pack
- New modes: **Traffic / Felony Stop**, **Use of Force / OIS**, **Warrant / Raid**, each with its own system-prompt add-on and one few-shot.
- **SOP pack** JSON (glossary, custom headers, locations) with Export/Import so supervisors can share it.

### F9 — P2 · Voice dictation
- Mic button using `webkitSpeechRecognition` (`id-ID` / `en-US`) that appends to the active textarea. Push-to-talk with `Alt+Shift+V`.

### F10 — P2 · History export / import + stats
- Export/Import JSON (with merge + dedupe by id), plus a small stats line: reports this week and estimated total spend from usage.

---

## 5. UX polish

| ID | Pri | Item |
|---|---|---|
| U1 | P1 | **Docked mode should push the page**: set `document.documentElement.style.marginRight = drawerWidth` while docked and open, so the MDT isn't hidden under the panel (restore on close) |
| U2 | P1 | Show a **Raw output** collapsible box when parsing fails (pairs with B1) |
| U3 | P1 | Add an **"Unsaved changes"** indicator and confirm-on-close for the Settings tab (pairs with B3) |
| U4 | P2 | i18n for Popup and Options: they are hardcoded EN/ID today while the drawer is bilingual; reuse `TKClient.t()` |
| U5 | P2 | Show the cost or the "truncated" warning in the success toast; add a **Copy Discord** action to the success toast |
| U6 | P2 | Show the keyboard shortcut in button tooltips everywhere, and show `chrome://extensions/shortcuts` conflicts in Options |

---

## 6. DX / tooling

| ID | Pri | Item |
|---|---|---|
| D1 | P0 | `git init` plus a `.gitignore` (`node_modules/`, `dist/`, `*.rar`, `*.zip`). There's currently no history to roll back to |
| D2 | P1 | `pnpm pack:ext` script (`scripts/pack.mjs`) → `dist/tangan-kanan-xpp-vX.Y.Z.zip` that leaves out `tests/`, `scripts/`, `*.rar`, `claudeplan.md`. Remove `TanganKananEXT.rar` from the extension root (it gets shipped with Load unpacked) |
| D3 | P1 | **README refresh**: Dock mode, Key Manager (stream-safe), shortcuts, Discord copy, Diff, History filters/pin. Currently stale (written 2026-11-26) |
| D4 | P2 | Bump to `1.1.0` in `manifest.json`, `package.json`, `APP_VERSION`; add `CHANGELOG.md` |
| D5 | P2 | ESLint (flat config, `pnpm lint`) with browser/webextension globals |
| D6 | P2 | GitHub Actions: `pnpm test` + `pnpm lint` on push |

---

## 7. Rollout plan

```mermaid
flowchart LR
  P1["Phase 1: P0 bugs + security (B1 B2 B3 B4 B5 S1 S2 S3 D1)"] --> P2["Phase 2: Reliability + prompts (B6 B7 B8 B11 R1-R4 U1-U3 D2 D3)"]
  P2 --> P3["Phase 3: Core features (F1 F2 F3 F4 B9 B10)"]
  P3 --> P4["Phase 4: Extras (F5-F10 R5 R6 S4 U4-U6 D4-D6)"]
```

### Phase 1 — Stability & security (est. ~1 day)
1. D1 git init + first commit (a safe baseline before touching anything).
2. B2 parser header fix + `sanitizeSectionBody` → tests.
3. B1 empty-output guard + Raw fallback → tests.
4. B5 extension-alive guard and busy-state rollback.
5. S1 + S2 + S3: closed shadow root, sanitized settings for content scripts, write-only key messages, sender checks.
6. B3 + B4: move `keyIndex` to separate storage, dirty-state handling, id-based active key.

**Acceptance:** `pnpm test` green with ≥ 8 new tests. Grepping the content-script world for `sk-or-` gives no raw keys. Rotating keys during generation no longer resets the Settings form.

### Phase 2 — Reliability & prompt quality (est. ~1 day)
B6 idle timeout, R2 header timeout, B7 truncation detection, R1/R4 persisted cooldowns, R3 PONG keepalive, B11 few-shot fix, B8 Esc scope, U1 page push, D2 pack script, D3 README.

**Acceptance:** a simulated 150s stream completes. A stalled provider (no headers) fails over within about 15s. A truncated output shows the warning.

### Phase 3 — Core features (est. ~2 days)
F1 drafts, B9 regenerate-from-original, F2 editable + per-section refine, F3 Fact Guard, F4 5W+1H checklist, B10.

### Phase 4 — Extras (as needed)
F5–F10, R5, R6, S4, U4–U6, D4–D6.

---

## 8. New tests to add

- `report-parser.test.mjs`: bold headers (B2), `hasAnySection`, `sanitizeSectionBody`, `extractTemplateMeta` (F6).
- `ai-engine.test.mjs`: idle timeout vs a long stream (B6), header timeout (R2), `finish_reason:length` (B7), 401/402 cooldown classes (R4), `<think>` stripping (R5).
- `mdt-dom.test.mjs`: `finish()` with empty sections reports `ok:false` (B1).
- `fact-guard.test.mjs` (new): plate/time/ID extraction, missing and hallucinated detection (F3).
- `service-worker` sender filtering (S3): extract the settings sanitizer into `src/shared/settings-policy.js` so it can be unit-tested.
- `prompts.test.mjs`: Standard prompts include the "Do NOT invent" rule, and few-shot #2 doesn't contain "municipal area" (B11).
