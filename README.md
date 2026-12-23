# Tangan Kanan XPP — iMe MDT Auto-Editor (Chrome Extension v1.2.0)

> **Language / Bahasa:** [English](#english) | [Bahasa Indonesia](#bahasa-indonesia)

---

<a id="english"></a>

## English

Chrome Extension (Manifest V3) for **iMe MDT** (`https://mdt.imeroleplay.com/incident/...`) that automatically generates and fills structured **5W+1H bold** police incident reports directly inside the MDT editor.

Simply write rough patrol notes under **`Narrative:`** in the MDT template (or inside **`TK Panel`**), and the extension automatically generates and populates:
- **`Reasonable Suspicion:`** (5W+1H bold)
- **`Probable Cause:`** (5W+1H bold)
- **`Narrative:`** (chronological 5W+1H bold)
- **`POV TAC-N:`** (when using **90 / Robbery** multi-TAC mode)

### Key Features

1. **1-Click Auto-Complete on iMe MDT (`Alt+Shift+A`)**
   - Injects a compact tactical bar right above the `Description` editor with a live context badge (`112w · ready`, `90 · 3 TAC`), inline language selector (`Auto / ID / EN`), **`Auto-Complete` / `Stop`**, per-incident **`Undo`**, and **`TK Panel`** (`Alt+Shift+K`).
   - Automatically clicks **`Join Editor`** if `Read-only`, streams edits live into Quill via Delta ops with 1-click **Undo**, and guards against accidentally re-formatting an already-generated Narrative.

2. **Native Chrome Side Panel (`chrome.sidePanel`)**
   - Click the extension toolbar icon, press `Alt+Shift+K`, or click **`TK Panel`** on iMe MDT to open the native browser sidebar right beside MDT (no overlapping modal, native Chrome resizing, works standalone on any tab too!).
   - Runs in a trusted `chrome-extension://` origin completely isolated from `mdt.imeroleplay.com`, with a **Stream-Safe Key Manager** (keys masked by default for Twitch/YouTube/Discord screen-share).
   - **Pre-Flight 5W+1H Checklist** (`When / Who / Where / What / Why / How`) & **Zero-Cost Fact Guard** cross-checking license plates, MDT warrant IDs, callsigns, and times between input and output.
   - **Editable Output + Per-Section Refine (`↻`)**: edit any generated section inline while preserving `**bold**`, or refine a single section (`More concise`, `More formal`, `Add detail`, `Fix grammar`).
   - **Before/After Diff View**, **Copy Rich**, **Discord MD** (preserves `**5W+1H**` markdown bold), **Per-Incident Auto-Saved Drafts**, **Officer Profile** + **MDT Template Metadata** context injection, and **History** (filters, pin/star, preview, single delete, 2-step Clear confirm).

3. **Resilient AI Engine (OpenRouter + Groq + Optional PHP Proxy)**
   - **Direct AI API (Recommended):** OpenRouter (`google/gemma-4-31b-it`, `sk-or-...`) and/or Groq (`qwen/qwen3.8-27b`, `gsk_...`) with automatic multi-key rotation, persisted typed cooldowns (`429` / `401` / `402`), 15s header + 30s idle streaming timeouts, dynamic `max_tokens` scaling, truncation warnings, and **Test All Keys** with OpenRouter balance lookup.
   - **PHP Backend Proxy (`generate.php`):** Optional self-hosted mode configured securely in Full Options.

### Quick Start

1. **Get an API Key:** Create a key at [OpenRouter Keys](https://openrouter.ai/settings/keys) (`sk-or-v1-...`) and/or [Groq Console Keys](https://console.groq.com/keys) (`gsk_...`).
2. **Load Unpacked in Chrome:** Open `chrome://extensions` → enable **Developer mode** → **Load unpacked** → select the `TanganKananEXT` folder.
3. **Configure Keys & Officer Profile:** Click the extension icon → paste your key (masked automatically) or open **Full Options** to manage multiple keys, test balances, and set your Officer Profile (Rank, Name, Badge #, Callsign, Department).
4. **Use on iMe MDT:** Open any `/incident/<id>` page, type rough notes under `Narrative:`, and click **`Auto-Complete`** (or press `Alt+Shift+A`).

### Keyboard Shortcuts

- `Alt+Shift+A` — 1-Click Auto-Complete on active MDT incident
- `Alt+Shift+K` — Open Tangan Kanan XPP Chrome Sidebar
- `Ctrl+Enter` — Generate inside Sidebar
- Toolbar icon click — Toggle Chrome Sidebar
- Customize shortcuts anytime at `chrome://extensions/shortcuts`.

### Development & Packaging (`pnpm`)

```powershell
pnpm check      # Syntax check all JS/MJS files
pnpm test       # Run full unit test suite
pnpm pack:ext   # Build clean dist/tangan-kanan-xpp-v1.2.0.zip
```

---

<a id="bahasa-indonesia"></a>

## Bahasa Indonesia

Chrome Extension (Manifest V3) untuk **iMe MDT** (`https://mdt.imeroleplay.com/incident/...`) yang secara otomatis menyusun dan mengisi laporan insiden berformat **5W+1H bold** langsung di dalam editor MDT.

Cukup tulis catatan kasar patroli di bawah **`Narrative:`** pada template MDT (atau langsung di **`TK Panel`**), maka ekstensi otomatis mengisi **`Reasonable Suspicion:`**, **`Probable Cause:`**, **`Narrative:`**, dan **`POV TAC-N:`** (mode 90 / Robbery).

### Fitur Utama

1. **Auto-Complete 1-Klik di iMe MDT (`Alt+Shift+A`)**
   - Bar taktis ringkas di atas editor `Description` dengan badge konteks (`112w · siap`, `90 · 3 TAC`), pemilih bahasa cepat (`Auto / ID / EN`), tombol **`Auto-Complete` / `Stop`**, **`Undo`** terisolasi per incident, dan **`TK Panel`** (`Alt+Shift+K`).
   - Otomatis klik **`Join Editor`** jika masih `Read-only`, menulis live via Quill Delta, dan mendeteksi jika Anda tidak sengaja menekan Auto-Complete ulang pada `Narrative:` yang sudah diformat (menawarkan opsi **Pakai Catatan Asli**).

2. **Chrome Sidebar Asli (`chrome.sidePanel`)**
   - Klik ikon ekstensi di toolbar Chrome, tekan `Alt+Shift+K`, atau klik **`TK Panel`** di iMe MDT untuk membuka sidebar bawaan Chrome tepat di sebelah MDT (tanpa menutupi halaman, resize bawaan Chrome, dan bisa dipakai standalone di tab mana pun!).
   - Berjalan di origin `chrome-extension://` yang terisolasi penuh dari `mdt.imeroleplay.com`, lengkap dengan **Key Manager Aman untuk Stream** (tersamar secara default untuk Twitch/YouTube/Discord).
   - **Checklist 5W+1H Pra-Generate** (`When / Who / Where / What / Why / How`) & **Fact Guard** lokal tanpa biaya API yang mengecek kecocokan plat nomor, MDT ID, callsign, dan waktu antara catatan dan hasil AI.
   - **Edit Langsung & Revisi Per-Bagian (`↻`):** Klik teks hasil untuk mengedit inline (bold tetap terjaga) atau revisi satu bagian saja (`Lebih ringkas`, `Lebih formal`, `Tambah detail`, `Perbaiki bahasa`).
   - **Diff Sebelum/Sesudah**, **Salin Rich** & **Discord MD** (`**bold**` terjaga), **Draft Tersimpan Otomatis per Incident**, **Profil Petugas** + **Konteks Metadata Template MDT**, serta **Riwayat** (filter, sematkan/pin, preview, hapus satuan, konfirmasi 2 langkah).

3. **Mesin AI Andal (OpenRouter + Groq + Opsional PHP Proxy)**
   - Mendukung rotasi multi-key, cooldown tersimpan di session (`429` / `401` / `402`), timeout header 15 detik & idle stream 30 detik (aman untuk laporan Code 90 panjang), deteksi output terpotong (`max_tokens`), dan **Tes Semua Key** lengkap dengan info sisa saldo OpenRouter.

### Langkah Cepat

1. **Buat API Key:** Buat key di [OpenRouter Keys](https://openrouter.ai/settings/keys) (`sk-or-v1-...`) dan/atau [Groq Console Keys](https://console.groq.com/keys) (`gsk_...`).
2. **Install di Chrome:** Buka `chrome://extensions` → aktifkan **Developer mode** → klik **Load unpacked** → pilih folder `TanganKananEXT`.
3. **Atur Key & Profil Petugas:** Klik ikon ekstensi → masukkan key (tersamar otomatis) atau buka **Full Options** untuk mengelola multi-key, cek saldo, dan mengisi Profil Petugas.
4. **Pakai di iMe MDT:** Buka halaman `/incident/<id>`, ketik catatan singkat di bawah `Narrative:`, lalu klik **`Auto-Complete`** (atau tekan `Alt+Shift+A`).

### Pengembangan & Pengemasan (`pnpm`)

```powershell
pnpm check      # Cek sintaks semua file JS/MJS
pnpm test       # Jalankan seluruh unit test
pnpm pack:ext   # Kemas zip bersih ke dist/tangan-kanan-xpp-v1.2.0.zip
```
