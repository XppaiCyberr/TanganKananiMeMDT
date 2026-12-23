# Tangan Kanan XPP — iMe MDT Auto-Editor (Chrome Extension)

> **Language / Bahasa:** [English](#english) | [Bahasa Indonesia](#bahasa-indonesia)

---

<a id="english"></a>

## English

Chrome Extension (Manifest V3) for **iMe MDT** (`https://mdt.imeroleplay.com/incident/...`) that automatically generates and fills structured **5W+1H bold** police incident reports directly inside the MDT editor.

Simply write rough patrol notes under **`Narrative:`** in the MDT template (or inside the extension side panel), and the extension will automatically generate and populate:
- **`Reasonable Suspicion:`** (5W+1H bold)
- **`Probable Cause:`** (5W+1H bold)
- **`Narrative:`** (chronological 5W+1H bold)
- **`POV TAC-N:`** (when using **90 / Robbery** multi-TAC mode)

### Key Features

1. **1-Click Auto-Complete on iMe MDT**
   - Injects **`Auto-Complete`**, **`Undo`**, and **`TK Panel`** buttons directly above the `Description` editor on iMe MDT incident pages.
   - Reads rough notes under `Narrative:` (and any `POV TAC-N:` notes) while preserving the rest of the template (`Date`, `Main Penal Code`, `Processed Suspect`, etc.).
   - Automatically clicks **`Join Editor`** if the editor is still in `Read-only` mode (configurable in Settings).
   - Streams edits live into the Quill editor atomically with 1-click **Undo** support.

2. **Full Side-Over Drawer (`TK Panel`)**
   - Supports **Standard** and **90 (Robbery / Multi-TAC)** modes with customizable TAC numbers (`+ Add TAC`).
   - Supports **Auto**, **Bahasa Indonesia**, and **English** output languages.
   - Real-time streaming preview, per-section copy & **Copy All**, token/cost estimation, built-in example presets (`Contoh ID` / `Contoh EN`), and local **History** (up to 100 entries).

3. **Two AI Backend Modes**
   - **Direct AI API (Recommended / Standalone):** Connects directly to **OpenRouter** (`google/gemma-4-31b-it`, key prefix `sk-or-...`) and/or **Groq** (`qwen/qwen3.8-27b`, key prefix `gsk_...`) with automatic multi-key rotation and provider failover.
   - **PHP Backend Proxy (`generate.php`):** Optional mode to connect to a self-hosted `generate.php` endpoint.

---

### Step 1: How to Create an API Token (OpenRouter / Groq)

You only need **at least one** API key from either **OpenRouter** or **Groq** (you can also add both for automatic failover).

#### Option A: Create an OpenRouter API Key (Recommended — Gemma 4 31B)

1. Go to **[https://openrouter.ai](https://openrouter.ai)** and click **Sign In** (you can register with Google, GitHub, or email).
2. Open **[https://openrouter.ai/settings/credits](https://openrouter.ai/settings/credits)** and top up a small amount of credit (for example, \$1–\$5 goes a very long way; `google/gemma-4-31b-it` typically costs fractions of a cent per report).
3. Go to **[https://openrouter.ai/settings/keys](https://openrouter.ai/settings/keys)** (or click your profile avatar -> **Keys**).
4. Click **Create API Key**.
5. Enter a name for the key (e.g., `Tangan Kanan MDT`), optionally set a credit limit, and click **Create**.
6. **Copy the generated key immediately** — it starts with `sk-or-v1-...`. Save it somewhere safe because OpenRouter only displays the full key once.

#### Option B: Create a Groq API Key (Fast Alternative / Failover — Qwen 3.8 27B)

1. Go to **[https://console.groq.com](https://console.groq.com)** and sign in (using Google, GitHub, or email).
2. In the left sidebar, click **API Keys** (or open **[https://console.groq.com/keys](https://console.groq.com/keys)** directly).
3. Click **Create API Key**.
4. Enter a display name (e.g., `Tangan Kanan MDT`) and click **Submit**.
5. **Copy the generated key immediately** — it starts with `gsk_...`. Store it safely since it will not be shown again after closing the dialog.

> **Tip — Multi-Key Rotation & Automatic Failover:**
> You can paste multiple keys (one per line) in the extension settings — even mixing OpenRouter (`sk-or-v1-...`) and Groq (`gsk_...`) keys. When **Model** is set to **Auto**, the extension uses OpenRouter first, rotates across your keys on each request, and automatically falls back to Groq if OpenRouter hits a rate limit or error.

---

### Step 2: Install the Extension in Google Chrome

1. Download or clone this repository to a permanent folder on your PC (do not delete or move the folder after loading it).
2. Open Google Chrome (or Edge / Brave) and go to `chrome://extensions`.
3. Turn on **Developer mode** using the toggle in the top-right corner.
4. Click **Load unpacked** in the top-left corner.
5. Select the extension folder (the folder containing `manifest.json`, e.g., `TanganKananEXT`).
6. *(Optional)* Click the puzzle-piece **Extensions** icon in Chrome's toolbar and pin **Tangan Kanan XPP — MDT Auto-Editor** for quick access.

---

### Step 3: Configure & Test Your API Key

1. Click the **Tangan Kanan XPP** icon in the Chrome toolbar (or open **TK Panel -> Settings** on an iMe MDT page, or click **Full Options** in the popup).
2. Make sure Execution Mode is set to **`Direct AI API (OpenRouter / Groq)`**.
3. Select your preferred **Model**:
   - `Auto (Gemma 4 31B)` — Recommended (uses OpenRouter Gemma 4 31B, automatically fails over to Groq Qwen 3.8 27B).
   - `Gemma 4 31B` — OpenRouter only (requires an `sk-or-...` key).
   - `Qwen 3.8 27B` — Groq only (requires a `gsk_...` key).
4. Select **Output Language**: `Auto`, `Bahasa Indonesia`, or `English`.
5. Paste your API key(s) into the **Rolling API Keys** box — **one key per line**:
   ```text
   sk-or-v1-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
   gsk_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
   ```
6. Click **Test** (or **Test Connection**) to verify that your key is valid and reachable.
7. Review the **MDT Auto-Edit Behavior** checkboxes:
   - **Auto-click "Join Editor" if Read-only** (recommended: ON)
   - **Auto-fill MDT after generating in panel** (recommended: ON)
   - **Stream edits live into MDT while generating** (recommended: ON)
   - **Auto-click "Leave" after applying report** (recommended: OFF so you can review before leaving)
   - **Enforce 80-word minimum (Direct mode)** (optional; OFF by default)
8. Click **Save Settings**.

---

### Step 4: How to Use on iMe MDT

#### Method 1: 1-Click Auto-Complete (Fastest — Standard Report)

1. Open an incident page on iMe MDT: `https://mdt.imeroleplay.com/incident/<id>`.
2. Click **Join Editor** (if needed) and type your rough patrol/incident notes under the **`Narrative:`** header in the Description box.
   - Include key facts: date/time, location, officers/units involved, suspect info, vehicle/plate, chronology, and evidence.
3. Click the green **`Auto-Complete`** button on the **Tangan Kanan XPP** bar right above the Description toolbar.
4. The extension will automatically read your `Narrative:` notes, join the editor if still `Read-only`, and stream-fill **`Reasonable Suspicion:`**, **`Probable Cause:`**, and **`Narrative:`** with **5W+1H bold** formatting — leaving other template sections (`Date`, `Main Penal Code`, `Processed Suspect`, etc.) intact.
5. Review the generated report in the MDT editor. If you want to restore your original draft, click **`Undo`** on the bar or in the toast notification.

#### Method 2: Using `TK Panel` (Code 90 / Robbery Multi-TAC & Full Control)

1. On any iMe MDT incident page, click **`TK Panel`** on the inline bar (or click **Open Panel** in the extension popup).
2. In the **Editor** tab, choose the report mode:
   - **`Standard`** — Single incident narrative.
   - **`90 (Robbery)`** — Separate **Main Scene 90** input plus multiple **`POV TAC-N`** boxes (click **`+ Add TAC`** to add more TACs or change the TAC number).
3. Enter your notes:
   - Type/paste notes directly, **or**
   - Click **`Pull MDT`** to import existing `Narrative:` (and any `POV TAC-N:`) text from the active MDT page, **or**
   - Click **`Contoh ID`** / **`Contoh EN`** to test with a built-in example.
4. Select the **Model** and **Language** (`Lang: Auto`, `ID`, or `EN`).
5. Click **`Generate & Fill MDT`** (or press `Ctrl+Enter`).
   - Uncheck **Auto-fill MDT after generate** if you want to preview first and manually click **`Apply to MDT`** later.
6. Use the per-section **`copy`** buttons or **`Copy All`** if you need to paste the report elsewhere (e.g., Discord).
7. Open the **`History`** tab anytime to search, view, or reload past generated reports (saved locally in Chrome).

---

### Optional: PHP Backend Proxy Mode (`generate.php`)

If you host your own `generate.php` server:
1. Open **Popup** or **Full Options** -> switch Execution Mode to **`PHP Backend`**.
2. Enter your full endpoint URL (e.g., `http://localhost:8000/generate.php` or `https://your-domain.com/generate.php`).
3. Click **Test Endpoint** / **Save Settings** (Chrome may prompt you to allow host permission for non-localhost domains).
4. Note: PHP Backend mode enforces a minimum of 80 input words.

---

### Troubleshooting & Security Tips

- **Keep API keys private:** Never share your `sk-or-...` or `gsk_...` keys publicly or commit them to Git. Keys are stored locally in `chrome.storage.local` and are only sent to OpenRouter, Groq, or your configured PHP endpoint.
- **"No API key configured":** Open **TK Panel -> Settings** (or the extension popup), paste a valid key, and click **Save Settings**.
- **HTTP 401 / 402 / 429 error:**
  - `401`: Invalid or revoked API key — generate a new key and save it again.
  - `402`: Insufficient OpenRouter credits — top up credits or add a Groq (`gsk_...`) key.
  - `429`: Rate limit reached — wait a moment or add extra keys for automatic rotation/failover.
- **Inline bar doesn't appear:** Make sure you are on an incident page (`https://mdt.imeroleplay.com/incident/<id>`) that has a `Description` editor, then refresh the page.

---

### Development & Testing (`pnpm`)

```powershell
pnpm test
```

---

<a id="bahasa-indonesia"></a>

## Bahasa Indonesia

Chrome Extension (Manifest V3) untuk **iMe MDT** (`https://mdt.imeroleplay.com/incident/...`) yang secara otomatis menyusun dan mengisi laporan insiden berformat **5W+1H bold** langsung di dalam editor MDT.

Cukup tulis catatan kasar patroli di bawah bagian **`Narrative:`** pada template MDT (atau di side-panel ekstensi), lalu ekstensi akan otomatis membuat dan mengisi:
- **`Reasonable Suspicion:`** (5W+1H bold)
- **`Probable Cause:`** (5W+1H bold)
- **`Narrative:`** (kronologis 5W+1H bold)
- **`POV TAC-N:`** (jika menggunakan mode **90 / Robbery**)

### Fitur Utama

1. **Auto-Complete 1-Klik di Halaman iMe MDT**
   - Tombol **`Auto-Complete`**, **`Undo`**, dan **`TK Panel`** muncul langsung di atas editor `Description` pada halaman incident iMe MDT.
   - Membaca catatan kasar dari bagian `Narrative:` (serta `POV TAC-N:` jika ada) tanpa merusak bagian template lainnya (`Date`, `Main Penal Code`, `Processed Suspect`, dll.).
   - Otomatis klik **`Join Editor`** jika editor masih dalam mode `Read-only` (bisa diatur di Settings).
   - Menulis hasil secara *live streaming* ke editor Quill secara atomik, lengkap dengan tombol **Undo** 1-klik.

2. **Side-Over Drawer Lengkap (`TK Panel`)**
   - Mendukung mode **Standard** dan **90 (Robbery / Multi-TAC)** dengan nomor TAC yang bisa diatur dan tombol `+ Add TAC`.
   - Mendukung bahasa output **Auto**, **Bahasa Indonesia**, dan **English**.
   - Preview streaming real-time, tombol copy per bagian & **Copy All**, estimasi biaya token, tombol contoh (`Contoh ID` / `Contoh EN`), serta **History** lokal (hingga 100 riwayat).

3. **Dua Mode AI Backend**
   - **Direct AI API (Direkomendasikan / Standalone):** Langsung terhubung ke **OpenRouter** (`google/gemma-4-31b-it`, awalan key `sk-or-...`) dan/atau **Groq** (`qwen/qwen3.8-27b`, awalan key `gsk_...`) dengan rotasi multi-key & failover otomatis.
   - **PHP Backend Proxy (`generate.php`):** Mode opsional untuk menghubungkan ekstensi ke server `generate.php` milik sendiri.

---

### Langkah 1: Cara Membuat API Token (OpenRouter / Groq)

Anda cukup memiliki **minimal satu** API key dari **OpenRouter** atau **Groq** (bisa juga mengisi keduanya sekaligus agar failover otomatis berjalan).

#### Opsi A: Cara Membuat API Key OpenRouter (Direkomendasikan — Gemma 4 31B)

1. Buka **[https://openrouter.ai](https://openrouter.ai)** lalu klik **Sign In** (bisa daftar menggunakan akun Google, GitHub, atau email).
2. Buka halaman **[https://openrouter.ai/settings/credits](https://openrouter.ai/settings/credits)** untuk isi saldo credit (cukup mulai dari nominal kecil, misalnya \$1–\$5 sudah cukup untuk sangat banyak laporan karena `google/gemma-4-31b-it` sangat murah).
3. Buka halaman **[https://openrouter.ai/settings/keys](https://openrouter.ai/settings/keys)** (atau klik foto profil pojok kanan atas -> **Keys**).
4. Klik tombol **Create API Key**.
5. Isi nama key (contoh: `Tangan Kanan MDT`), atur batas limit credit jika perlu, lalu klik **Create**.
6. **Segera salin (copy) API key yang muncul** — formatnya diawali `sk-or-v1-...`. Simpan di tempat aman karena OpenRouter hanya menampilkan key lengkap satu kali saja.

#### Opsi B: Cara Membuat API Key Groq (Alternatif Cepat / Failover — Qwen 3.8 27B)

1. Buka **[https://console.groq.com](https://console.groq.com)** lalu login (bisa menggunakan Google, GitHub, atau email).
2. Di menu sebelah kiri, klik **API Keys** (atau langsung buka **[https://console.groq.com/keys](https://console.groq.com/keys)**).
3. Klik tombol **Create API Key**.
4. Masukkan nama key (contoh: `Tangan Kanan MDT`) lalu klik **Submit**.
5. **Segera salin (copy) API key yang muncul** — formatnya diawali `gsk_...`. Simpan di tempat aman karena tidak bisa dilihat ulang setelah pop-up ditutup.

> **Tips — Rotasi Multi-Key & Failover Otomatis:**
> Anda dapat menempelkan lebih dari satu API key (satu key per baris), termasuk mencampur key OpenRouter (`sk-or-v1-...`) dan Groq (`gsk_...`). Jika **Model** disetel ke **Auto**, ekstensi akan memprioritaskan OpenRouter, merotasi key tiap permintaan, dan otomatis berpindah ke Groq bila OpenRouter mengalami limit atau error.

---

### Langkah 2: Cara Install di Google Chrome (Load Unpacked)

1. Unduh atau clone repository ini ke folder permanen di komputer Anda (jangan hapus atau pindahkan folder setelah di-load).
2. Buka Google Chrome (atau Edge / Brave), lalu kunjungi `chrome://extensions`.
3. Aktifkan **Developer mode** pada sakelar di pojok kanan atas.
4. Klik tombol **Load unpacked** di pojok kiri atas.
5. Pilih folder ekstensi ini (folder yang berisi file `manifest.json`, misalnya `TanganKananEXT`).
6. *(Opsional)* Klik ikon puzzle **Extensions** di toolbar Chrome lalu sematkan (**Pin**) **Tangan Kanan XPP — MDT Auto-Editor** agar mudah diakses.

---

### Langkah 3: Konfigurasi & Tes API Key

1. Klik ikon **Tangan Kanan XPP** di toolbar Chrome (atau buka **TK Panel -> Settings** di halaman iMe MDT, atau klik **Full Options** di popup).
2. Pastikan Execution Mode berada di **`Direct AI API (OpenRouter / Groq)`**.
3. Pilih **Model** yang diinginkan:
   - `Auto (Gemma 4 31B)` — Direkomendasikan (memakai OpenRouter Gemma 4 31B, otomatis failover ke Groq Qwen 3.8 27B).
   - `Gemma 4 31B` — Khusus OpenRouter (membutuhkan key `sk-or-...`).
   - `Qwen 3.8 27B` — Khusus Groq (membutuhkan key `gsk_...`).
4. Pilih **Bahasa Output**: `Auto`, `Bahasa Indonesia`, atau `English`.
5. Tempelkan API key Anda ke kolom **Rolling API Keys** — **satu key per baris**:
   ```text
   sk-or-v1-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
   gsk_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
   ```
6. Klik **Test** (atau **Test Connection**) untuk memastikan API key valid dan dapat terhubung.
7. Sesuaikan opsi **MDT Auto-Edit Behavior**:
   - **Auto-click "Join Editor" if Read-only** (disarankan: aktif)
   - **Auto-fill MDT after generating in panel** (disarankan: aktif)
   - **Stream edits live into MDT while generating** (disarankan: aktif)
   - **Auto-click "Leave" after applying report** (disarankan: nonaktif agar bisa dicek dulu sebelum keluar editor)
   - **Enforce 80-word minimum (Direct mode)** (opsional; default nonaktif)
8. Klik **Save Settings**.

---

### Langkah 4: Cara Penggunaan di iMe MDT

#### Metode 1: Auto-Complete 1-Klik (Paling Cepat — Laporan Standar)

1. Buka halaman incident di iMe MDT: `https://mdt.imeroleplay.com/incident/<id>`.
2. Klik **Join Editor** (jika perlu) lalu ketik catatan singkat kronologi kejadian di bawah header **`Narrative:`** pada kolom Description.
   - Cantumkan poin penting: tanggal/jam, lokasi, unit/petugas terlibat, identitas suspek, kendaraan/plat, kronologi, dan barang bukti.
3. Klik tombol hijau **`Auto-Complete`** pada bar **Tangan Kanan XPP** tepat di atas toolbar editor Description.
4. Ekstensi akan otomatis membaca catatan di `Narrative:`, klik **Join Editor** jika masih `Read-only`, lalu mengisi **`Reasonable Suspicion:`**, **`Probable Cause:`**, dan **`Narrative:`** berformat **5W+1H bold** secara live tanpa merusak bagian template lain (`Date`, `Main Penal Code`, `Processed Suspect`, dll.).
5. Periksa hasil laporan di editor MDT. Jika ingin membatalkan perubahan, klik tombol **`Undo`** pada bar atau notifikasi toast.

#### Metode 2: Menggunakan `TK Panel` (Mode 90 / Robbery Multi-TAC & Kontrol Penuh)

1. Di halaman incident iMe MDT, klik tombol **`TK Panel`** pada bar di atas editor (atau klik **Open Panel** dari popup ekstensi).
2. Pada tab **Editor**, pilih mode laporan:
   - **`Standard`** — Untuk laporan insiden biasa.
   - **`90 (Robbery)`** — Menyediakan kolom **Main Scene 90** terpisah serta beberapa kolom **`POV TAC-N`** (klik **`+ Add TAC`** untuk menambah TAC atau ubah nomor TAC sesuai kebutuhan).
3. Masukkan catatan insiden:
   - Ketik/tempel langsung di kolom input, **atau**
   - Klik **`Pull MDT`** untuk menarik teks `Narrative:` (dan `POV TAC-N:`) yang sudah ada di halaman MDT, **atau**
   - Klik **`Contoh ID`** / **`Contoh EN`** untuk mencoba contoh bawaan.
4. Pilih **Model** dan **Bahasa** (`Lang: Auto`, `ID`, atau `EN`).
5. Klik **`Generate & Fill MDT`** (atau tekan `Ctrl+Enter`).
   - Hilangkan centang **Auto-fill MDT after generate** jika ingin melihat hasil preview terlebih dahulu lalu klik **`Apply to MDT`** secara manual.
6. Gunakan tombol **`copy`** per bagian atau **`Copy All`** jika ingin menyalin hasil ke tempat lain (misalnya Discord).
7. Buka tab **`History`** kapan saja untuk mencari, melihat, atau memuat ulang laporan yang pernah dibuat (tersimpan lokal di Chrome).

---

### Opsional: Mode PHP Backend Proxy (`generate.php`)

Jika Anda menjalankan server PHP `generate.php` sendiri:
1. Buka **Popup** atau **Full Options** -> ubah Execution Mode ke **`PHP Backend`**.
2. Masukkan URL lengkap endpoint (contoh: `http://localhost:8000/generate.php` atau `https://domain-anda.com/generate.php`).
3. Klik **Test Endpoint** / **Save Settings** (Chrome akan meminta izin akses host jika bukan `localhost`).
4. Catatan: Mode PHP Backend mewajibkan minimal 80 kata pada input.

---

### Troubleshooting & Tips Keamanan

- **Jaga kerahasiaan API key:** Jangan bagikan key `sk-or-...` atau `gsk_...` ke publik atau memasukkannya ke Git. API key hanya disimpan lokal di `chrome.storage.local` dan hanya dikirim ke OpenRouter, Groq, atau endpoint PHP yang Anda atur.
- **Muncul pesan "Belum ada API key":** Buka **TK Panel -> Settings** (atau popup ekstensi), tempelkan API key yang valid, lalu klik **Save Settings**.
- **Error HTTP 401 / 402 / 429:**
  - `401`: API key salah atau sudah dicabut — buat key baru lalu simpan ulang.
  - `402`: Saldo credit OpenRouter habis — isi saldo OpenRouter atau tambahkan key Groq (`gsk_...`).
  - `429`: Terkena rate limit — tunggu sebentar atau tambahkan beberapa API key untuk rotasi/failover otomatis.
- **Bar tombol tidak muncul di MDT:** Pastikan Anda berada di halaman incident (`https://mdt.imeroleplay.com/incident/<id>`) yang memiliki editor `Description`, lalu muat ulang (refresh) halaman.

---

### Pengujian (`pnpm`)

```powershell
pnpm test
```
