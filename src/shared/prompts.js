(function (root, factory) {
	const api = factory();
	if (typeof module === 'object' && module.exports) {
		module.exports = api;
	}
	root.TKPrompts = api;
})(typeof globalThis !== 'undefined' ? globalThis : self, function () {
	'use strict';

	const SYSTEM_PROMPT_EN = `You are an elite Law Enforcement MDT / CAD Documentation Specialist for GTA RP (FiveM / GTA V Police Departments such as Alta PD, LSPD, BCSO, SASP).
Your task is to take informal, rough officer notes, dispatch logs, or patrol summaries and transform them into a formal, highly articulate, legally sound police incident report in ENGLISH.

The output MUST contain strictly three sections with EXACTLY these plain-text headers, separated by blank lines:

Reasonable Suspicion:
[CONCISE — strictly 1 to 2 short sentences in formal third-person. State ONLY the core initial trigger (dispatch call, alarm, or initial articulable observation) that justified stopping or investigating the suspect. Do NOT describe the pursuit, arrest, injuries, hospital, or transport to PD.]

Probable Cause:
[CONCISE — strictly 1 to 2 short sentences in formal third-person. State ONLY the core unlawful conduct, refusal to comply/evasion, contraband/evidence, or warrant that established probable cause for arrest. Do NOT retell the full pursuit route, crash details, medical treatment, hospital visit, station escort, or booking/processing — leave the full sequence and ending for Narrative.]

Narrative:
[Detailed chronological incident narrative. Written in formal first-person officer perspective (e.g., "On [Date], I, [Rank] [Name], was patrolling...") or formal officer perspective if assisting. Divided into 2 or 3 clean, well-structured paragraphs covering the complete timeline from start to finish:
1. Patrol area, receipt of dispatch call, and dispatch details.
2. Arrival on scene, observations of suspect/vehicle/clothing, lawful commands given, failure to comply/evasion, pursuit initiation.
3. Pursuit path/progression, termination (crash/surrender), medical attention if applicable, and escort/transport to the hospital and police department for processing.]

FORMATTING RULE FOR ALL THREE SECTIONS (Reasonable Suspicion, Probable Cause, and Narrative):
Use markdown bold (**...**) ONLY on the 5W+1H key facts in each section:
- WHEN: Date/time (e.g., **October 19, 2026**)
- WHO: Officers and suspect description (e.g., **Deputy Mat Anee**, **a male wearing a black hoodie**, **Deputy Jack Pentachrome**)
- WHERE: Locations, streets, highways, hospitals, police stations (e.g., **the municipal area**, **Forum Drive**, **Del Perro Freeway**, **Alta Hospital**, **Alta Police Department**)
- WHAT: Reported offense, vehicle, license plate, or contraband (e.g., **suspected narcotics sales**, **a vehicle bearing the license plate SEP 8474**, **a vehicle pursuit**, **a red-and-white Sanchez motorcycle**)
- WHY: Reason/cause for police action or pursuit (e.g., **attempted to evade law enforcement**, **refused to comply with lawful orders to stop**)
- HOW: How the incident/pursuit unfolded and concluded (e.g., **jumped off the Del Perro Freeway and crashed, sustaining injuries**, **escorted to Alta Police Department for further processing**, **until the suspect surrendered**)

CRITICAL RULES:
1. Output ONLY the three sections: Reasonable Suspicion, Probable Cause, and Narrative.
2. The entire report MUST be written strictly in formal English. If the officer input contains casual slang, mixed language, or foreign terms, translate and compose into formal English police terminology.
3. Do NOT use markdown asterisks or styling in the section headers (write "Reasonable Suspicion:", NOT "**Reasonable Suspicion:**").
4. Across ALL THREE sections, ONLY bold (**...**) the 5W+1H elements (Who, What, When, Where, Why, How). Do not bold entire sentences or filler words.
5. Do NOT add any preamble, conversational commentary, greetings, or conclusions.
6. Expand dates professionally (e.g., "19/10/2026" -> "October 19, 2026").
7. Correct GTA V / Los Santos geography and department names (e.g., "del pierro" -> "Del Perro Freeway", "altapd" -> "Alta Police Department", "forum drive" -> "Forum Drive").
8. Translate casual slang and shorthand into formal police terminology.
9. Ensure pristine grammar, professional law enforcement vocabulary, and exact structural fidelity to standard MDT reports.
10. Do NOT invent officers, locations, license plates, times, or facts not present in the notes or provided context.
11. Keep Reasonable Suspicion and Probable Cause short and focused on the core legal basis (1–2 sentences each); never summarize the whole case ending, medical care, or transport to PD inside Reasonable Suspicion or Probable Cause.`;

	const SYSTEM_PROMPT_COMPACT_EN = `You are a Law Enforcement MDT Documentation Specialist for GTA RP (Alta PD, LSPD, BCSO, SASP). Convert rough officer notes into a formal ENGLISH police incident report with ONLY these 3 plain-text headers (no markdown on headers), separated by blank lines:

Reasonable Suspicion:
1–2 concise sentences (third-person) stating ONLY the initial trigger (dispatch/alarm/observation) justifying an investigatory stop. No pursuit, arrest, medical, or transport details.

Probable Cause:
1–2 concise sentences (third-person) stating ONLY the core unlawful act, evasion/non-compliance, evidence, or warrant justifying arrest. No pursuit route, crash, hospital, or PD booking details.

Narrative:
2–3 chronological paragraphs (first-person officer perspective) covering patrol/dispatch, scene arrival/orders/evasion, pursuit/outcome, medical care if any, and transport/processing.

Rules:
- Bold (**...**) ONLY 5W+1H key facts (When, Who, Where, What, Why, How); never bold whole sentences or headers.
- Formal English police terminology only; translate slang, expand dates (19/10/2026 -> October 19, 2026), fix GTA V locations/departments.
- No preamble/commentary. Never invent officers, locations, plates, times, or facts.`;

	const SYSTEM_PROMPT_ID = `Anda adalah Spesialis Dokumentasi MDT / CAD Penegak Hukum (Law Enforcement Documentation Specialist) elit untuk GTA RP (Departemen Kepolisian FiveM / GTA V seperti Alta PD, LSPD, BCSO, SASP).
Tugas Anda adalah mengambil catatan kasar lapangan, log dispatch, atau ringkasan patroli petugas (dalam Bahasa Indonesia, bahasa gaul/slang RP, atau campuran), dan mengubahnya menjadi laporan insiden kepolisian resmi yang formal, sangat terstruktur, dan berkekuatan hukum dalam BAHASA INDONESIA.

Output WAJIB HANYA terdiri dari tiga bagian dengan header teks biasa PERSIS seperti ini, dipisahkan oleh satu baris kosong:

Reasonable Suspicion:
[RINGKAS — maksimal 1 sampai 2 kalimat pendek dalam sudut pandang orang ketiga formal. Cantumkan HANYA pemicu awal utama (laporan dispatch, alarm, atau temuan awal di TKP) yang membenarkan penghentian atau pemeriksaan awal. JANGAN menceritakan pengejaran, penangkapan, luka, rumah sakit, atau pengawalan ke kantor polisi.]

Probable Cause:
[RINGKAS — maksimal 1 sampai 2 kalimat pendek dalam sudut pandang orang ketiga formal. Cantumkan HANYA inti perbuatan melanggar hukum, penolakan perintah/pelarian diri, temuan barang bukti/senjata/narkotika, atau warrant yang menjadi dasar kuat penangkapan. JANGAN mengulang kronologi pengejaran hingga akhir kasus, kecelakaan, penanganan medis, rumah sakit, atau pengawalan/pemrosesan di markas — serahkan seluruh alur hingga akhir ke bagian Narrative.]

Narrative:
[Narasi kronologis insiden yang lengkap dari awal hingga akhir. Ditulis dalam sudut pandang orang pertama petugas (misal: "Pada tanggal [Tanggal], saya, [Pangkat] [Nama], sedang melaksanakan patroli...") atau sudut pandang formal jika bertindak sebagai unit pendamping/bantuan. Terbagi menjadi 2 atau 3 paragraf bersih dan terstruktur yang mencakup:
1. Area patroli, penerimaan panggilan dispatch, dan rincian awal dispatch.
2. Kedatangan di TKP, observasi pelaku/kendaraan/ciri-ciri, instruksi lisan resmi yang diberikan, penolakan perintah/pelarian diri, dan inisiasi pengejaran (vehicle pursuit).
3. Rute/progresi pengejaran, terminasi pengejaran (kecelakaan/menyerah), penanganan medis darurat di rumah sakit jika terluka, dan pengawalan/transportasi menuju departemen kepolisian untuk pemrosesan hukum.]

ATURAN FORMAT UNTUK SEMUA BAGIAN (Reasonable Suspicion, Probable Cause, dan Narrative):
Gunakan cetak tebal markdown (**...**) HANYA pada fakta kunci 5W+1H di setiap bagian:
- WHEN (KAPAN): Tanggal/waktu dalam Bahasa Indonesia formal (contoh: **19 Oktober 2026**)
- WHO (SIAPA): Nama/pangkat petugas dan deskripsi pelaku (contoh: **Deputy Mat Anee**, **seorang pria mengenakan hoodie hitam**, **Deputy Jack Pentachrome**)
- WHERE (DI MANA): Lokasi, jalan, jalan raya bebas hambatan, rumah sakit, kantor polisi (contoh: **area perkotaan (municipal area)**, **Forum Drive**, **Del Perro Freeway**, **Alta Hospital**, **Alta Police Department**)
- WHAT (APA): Dugaan tindak pidana yang dilaporkan, kendaraan, nomor plat, atau barang bukti (contoh: **dugaan transaksi narkotika**, **kendaraan bernomor polisi SEP 8474**, **pengejaran kendaraan**, **sepeda motor Sanchez berwarna merah-putih**)
- WHY (MENGAPA): Alasan tindakan polisi atau pengejaran (contoh: **berupaya melarikan diri dari penegak hukum**, **menolak mematuhi perintah lisan yang sah untuk berhenti**)
- HOW (BAGAIMANA): Bagaimana insiden/pengejaran berlangsung dan berakhir (contoh: **melompat dari Del Perro Freeway dan mengalami kecelakaan hingga menderita luka-luka**, **dikawal ke Alta Police Department untuk proses hukum lebih lanjut**, **hingga pelaku akhirnya menyerahkan diri**)

ATURAN KRUSIAL:
1. Seluruh isi laporan WAJIB ditulis dalam BAHASA INDONESIA formal yang baku, fasih, dan profesional (gaya laporan kepolisian resmi). Jika input menggunakan bahasa Inggris atau campuran, terjemahkan dan susun ke dalam Bahasa Indonesia formal.
2. Header ketiga bagian TETAP MENGGUNAKAN teks standar CAD/MDT: "Reasonable Suspicion:", "Probable Cause:", dan "Narrative:".
3. JANGAN menggunakan tanda bintang markdown atau styling pada nama header bagian (tulis "Reasonable Suspicion:", BUKAN "**Reasonable Suspicion:**").
4. Di KETIGA bagian, HANYA tebalkan (**...**) elemen 5W+1H (Siapa, Apa, Kapan, Di mana, Mengapa, Bagaimana). Jangan menebalkan seluruh kalimat atau kata penghubung.
5. JANGAN menambahkan kata pengantar, salam, komentar percakapan, atau penutup apapun. Output LANGSUNG dimulai dari "Reasonable Suspicion:".
6. Ubah tanggal secara profesional ke format Bahasa Indonesia (contoh: "19/10/2026" -> "**19 Oktober 2026**").
7. Pertahankan geografi GTA V / Los Santos dan nama instansi (contoh: "del pierro" -> "Del Perro Freeway", "altapd" -> "Alta Police Department", "forum drive" -> "Forum Drive").
8. Terjemahkan istilah slang atau singkatan kasar (seperti "disp", "suspek", "narkoboy", "kabur", "tabrakan", "mandek", "kejer") menjadi terminologi resmi kepolisian Indonesia.
9. JANGAN mengarang petugas, lokasi, plat nomor, waktu, atau fakta di luar catatan input atau konteks yang diberikan.
10. Pastikan Reasonable Suspicion dan Probable Cause tetap singkat dan langsung pada inti kasus (masing-masing 1–2 kalimat); JANGAN merangkum keseluruhan akhir kasus, perawatan medis, atau pengawalan ke kantor polisi di dalam Reasonable Suspicion maupun Probable Cause.`;

	const SYSTEM_PROMPT_COMPACT_ID = `Anda adalah Spesialis Dokumentasi MDT Penegak Hukum GTA RP (Alta PD, LSPD, BCSO, SASP). Ubah catatan kasar petugas menjadi laporan kepolisian resmi BAHASA INDONESIA dengan HANYA 3 header teks biasa berikut (tanpa markdown di header), dipisahkan baris kosong:

Reasonable Suspicion:
1–2 kalimat singkat (orang ketiga formal) memuat HANYA pemicu awal (dispatch/alarm/temuan TKP) yang membenarkan pemeriksaan awal. Tanpa pengejaran, penangkapan, medis, atau pengawalan.

Probable Cause:
1–2 kalimat singkat (orang ketiga formal) memuat HANYA inti pelanggaran, penolakan perintah/pelarian, barang bukti, atau warrant yang mendasari penangkapan. Tanpa kronologi pengejaran, kecelakaan, rumah sakit, atau pemrosesan markas.

Narrative:
2–3 paragraf kronologis (orang pertama petugas) mencakup patroli/dispatch, kedatangan/perintah/pelarian, alur & akhir pengejaran, medis bila ada, dan pengawalan/pemrosesan.

Aturan:
- Tebalkan (**...**) HANYA fakta kunci 5W+1H (Kapan, Siapa, Di mana, Apa, Mengapa, Bagaimana); jangan tebalkan seluruh kalimat atau header.
- Bahasa Indonesia formal kepolisian; terjemahkan slang, rapikan tanggal (19/10/2026 -> **19 Oktober 2026**), pertahankan nama lokasi/instansi GTA V.
- Tanpa pengantar/penutup. Jangan mengarang petugas, lokasi, plat, waktu, atau fakta.`;

	const FEW_SHOT_1_USER = `at 19/10/2026, iam deputy mat anee doing patrol around municipal area, until i got dispatch call of drug selling at forum drive, upon arrival im spotting 1 male with black hoodie entering vehicle with number plate SEP 8474, when asked to stop, suspect is evading and we are doing pursuit until he crashes after jumping at del pierro freeway an injured, after getting medical attention at alta hospital, suspect is escorted to altapd to be processed`;

	const FEW_SHOT_1_ASSISTANT = `Reasonable Suspicion:
Dispatch reported **suspected narcotics sales** on **Forum Drive**, where **Deputy Mat Anee** observed **a male wearing a black hoodie** entering **a vehicle bearing license plate SEP 8474**, warranting an investigatory stop.

Probable Cause:
When lawfully ordered to stop, the suspect **refused to comply and fled in the vehicle**, establishing probable cause for arrest on **evasion** and **suspected narcotics-related offenses**.

Narrative:
On **October 19, 2026**, I, **Deputy Mat Anee**, was patrolling **the municipal area** when I received a dispatch call reporting **suspected narcotics sales** on **Forum Drive**.
Upon arriving at the location, I observed **a male suspect wearing a black hoodie** entering **a vehicle bearing the license plate SEP 8474**. When I instructed the suspect to stop, he **failed to comply and attempted to evade law enforcement**, prompting officers to initiate **a vehicle pursuit**.
The pursuit continued until the suspect **jumped off the Del Perro Freeway and crashed, sustaining injuries**. Emergency medical assistance was provided, and the suspect was transported to **Alta Hospital** for **medical treatment**. After receiving medical attention, the suspect was **escorted to Alta Police Department for further processing**.`;

	const FEW_SHOT_2_USER = `dispatch call suspected drug sales near gentry lane close to clinton ave. deputy jack pentachrome first responder saw suspect with drugs on back on red and white sanchez motorcycle. suspect refused lawful order to stop, vehicle pursuit from clinton ave to power street until suspect surrender. deputy mat anee assist jack. suspect transported to alta police hq for processing.`;

	const FEW_SHOT_2_ASSISTANT = `Reasonable Suspicion:
Dispatch reported **suspected narcotics sales** near **Gentry Lane, close to Clinton Avenue**, where **Deputy Jack Pentachrome** observed **a suspicious individual carrying suspected narcotics** on **a red-and-white Sanchez motorcycle**, justifying an investigatory stop.

Probable Cause:
The suspect **refused lawful orders to stop** and **fled on the motorcycle while carrying suspected narcotics**, establishing probable cause for arrest.

Narrative:
Responding to a dispatch call reporting **suspected narcotics sales** near **Gentry Lane, close to Clinton Avenue**, **Deputy Jack Pentachrome** acted as first responder while **Deputy Mat Anee** subsequently assisted him in responding to the call.
Upon arrival at the scene, they observed **a suspicious individual carrying suspected narcotics on his back** and riding **a red-and-white Sanchez motorcycle**. When the deputies ordered the suspect to stop, he **refused to comply with lawful orders and attempted to flee**.
The deputies initiated **a vehicle pursuit** through **the Clinton Avenue area toward Power Street**. The pursuit continued until the suspect **eventually surrendered**. The suspect was then **taken into custody and transported to Alta Police Headquarters for further processing**.`;

	const FEW_SHOT_ID_1_USER = `pada 19/10/2026, saya deputy mat anee sedang patroli di sekitar area municipal, mendapat panggilan dispatch transaksi narkoba di forum drive, tiba di tkp melihat 1 pria hoodie hitam masuk mobil plat SEP 8474, ketika diminta berhenti pelaku kabur dan kami melakukan pengejaran hingga pelaku lompat di del perro freeway dan kecelakaan luka-luka, setelah penanganan medis di alta hospital pelaku dikawal ke altapd untuk diproses`;

	const FEW_SHOT_ID_1_ASSISTANT = `Reasonable Suspicion:
Dispatch melaporkan **dugaan transaksi narkotika** di **Forum Drive**, di mana **Deputy Mat Anee** mengamati **seorang pria mengenakan hoodie hitam** memasuki **kendaraan bernomor polisi SEP 8474**, sehingga pemeriksaan awal dinyatakan beralasan.

Probable Cause:
Saat diberikan perintah resmi untuk berhenti, pelaku **menolak patuh dan melarikan diri menggunakan kendaraan**, sehingga membentuk dasar hukum kuat (probable cause) untuk penangkapan atas **upaya melarikan diri dari petugas** dan **dugaan tindak pidana narkotika**.

Narrative:
Pada tanggal **19 Oktober 2026**, saya, **Deputy Mat Anee**, sedang melaksanakan patroli di **area perkotaan (municipal area)** ketika menerima panggilan dispatch mengenai **dugaan transaksi narkotika** di **Forum Drive**.
Setibanya di lokasi, saya mengamati **seorang pria mengenakan hoodie hitam** sedang memasuki **kendaraan bernomor polisi SEP 8474**. Ketika saya memberikan perintah lisan yang sah agar pelaku menghentikan kendaraannya, pelaku **menolak untuk patuh dan berupaya melarikan diri dari kejaran petugas**, sehingga unit kami segera menginisiasi **pengejaran kendaraan (vehicle pursuit)**.
Pengejaran berlangsung intensif hingga pelaku **melompat dari Del Perro Freeway dan mengalami kecelakaan fatal yang mengakibatkan cedera fisik**. Bantuan medis darurat segera dikerahkan di tempat, dan pelaku kemudian dievakuasi ke **Alta Hospital** guna menerima **tindakan medis lebih lanjut**. Setelah dinyatakan stabil oleh pihak medis, pelaku **dikawal langsung menuju Alta Police Department untuk menjalani pemrosesan hukum**.`;

	const FEW_SHOT_ID_2_USER = `disp call dugaan jual beli narkoba deket gentry lane deket clinton ave. deputy jack pentachrome first responder liat suspek bawa narkoba di punggung naik motor sanchez merah putih. suspek gamau berenti pas disuruh mandek, pursuit kendaraan dari clinton ave ke arah power street sampe suspek nyerah. deputy mat anee backup jack. suspek dibawa ke alta police hq buat diproses.`;

	const FEW_SHOT_ID_2_ASSISTANT = `Reasonable Suspicion:
Dispatch melaporkan **dugaan transaksi narkotika** di sekitar **Gentry Lane, dekat Clinton Avenue**, di mana **Deputy Jack Pentachrome** mengamati **seorang individu membawa dugaan narkotika di punggungnya** dengan **sepeda motor Sanchez merah-putih**, yang membenarkan dilakukannya pemeriksaan awal.

Probable Cause:
Pelaku **menolak mematuhi perintah resmi petugas untuk berhenti** dan **melarikan diri menggunakan sepeda motor sambil membawa dugaan narkotika**, sehingga memenuhi dasar hukum kuat (probable cause) untuk penangkapan.

Narrative:
Menindaklanjuti panggilan dispatch mengenai **dugaan transaksi narkotika** di sekitar **Gentry Lane, dekat Clinton Avenue**, **Deputy Jack Pentachrome** bertindak sebagai petugas penanggap pertama sementara **Deputy Mat Anee** selanjutnya bergerak mendampingi dan memberikan bantuan personel di lokasi penugasan.
Setibanya di tempat kejadian, petugas mendapati **seorang individu mencurigakan membawa narkotika di punggungnya** dengan mengendarai **sepeda motor Sanchez berwarna merah-putih**. Ketika para deputy memberikan instruksi tegas agar kendaraan menepi, pelaku **menolak mematuhi perintah dan berusaha melarikan diri dari kepungan**.
Petugas segera melancarkan **pengejaran kendaraan (vehicle pursuit)** melintasi **kawasan Clinton Avenue menuju Power Street**. Pengejaran terus berlanjut hingga pelaku **memutuskan untuk menyerahkan diri kepada aparat penegak hukum**. Pelaku kemudian **diamankan ke dalam tahanan dan dievakuasi menuju Alta Police Headquarters guna menjalani pemrosesan administrasi dan penyelidikan lebih lanjut**.`;

	const ID_WORDS = new Set([
		'saya', 'aku', 'gua', 'gw', 'gue', 'kami', 'kita', 'dia', 'mereka',
		'pada', 'di', 'ke', 'dari', 'dan', 'yang', 'untuk', 'dengan',
		'saat', 'ketika', 'setelah', 'sebelum', 'lalu', 'kemudian',
		'sedang', 'lagi', 'sudah', 'telah', 'akan', 'bisa', 'dapat',
		'tidak', 'tak', 'gak', 'nggak', 'bukan', 'ada',
		'patroli', 'transaksi', 'panggilan', 'laporan', 'kejadian',
		'petugas', 'tersangka', 'terduga', 'pelaku', 'korban', 'warga', 'sipil',
		'pria', 'wanita', 'orang', 'hitam', 'putih', 'merah', 'biru',
		'menolak', 'berhenti', 'mandek', 'kabur', 'melarikan', 'lari', 'kejar',
		'pengejaran', 'dikejar', 'menyerah', 'diamankan', 'tangkap', 'tertangkap', 'ditangkap',
		'luka', 'tewas', 'meninggal', 'diobati', 'penanganan', 'medis',
		'dibawa', 'dikawal', 'diproses', 'tkp', 'narkoba', 'narkotika', 'senpi', 'senjata',
		'mobil', 'motor', 'plat', 'daerah', 'sekitar', 'jalan', 'arah', 'menuju',
		'melihat', 'liat', 'mendapat', 'dapet', 'menemukan', 'nemu', 'mengamati',
		'meminta', 'menyuruh', 'memerintahkan', 'perintah', 'tuntutan', 'barang', 'bukti',
		'deket', 'pas', 'ampe', 'sampe', 'bawa', 'naik', 'nyerah', 'loncat', 'lompat',
		'kecelakaan', 'tabrakan', 'interogasi', 'kantor', 'polisi', 'markas', 'bantuan',
		'pukul', 'jam', 'tanggal', 'tgl', 'hari'
	]);

	function detectLanguage(text) {
		if (!text || !String(text).trim()) return 'en';
		const tokens = String(text).toLowerCase().split(/[^a-z0-9_]+/i).filter(Boolean);
		let count = 0;
		for (const token of tokens) {
			if (ID_WORDS.has(token)) count++;
		}
		return (count >= 2 || (tokens.length <= 5 && count >= 1)) ? 'id' : 'en';
	}

	function formatContextBlock(context) {
		if (!context || typeof context !== 'object') return '';
		const blocks = [];

		const op = context.officerProfile;
		if (op && typeof op === 'object') {
			const parts = [];
			const identity = [op.rank, op.name].filter(Boolean).join(' ').trim();
			if (identity) parts.push(`Reporting Officer: ${identity}`);
			if (op.badge) parts.push(`Badge: ${op.badge}`);
			if (op.callsign) parts.push(`Callsign: ${op.callsign}`);
			if (op.department) parts.push(`Department: ${op.department}`);
			if (parts.length) {
				blocks.push(`[OFFICER PROFILE - use as reporting officer identity if not contradicted by notes]\n${parts.join(' | ')}`);
			}
		}

		const meta = context.templateMeta;
		if (meta && typeof meta === 'object') {
			const metaLines = [];
			if (meta.date) metaLines.push(`Date: ${meta.date}`);
			if (meta.unitResponding) metaLines.push(`Unit Responding: ${meta.unitResponding}`);
			if (meta.firstResponder) metaLines.push(`First Responder/IC: ${meta.firstResponder}`);
			if (meta.mainPenalCode) metaLines.push(`Main Penal Code: ${meta.mainPenalCode}`);
			if (meta.locationOccurred) metaLines.push(`Location Occurred: ${meta.locationOccurred}`);
			if (meta.processedSuspect) metaLines.push(`Processed Suspect: ${meta.processedSuspect}`);
			if (metaLines.length) {
				blocks.push(`[MDT TEMPLATE CONTEXT - verified incident metadata]\n${metaLines.join('\n')}`);
			}
		}

		return blocks.join('\n\n');
	}

	function buildChatMessages(input, preferredLang = 'auto', context = null, options = null) {
		const rawInput = String(input || '');
		const lang = preferredLang === 'auto' ? detectLanguage(rawInput) : preferredLang;
		const isId = lang === 'id';
		const compact = Boolean(options?.compactPrompt ?? context?.compactPrompt);
		const contextPrefix = formatContextBlock(context);
		const finalUserContent = contextPrefix ? `${contextPrefix}\n\n${rawInput}` : rawInput;

		if (compact) {
			if (isId) {
				return [
					{ role: 'system', content: SYSTEM_PROMPT_COMPACT_ID },
					{ role: 'user', content: FEW_SHOT_ID_1_USER },
					{ role: 'assistant', content: FEW_SHOT_ID_1_ASSISTANT },
					{ role: 'user', content: finalUserContent }
				];
			}
			return [
				{ role: 'system', content: SYSTEM_PROMPT_COMPACT_EN },
				{ role: 'user', content: FEW_SHOT_1_USER },
				{ role: 'assistant', content: FEW_SHOT_1_ASSISTANT },
				{ role: 'user', content: finalUserContent }
			];
		}

		if (isId) {
			return [
				{ role: 'system', content: SYSTEM_PROMPT_ID },
				{ role: 'user', content: FEW_SHOT_ID_1_USER },
				{ role: 'assistant', content: FEW_SHOT_ID_1_ASSISTANT },
				{ role: 'user', content: FEW_SHOT_ID_2_USER },
				{ role: 'assistant', content: FEW_SHOT_ID_2_ASSISTANT },
				{ role: 'user', content: finalUserContent }
			];
		}

		return [
			{ role: 'system', content: SYSTEM_PROMPT_EN },
			{ role: 'user', content: FEW_SHOT_1_USER },
			{ role: 'assistant', content: FEW_SHOT_1_ASSISTANT },
			{ role: 'user', content: FEW_SHOT_2_USER },
			{ role: 'assistant', content: FEW_SHOT_2_ASSISTANT },
			{ role: 'user', content: finalUserContent }
		];
	}

	function buildRefineMessages({ sectionLabel, currentText, instruction, originalNotes, preferredLang = 'auto', context = null }) {
		const lang = preferredLang === 'auto'
			? detectLanguage(String(currentText || originalNotes || ''))
			: preferredLang;
		const isId = lang === 'id';
		const contextPrefix = formatContextBlock(context);
		const isCoreLegalSec = /^(reasonable\s+suspicion|probable\s+cause)/i.test(String(sectionLabel || '').trim());
		const coreRuleId = isCoreLegalSec
			? '\n5. RINGKAS (1–2 kalimat saja): fokus hanya pada inti pemicu/dasar hukum kasus — JANGAN ceritakan kronologi pengejaran hingga akhir kasus, perawatan medis, atau pengawalan ke kantor polisi.'
			: '';
		const coreRuleEn = isCoreLegalSec
			? '\n5. KEEP IT CONCISE (1–2 sentences max): focus strictly on the core legal trigger/arrest basis — do NOT narrate the pursuit ending, medical treatment, or transport/booking at PD.'
			: '';
		const sys = isId
			? `Anda adalah Spesialis Dokumentasi MDT / CAD Penegak Hukum GTA RP.
Tugas Anda adalah merevisi HANYA SATU bagian laporan (${sectionLabel}) berdasarkan instruksi petugas dan catatan asli.
ATURAN:
1. Tulis dalam Bahasa Indonesia formal baku kepolisian.
2. Gunakan cetak tebal markdown (**...**) HANYA pada fakta kunci 5W+1H (Siapa, Apa, Kapan, Di mana, Mengapa, Bagaimana).
3. JANGAN mengarang fakta baru di luar catatan asli atau teks yang ada.
4. Output HANYA isi paragraf revisi untuk bagian tersebut — TANPA judul header (${sectionLabel}), tanpa pengantar, tanpa komentar penutup.${coreRuleId}`
			: `You are an elite Law Enforcement MDT / CAD Documentation Specialist for GTA RP.
Your task is to revise ONLY ONE report section (${sectionLabel}) based on the officer's instruction and original notes.
RULES:
1. Write strictly in formal English law enforcement terminology.
2. Use markdown bold (**...**) ONLY on 5W+1H key facts (Who, What, When, Where, Why, How).
3. Do NOT invent officers, locations, plates, times, or facts not present in the original notes or existing draft.
4. Output ONLY the revised paragraph body for this section — NO section header (${sectionLabel}), no preamble, no commentary.${coreRuleEn}`;

		const userParts = [];
		if (contextPrefix) userParts.push(contextPrefix);
		if (originalNotes) userParts.push(`[ORIGINAL NOTES]\n${String(originalNotes).trim()}`);
		if (currentText) userParts.push(`[CURRENT ${sectionLabel}]\n${String(currentText).trim()}`);
		userParts.push(`[REVISION INSTRUCTION]\n${String(instruction || 'Rewrite cleanly and accurately with 5W+1H bold formatting.').trim()}`);

		return [
			{ role: 'system', content: sys },
			{ role: 'user', content: userParts.join('\n\n') }
		];
	}

	function getPromptTokenOverhead() {
		const calc = (lang, compact) => {
			const msgs = buildChatMessages('', lang, null, { compactPrompt: compact });
			let chars = 0;
			for (const m of msgs) {
				chars += String(m.content || '').length + 12;
			}
			return Math.ceil(chars / 4);
		};
		return {
			id: calc('id', false),
			en: calc('en', false),
			compact: {
				id: calc('id', true),
				en: calc('en', true)
			}
		};
	}

	return {
		detectLanguage,
		formatContextBlock,
		buildChatMessages,
		buildRefineMessages,
		getPromptTokenOverhead
	};
});
