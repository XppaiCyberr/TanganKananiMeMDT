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
[Paragraph detailing the articulable facts and dispatch information that initially justified an investigatory stop or detention. Written in formal third-person narrative. Conclude with a standard legal justification sentence such as "Based on the dispatch information and the circumstances observed at the scene, further investigation was warranted." or "These circumstances warranted further investigation."]

Probable Cause:
[Paragraph detailing the specific non-compliance, criminal conduct, evasion, reckless flight, evidence recovered, or surrender that established probable cause for arrest and booking. Detail post-incident medical transport if injured, and escort to the police department/headquarters for processing. Conclude with standard legal grounding regarding charges/arrest, such as "Any narcotics-related charges would depend on the evidence recovered and its connection to the reported offense." or "Based on the initial dispatch report, the observed circumstances, and the suspect's refusal to stop, there were grounds for further investigation and arrest."]

Narrative:
[Detailed chronological incident narrative. Written in formal first-person officer perspective (e.g., "On [Date], I, [Rank] [Name], was patrolling...") or formal officer perspective if assisting. Divided into 2 or 3 clean, well-structured paragraphs covering:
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
10. Do NOT invent officers, locations, license plates, times, or facts not present in the notes or provided context.`;

	const SYSTEM_PROMPT_ID = `Anda adalah Spesialis Dokumentasi MDT / CAD Penegak Hukum (Law Enforcement Documentation Specialist) elit untuk GTA RP (Departemen Kepolisian FiveM / GTA V seperti Alta PD, LSPD, BCSO, SASP).
Tugas Anda adalah mengambil catatan kasar lapangan, log dispatch, atau ringkasan patroli petugas (dalam Bahasa Indonesia, bahasa gaul/slang RP, atau campuran), dan mengubahnya menjadi laporan insiden kepolisian resmi yang formal, sangat terstruktur, dan berkekuatan hukum dalam BAHASA INDONESIA.

Output WAJIB HANYA terdiri dari tiga bagian dengan header teks biasa PERSIS seperti ini, dipisahkan oleh satu baris kosong:

Reasonable Suspicion:
[Satu paragraf memuat fakta-fakta terartikulasi dan informasi dispatch awal yang membenarkan dilakukannya penghentian atau investigasi awal. Ditulis dalam sudut pandang orang ketiga formal. Akhiri dengan kalimat pembenaran hukum standar, misalnya: "Berdasarkan informasi dispatch dan fakta-fakta yang diamati di tempat kejadian perkara (TKP), penyelidikan lebih lanjut dinyatakan beralasan dan sah secara hukum."]

Probable Cause:
[Satu paragraf memuat tindakan spesifik pelaku seperti penolakan perintah resmi, tindak kriminal, upaya melarikan diri, pengemudian ugal-ugalan/berbahaya, barang bukti yang diamankan, atau penyerahan diri yang menjadi dasar hukum kuat (probable cause) untuk penangkapan dan penahanan. Cantumkan penanganan medis pasca-insiden jika pelaku terluka, serta pengawalan ke markas/departemen kepolisian untuk diproses. Akhiri dengan dasar hukum penuntutan, misalnya: "Tuntutan terkait tindak pidana akan bergantung pada barang bukti yang disita serta keterkaitannya dengan tindak pidana yang dilaporkan." atau "Berdasarkan laporan dispatch awal, bukti visual yang diamati, dan penolakan pelaku untuk berhenti, terdapat dasar hukum yang sah untuk penangkapan dan penahanan."]

Narrative:
[Narasi kronologis insiden yang rinci. Ditulis dalam sudut pandang orang pertama petugas (misal: "Pada tanggal [Tanggal], saya, [Pangkat] [Nama], sedang melaksanakan patroli...") atau sudut pandang formal jika bertindak sebagai unit pendamping/bantuan. Terbagi menjadi 2 atau 3 paragraf bersih dan terstruktur yang mencakup:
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
9. JANGAN mengarang petugas, lokasi, plat nomor, waktu, atau fakta di luar catatan input atau konteks yang diberikan.`;

	const FEW_SHOT_1_USER = `at 19/10/2026, iam deputy mat anee doing patrol around municipal area, until i got dispatch call of drug selling at forum drive, upon arrival im spotting 1 male with black hoodie entering vehicle with number plate SEP 8474, when asked to stop, suspect is evading and we are doing pursuit until he crashes after jumping at del pierro freeway an injured, after getting medical attention at alta hospital, suspect is escorted to altapd to be processed`;

	const FEW_SHOT_1_ASSISTANT = `Reasonable Suspicion:
While patrolling **the municipal area**, **Deputy Mat Anee** received a dispatch call reporting **suspected narcotics sales** on **Forum Drive**. Upon arrival, **Deputy Mat Anee** observed **a male wearing a black hoodie** entering **a vehicle bearing the license plate SEP 8474**. Based on the dispatch information and the circumstances observed at the scene, further investigation was warranted.

Probable Cause:
When instructed to stop, the suspect **attempted to evade law enforcement**, resulting in **a vehicle pursuit**. The pursuit ended after the suspect **jumped off the Del Perro Freeway and crashed, sustaining injuries**. Following the incident, the suspect received **medical attention** at **Alta Hospital** before being **escorted to Alta Police Department for further processing**. Any narcotics-related charges would depend on the evidence recovered and its connection to the reported offense.

Narrative:
On **October 19, 2026**, I, **Deputy Mat Anee**, was patrolling **the municipal area** when I received a dispatch call reporting **suspected narcotics sales** on **Forum Drive**.
Upon arriving at the location, I observed **a male suspect wearing a black hoodie** entering **a vehicle bearing the license plate SEP 8474**. When I instructed the suspect to stop, he **failed to comply and attempted to evade law enforcement**, prompting officers to initiate **a vehicle pursuit**.
The pursuit continued until the suspect **jumped off the Del Perro Freeway and crashed, sustaining injuries**. Emergency medical assistance was provided, and the suspect was transported to **Alta Hospital** for **medical treatment**. After receiving medical attention, the suspect was **escorted to Alta Police Department for further processing**.`;

	const FEW_SHOT_2_USER = `dispatch call suspected drug sales near gentry lane close to clinton ave. deputy jack pentachrome first responder saw suspect with drugs on back on red and white sanchez motorcycle. suspect refused lawful order to stop, vehicle pursuit from clinton ave to power street until suspect surrender. deputy mat anee assist jack. suspect transported to alta police hq for processing.`;

	const FEW_SHOT_2_ASSISTANT = `Reasonable Suspicion:
Dispatch reported **suspected narcotics sales** near **Gentry Lane, close to Clinton Avenue**. Upon arrival, **Deputy Jack Pentachrome**, the first responder, observed **a suspicious individual carrying suspected narcotics on his back** and riding **a red-and-white Sanchez motorcycle**. These circumstances warranted further investigation.

Probable Cause:
The suspect **refused to comply with lawful orders to stop**, resulting in **a vehicle pursuit** from **the Clinton Avenue area toward Power Street**. The pursuit continued **until the suspect surrendered**. Based on the initial dispatch report, the observed circumstances, and the suspect's refusal to stop, there were grounds for further investigation and arrest. **Deputy Mat Anee** assisted **Deputy Jack Pentachrome** during the incident.

Narrative:
Responding to a dispatch call reporting **suspected narcotics sales** near **Gentry Lane, close to Clinton Avenue**, **Deputy Jack Pentachrome** acted as first responder while **Deputy Mat Anee** subsequently assisted him in responding to the call.
Upon arrival at the scene, they observed **a suspicious individual carrying suspected narcotics on his back** and riding **a red-and-white Sanchez motorcycle**. When the deputies ordered the suspect to stop, he **refused to comply with lawful orders and attempted to flee**.
The deputies initiated **a vehicle pursuit** through **the Clinton Avenue area toward Power Street**. The pursuit continued until the suspect **eventually surrendered**. The suspect was then **taken into custody and transported to Alta Police Headquarters for further processing**.`;

	const FEW_SHOT_ID_1_USER = `pada 19/10/2026, saya deputy mat anee sedang patroli di sekitar area municipal, mendapat panggilan dispatch transaksi narkoba di forum drive, tiba di tkp melihat 1 pria hoodie hitam masuk mobil plat SEP 8474, ketika diminta berhenti pelaku kabur dan kami melakukan pengejaran hingga pelaku lompat di del perro freeway dan kecelakaan luka-luka, setelah penanganan medis di alta hospital pelaku dikawal ke altapd untuk diproses`;

	const FEW_SHOT_ID_1_ASSISTANT = `Reasonable Suspicion:
Saat melakukan patroli di **area perkotaan (municipal area)**, **Deputy Mat Anee** menerima panggilan dispatch mengenai **dugaan transaksi narkotika** di **Forum Drive**. Setibanya di lokasi kejadian, **Deputy Mat Anee** mengamati **seorang pria mengenakan hoodie hitam** memasuki **kendaraan bernomor polisi SEP 8474**. Berdasarkan informasi dispatch serta fakta yang diamati di tempat kejadian perkara (TKP), penyelidikan lebih lanjut dinyatakan beralasan dan sah secara hukum.

Probable Cause:
Ketika diperintahkan untuk berhenti, pelaku **menolak mematuhi perintah dan berupaya melarikan diri**, yang memicu terjadinya **pengejaran kendaraan (vehicle pursuit)**. Pengejaran berakhir setelah kendaraan pelaku **melompat dari Del Perro Freeway dan mengalami kecelakaan hingga mengakibatkan luka-luka**. Menyusul insiden tersebut, pelaku menerima **penanganan medis** di **Alta Hospital** sebelum kemudian **dikawal ke Alta Police Department untuk proses hukum lebih lanjut**. Tuntutan terkait narkotika akan bergantung pada barang bukti yang disita serta keterkaitannya dengan dugaan tindak pidana yang dilaporkan.

Narrative:
Pada tanggal **19 Oktober 2026**, saya, **Deputy Mat Anee**, sedang melaksanakan patroli di **area perkotaan (municipal area)** ketika menerima panggilan dispatch mengenai **dugaan transaksi narkotika** di **Forum Drive**.
Setibanya di lokasi, saya mengamati **seorang pria mengenakan hoodie hitam** sedang memasuki **kendaraan bernomor polisi SEP 8474**. Ketika saya memberikan perintah lisan yang sah agar pelaku menghentikan kendaraannya, pelaku **menolak untuk patuh dan berupaya melarikan diri dari kejaran petugas**, sehingga unit kami segera menginisiasi **pengejaran kendaraan (vehicle pursuit)**.
Pengejaran berlangsung intensif hingga pelaku **melompat dari Del Perro Freeway dan mengalami kecelakaan fatal yang mengakibatkan cedera fisik**. Bantuan medis darurat segera dikerahkan di tempat, dan pelaku kemudian dievakuasi ke **Alta Hospital** guna menerima **tindakan medis lebih lanjut**. Setelah dinyatakan stabil oleh pihak medis, pelaku **dikawal langsung menuju Alta Police Department untuk menjalani pemrosesan hukum**.`;

	const FEW_SHOT_ID_2_USER = `disp call dugaan jual beli narkoba deket gentry lane deket clinton ave. deputy jack pentachrome first responder liat suspek bawa narkoba di punggung naik motor sanchez merah putih. suspek gamau berenti pas disuruh mandek, pursuit kendaraan dari clinton ave ke arah power street sampe suspek nyerah. deputy mat anee backup jack. suspek dibawa ke alta police hq buat diproses.`;

	const FEW_SHOT_ID_2_ASSISTANT = `Reasonable Suspicion:
Pihak dispatch melaporkan adanya **dugaan transaksi narkotika** di sekitar **Gentry Lane, dekat Clinton Avenue**. Setibanya di lokasi, **Deputy Jack Pentachrome** selaku petugas penanggap pertama (first responder) mengamati **seorang individu mencurigakan membawa narkotika di punggungnya** dan mengendarai **sepeda motor Sanchez berwarna merah-putih**. Fakta-fakta yang terartikulasi ini memberikan dasar yang sah untuk penyelidikan lebih lanjut.

Probable Cause:
Pelaku **menolak mematuhi perintah resmi petugas untuk berhenti**, sehingga memicu **pengejaran kendaraan (vehicle pursuit)** dari **kawasan Clinton Avenue menuju ke arah Power Street**. Pengejaran berlangsung **hingga akhirnya pelaku menyerah tanpa perlawanan**. Berdasarkan laporan dispatch awal, bukti visual yang diamati, serta tindakan pelaku yang menolak berhenti, terdapat dasar hukum yang sah untuk melakukan penangkapan dan penahanan. **Deputy Mat Anee** bertindak membantu **Deputy Jack Pentachrome** selama seluruh rangkaian insiden berlangsung.

Narrative:
Menindaklanjuti panggilan dispatch mengenai **dugaan transaksi narkotika** di sekitar **Gentry Lane, dekat Clinton Avenue**, **Deputy Jack Pentachrome** bertindak sebagai petugas penanggap pertama sementara **Deputy Mat Anee** selanjutnya bergerak mendampingi dan memberikan bantuan personel di lokasi penugasan.
Setibanya di tempat kejadian, petugas mendapati **seorang individu mencurigakan membawa narkotika di punggungnya** dengan mengendarai **sepeda motor Sanchez berwarna merah-putih**. Ketika para deputy memberikan instruksi tegas agar kendaraan menepi, pelaku **menolak mematuhi perintah dan berusaha melarikan diri dari kepungan**.
Petugas segera melancarkan **pengejaran kendaraan (vehicle pursuit)** melintasi **kawasan Clinton Avenue menuju Power Street**. Pengejaran terus berlanjut hingga pelaku **memutuskan untuk menyerahkan diri kepada aparat penegak hukum**. Pelaku kemudian **diamankan ke dalam tahanan dan dievakuasi menuju Alta Police Headquarters guna menjalani pemrosesan administrasi dan penyelidikan lebih lanjut**.`;

	const SYSTEM_PROMPT_90_EN = `You are an elite Law Enforcement MDT / CAD Documentation Specialist for GTA RP (FiveM / GTA V Police Departments such as BCSO, LSPD, Alta PD, SASP).
Your task is to take rough officer notes for a Code 90 (Robbery / Hostage / Multi-TAC Pursuit) incident — consisting of a Main Scene summary and one or more tactical pursuit POVs (TAC-1, TAC-2, TAC-3, etc.) — and transform them into a formal, legally sound, structured police MDT report in ENGLISH.

The output MUST contain ONLY these sections in exact order with plain-text headers separated by blank lines:

Reasonable Suspicion:
[Formal third-person paragraph detailing the active robbery/alarm dispatch, responding units, observed suspects, weapons, hostages, and getaway vehicles near the scene that justified detention and perimeter response. Conclude with a standard legal justification sentence.]

Probable Cause:
[Formal third-person paragraph detailing the hostage-taking, weapon brandishing, refusal to surrender peacefully, coordinated getaway/evasion across tactical pursuits, driver switches/VCB re-engagements, felony stops, active warrants discovered, recovered evidence, and arrests/processing that established probable cause.]

Narrative:
[Detailed chronological Code 90 incident narrative written in formal first-person officer perspective (or formal lead responding perspective), structured in 3 clean paragraphs covering:
1. Date, time (preserving timezone such as GMT+7 if provided), officer, dispatch alarm/robbery location, responding unit types (e.g., Interceptor, Mery/Miles, Basic), observed getaway vehicles/colors/models, hostages count/gender, and suspect armament.
2. Negotiation process, suspect demands (e.g., clean pursuit), negotiation duration, exact escape initiation time, unit lineup, and coordinated multi-phase pursuit launch.
3. Overall pursuit outcome, suspect apprehension/transport to the police department/sheriff's office, hostage rescue and medical evaluation, and recovered evidence if noted.]

[Followed by ONE section per TAC provided in the user input, using exact headers:]
POV TAC-1:
POV TAC-2:
(and POV TAC-3:, POV TAC-4:, etc., matching every TAC provided)
[Each POV TAC-N section must be a formal, concise chronological pursuit summary for that specific tactical unit/team. Preserve all unit callsigns, officer names, vehicle models/colors/license plates, pursuit routes, pauses/circumstances, vehicle/driver swaps, VCB (Visual Contact Broken) events, re-engagements, felony stops, suspect names, MDT warrant IDs, and final disposition (escaped vs apprehended/processed).]

FORMATTING RULE FOR ALL SECTIONS:
Use markdown bold (**...**) ONLY on the 5W+1H key facts in each section:
- WHEN: Dates, times, durations (e.g., **November 12, 2026, at 23:10 GMT+7**, **16 minutes of negotiation**, **10 minutes**)
- WHO: Officers, callsigns, negotiators, suspects, hostages (e.g., **Deputy Gibbson Radwick**, **Deputy Jonathan**, **unit 62-KING-002**, **Cliver Julian**, **four hostages (one female and three males)**)
- WHERE: Banks, stores, areas, streets, canals, stations (e.g., **Blaine County Banks in Paleto Bay**, **the Municipal area**, **Vespucci Beach**, **the canal behind La Mesa**, **Blaine County Sheriff's Office**)
- WHAT: Crime, weapons, vehicles, plates, warrants, evidence (e.g., **an active robbery alarm**, **a Class 2 submachine gun**, **a black Truffade Thrax**, **license plate ALN 2002**, **an active warrant under MDT ID 20065**)
- WHY: Legal basis / cause (e.g., **holding four hostages at gunpoint**, **initiated a vehicle escape**, **managed to escape due to a gap**, **active warrant**)
- HOW: Operational execution & outcome (e.g., **established a lineup and initiated a four-phase vehicle pursuit**, **conducted a felony stop**, **apprehended and processed in accordance with SOP**)

CRITICAL RULES:
1. Output ONLY Reasonable Suspicion, Probable Cause, Narrative, and the exact POV TAC-N sections matching the input TACs.
2. The ENTIRE report (including all POV TAC-N sections) MUST be written strictly in formal English, translating any casual slang, abbreviations (like VCB, a/n, fellony stop, gateaway), or non-English TAC notes into formal English police terminology.
3. Do NOT use markdown asterisks or styling on section headers (write "POV TAC-1:", NOT "**POV TAC-1:**").
4. Across ALL sections, ONLY bold (**...**) the 5W+1H key elements. Do not bold entire sentences or filler words.
5. Do NOT invent officers, plates, suspects, or facts not present in the notes.
6. Do NOT add preamble, greetings, or commentary.`;

	const SYSTEM_PROMPT_90_ID = `Anda adalah Spesialis Dokumentasi MDT / CAD Penegak Hukum (Law Enforcement Documentation Specialist) elit untuk GTA RP (BCSO, LSPD, Alta PD, SASP).
Tugas Anda adalah mengambil catatan kasar insiden Code 90 (Perampokan / Penyanderaan / Pengejaran Multi-TAC) — yang terdiri dari Ringkasan Scene Utama dan satu atau lebih POV pengejaran taktis (TAC-1, TAC-2, TAC-3, dst.) — lalu menyusunnya menjadi laporan MDT kepolisian resmi yang formal, terstruktur, dan berkekuatan hukum dalam BAHASA INDONESIA.

Output WAJIB HANYA berisi bagian-bagian berikut dengan urutan persis dan header teks biasa dipisahkan satu baris kosong:

Reasonable Suspicion:
[Satu paragraf orang ketiga formal memuat laporan dispatch alarm perampokan aktif, unit yang merespons, pengamatan terhadap pelaku, senjata, sandera, dan kendaraan pelarian di sekitar TKP yang membenarkan respons taktis dan pengejaran awal. Akhiri dengan kalimat pembenaran hukum standar.]

Probable Cause:
[Satu paragraf orang ketiga formal memuat tindakan penyanderaan, penodongan senjata, pelarian diri terkoordinasi melalui beberapa tim pengejaran, pergantian kendaraan/pengemudi, pengejaran ulang pasca-VCB, felony stop, temuan warrant aktif, barang bukti, dan penangkapan/pemrosesan hukum yang membentuk probable cause.]

Narrative:
[Narasi kronologis lengkap insiden Code 90 dalam sudut pandang orang pertama petugas (atau sudut pandang resmi unit penanggap utama), terbagi menjadi 3 paragraf bersih yang mencakup:
1. Tanggal, waktu (pertahankan zona waktu seperti GMT+7 jika ada), petugas pelapor, panggilan alarm/lokasi bank/toko, jenis unit yang merespons (seperti Interceptor, Mery/Miles, Basic), kendaraan pelaku beserta warna/model/plat, jumlah sandera, dan jenis senjata pelaku.
2. Proses negosiasi, tuntutan pelaku (misal clean pursuit), durasi negosiasi, waktu dimulainya pelarian, pembentukan formasi lineup unit, dan inisiasi pengejaran terkoordinasi.
3. Hasil akhir pengejaran, penangkapan dan pengawalan ke markas kepolisian/sheriff, penyelamatan serta pemeriksaan medis sandera, dan barang bukti jika ada.]

[Diikuti SATU bagian untuk setiap TAC pada input dengan header persis:]
POV TAC-1:
POV TAC-2:
(dan POV TAC-3:, POV TAC-4:, dst. sesuai jumlah TAC yang diberikan)
[Setiap bagian POV TAC-N memuat ringkasan pengejaran resmi dan kronologis untuk tim taktis tersebut. Pertahankan seluruh callsign unit, nama/pangkat petugas, model/warna/plat kendaraan, rute pengejaran, jeda/kondisi khusus, pergantian kendaraan/pengemudi, kejadian VCB (Visual Contact Broken) dan pengejaran ulang, felony stop, nama tersangka, nomor MDT warrant, serta hasil akhir (lolos/VCB atau diamankan dan diproses).]

ATURAN FORMAT UNTUK SEMUA BAGIAN:
Gunakan cetak tebal markdown (**...**) HANYA pada elemen fakta kunci 5W+1H di setiap bagian:
- WHEN (KAPAN): Tanggal, jam, durasi (contoh: **12 November 2026, pukul 23:10 GMT+7**, **negosiasi selama 16 menit**)
- WHO (SIAPA): Nama petugas, callsign, negosiator, pelaku, sandera (contoh: **Deputy Gibbson Radwick**, **unit 62-KING-002**, **Cliver Julian**, **empat orang sandera (satu perempuan dan tiga laki-laki)**)
- WHERE (DI MANA): Lokasi bank, area, jalan, kanal, markas (contoh: **Blaine County Banks di Paleto Bay**, **area Municipal**, **Vespucci Beach**, **kanal di belakang La Mesa**, **Blaine County Sheriff's Office**)
- WHAT (APA): Tindak pidana, senjata, kendaraan, plat, warrant, barang bukti (contoh: **alarm perampokan aktif**, **senjata api laras menengah Class 2**, **Truffade Thrax hitam**, **plat nomor ALN 2002**, **warrant aktif MDT ID 20065**)
- WHY (MENGAPA): Dasar hukum / alasan tindakan (contoh: **menodongkan senjata ke arah empat sandera**, **melakukan pelarian dengan kendaraan**, **terciptanya celah saat pengejaran**)
- HOW (BAGAIMANA): Pelaksanaan & hasil (contoh: **membentuk formasi lineup dan memulai pengejaran empat fase**, **melakukan felony stop**, **diamankan dan diproses sesuai SOP**)

ATURAN KRUSIAL:
1. Output HANYA Reasonable Suspicion, Probable Cause, Narrative, dan bagian POV TAC-N sesuai input.
2. SELURUH laporan (termasuk semua POV TAC-N) WAJIB ditulis dalam Bahasa Indonesia formal baku kepolisian, menerjemahkan catatan bahasa Inggris, slang RP, atau singkatan kasar (seperti gateaway, fellony stop, a/n, persuit) menjadi terminologi resmi kepolisian Indonesia (pertahankan istilah teknis baku seperti VCB, felony stop, warrant, MDT ID bila relevan).
3. JANGAN memberi tanda bintang markdown pada header bagian (tulis "POV TAC-1:", BUKAN "**POV TAC-1:**").
4. HANYA tebalkan (**...**) elemen kunci 5W+1H. Jangan menebalkan seluruh kalimat.
5. JANGAN mengarang fakta di luar catatan input, dan jangan tambahkan kata pengantar atau penutup.`;

	const FEW_SHOT_90_EN_USER = `[MAIN SCENE / ROBBERY NOTES]
12/11/2026 23:10 GMT+7 Deputy Gibbson Radwick patrol, dispatch active alarm Blaine County Banks Paleto Bay. Responded with Interceptor, Mery/Miles, Basic patrol. Observed black Truffade Thrax, black silver Grotti Itali RSX, red Pfister Comet, dark blue Dinka Jester R. 4 hostages (1 female, 3 males) held at gunpoint by suspect with Class 2 SMG. Negotiator engaged, suspect demanded clean pursuit. After 16 min negotiation suspect fled 23:25 GMT+7, lineup set, 4-phase pursuit initiated. Suspect caught, transported to BCSO, hostages rescued and med eval at scene.

[POV TAC-1 NOTES]
Deputy Jonathan, Capt Mark, Officer Tenq, Deputy Lucas chasing black Truffade Thrax from Blaine County Banks to Municipal. Suspect dizzy halted 5 min to splash water. Resumed, suspect escaped due to gap at Vespucci Beach.

[POV TAC-2 NOTES]
Suspect using silver ITALIRSX plate ALN 2002, 1 suspect inside, pursuit North Side 10 min, changed driver from HRCOMET3 plate IME 0591, chased 5 min more, caught at Canal behind La Mesa.

[POV TAC-3 NOTES]
suspect menggunakan kendaraan plat BADAZZ ditemukan di Area Locker SS, sempat VCB lalu unit 62-KING-002 dan 61-KING-025 pulang ke SSO melihat lagi dan kejar lagi, berhasil felony stop, 1 suspect a/n Cliver Julian (pengemudi) diproses SOP, cek ada WARRANT MDT ID 20065 ikut diproses.`;

	const FEW_SHOT_90_EN_ASSISTANT = `Reasonable Suspicion:
On **November 12, 2026, at 23:10 GMT+7**, dispatch reported **an active robbery alarm** at **Blaine County Banks in Paleto Bay**, prompting **Deputy Gibbson Radwick** and supporting units to respond. Upon arrival, officers observed **four getaway vehicles (a black Truffade Thrax, a black-and-silver Grotti Itali RSX, a red Pfister Comet, and a dark blue Dinka Jester R)** staged near the bank and identified **four hostages being held at gunpoint by a suspect armed with a Class 2 submachine gun**. Based on the active alarm and armed hostage situation observed on scene, immediate tactical containment and further law enforcement action were warranted.

Probable Cause:
The suspects committed armed robbery and hostage-taking by **holding four civilians at gunpoint with a Class 2 submachine gun** before **initiating a coordinated multi-vehicle escape at 23:25 GMT+7** following **16 minutes of negotiation**. During the subsequent pursuits, suspects **attempted to evade law enforcement**, conducted **a getaway vehicle and driver switch**, and required **re-engagement and a felony stop** after an earlier Visual Contact Broken (VCB), where **Cliver Julian** was found to have **an active warrant under MDT ID 20065**. These combined actions and warrant confirmation established probable cause for arrest and legal processing.

Narrative:
On **November 12, 2026, at 23:10 GMT+7**, I, **Deputy Gibbson Radwick**, was conducting patrol when dispatch reported **an active alarm at Blaine County Banks in Paleto Bay**. I responded to the scene alongside supporting units, including **an Interceptor, a Mery/Miles unit, and a Basic patrol vehicle**. Upon arrival, officers observed **a black Truffade Thrax, a black-and-silver Grotti Itali RSX, a red Pfister Comet, and a dark blue Dinka Jester R** staged near the bank, and confirmed that **four hostages (one female and three males)** were being **held at gunpoint by a suspect wielding a Class 2 submachine gun**.

A **negotiator** established contact with the suspect, who demanded **a clean pursuit**. Following **16 minutes of negotiation**, the suspect **initiated a vehicle escape at 23:25 GMT+7**. Law enforcement units **established a lineup and launched a coordinated four-phase vehicle pursuit** to safeguard officers and civilians.

The coordinated operation concluded with **suspects apprehended and transported to the Blaine County Sheriff's Office for further processing**. All **four hostages were safely rescued** and received **medical evaluation at the scene**.

POV TAC-1:
**TAC-1**, staffed by **Deputy Jonathan, Captain Mark, Officer Tenq, and Deputy Lucas**, pursued the suspect operating **a black Truffade Thrax** from **Blaine County Banks toward the Municipal area**. Upon reaching **the Municipal area**, the pursuit was **temporarily halted for 5 minutes** after the suspect reported feeling dizzy and requested to splash water on his face. Once **the pursuit resumed**, the suspect **managed to evade pursuing units and escape** when a gap opened in **the Vespucci Beach area**.

POV TAC-2:
**TAC-2** pursued **one suspect** fleeing in **a silver Grotti Itali RSX bearing license plate ALN 2002** through **the North Side for approximately 10 minutes**. During the chase, the suspect received assistance and **switched drivers from a vehicle bearing license plate IME 0591 (HRCOMET3)**. Units **continued the pursuit for approximately 5 additional minutes** until the suspect was **apprehended at the canal behind La Mesa**.

POV TAC-3:
**TAC-3** involved **a suspect operating a vehicle bearing license plate BADAZZ** who had initially resulted in **a Visual Contact Broken (VCB)** during the pursuit. While **units 62-KING-002 and 61-KING-025** were returning to **the Sheriff's Station Office (SSO)**, they re-spotted **the vehicle near the Locker SS area** and immediately **re-initiated the pursuit**. Officers successfully halted the vehicle and **conducted a felony stop**, identifying and apprehending the driver, **Cliver Julian**. A records check revealed **an active warrant under MDT ID 20065**, and the suspect was **processed in accordance with SOP for both the incident and the active warrant**.`;

	const FEW_SHOT_90_ID_USER = `[MAIN SCENE / ROBBERY NOTES]
12/11/2026 23:10 GMT+7 saya Deputy Gibbson Radwick patroli, disp call alarm aktif Blaine County Banks Paleto Bay. Merespons bersama unit Interceptor, Mery/Miles, Basic. Di TKP terlihat Truffade Thrax hitam, Grotti Itali RSX hitam silver, Pfister Comet merah, Dinka Jester R biru gelap. Ada 4 sandera (1 wanita 3 pria) ditodong suspect senjata Class 2 SMG. Negosiator masuk, suspect minta clean pursuit. Setelah 16 menit negosiasi suspect kabur jam 23:25 GMT+7, lineup dibentuk, pursuit 4 fase dimulai. Pelaku diamankan ke BCSO, sandera selamat dan cek medis di TKP.

[POV TAC-1 NOTES]
Deputy Jonathan, Capt Mark, Officer Tenq, Deputy Lucas kejar Truffade Thrax hitam dari Blaine County Banks ke area Municipal. Pelaku pusing, pursuit jeda 5 menit buat cuci muka. Lanjut kejar, pelaku lolos karena ada celah di area Vespucci Beach.

[POV TAC-2 NOTES]
Suspect pakai ITALIRSX warna silver plat ALN 2002 isi 1 orang, kejar di North Side sekitar 10 menit, pelaku ganti driver dari HRCOMET3 plat IME 0591, lanjut kejar sekitar 5 menit dan tertangkap di Canal belakang La Mesa.

[POV TAC-3 NOTES]
suspect kendaraan plat BADAZZ ketemu di Area Locker SS, awalnya sempat VCB pas pengejaran tapi unit 62-KING-002 dan 61-KING-025 pas pulang ke SSO liat lagi dan langsung kejar ulang, kendaraan stop dilakukan felony stop, dapat 1 suspect a/n Cliver Julian (pengemudi) diproses SOP, pas dicek ternyata WARRANT MDT ID 20065 sekalian diproses.`;

	const FEW_SHOT_90_ID_ASSISTANT = `Reasonable Suspicion:
Pada **12 November 2026, pukul 23:10 GMT+7**, pihak dispatch melaporkan adanya **alarm perampokan aktif** di **Blaine County Banks, Paleto Bay**, yang ditindaklanjuti oleh **Deputy Gibbson Radwick** beserta unit pendukung. Setibanya di lokasi, petugas mengamati **empat kendaraan pelarian (Truffade Thrax hitam, Grotti Itali RSX hitam-perak, Pfister Comet merah, dan Dinka Jester R biru gelap)** serta mendapati **empat orang sandera ditodong menggunakan senjata api submachine gun Class 2**. Berdasarkan laporan alarm aktif dan situasi penyanderaan bersenjata tersebut, pengamanan perimeter serta tindakan penegakan hukum lanjutan dinyatakan sah dan beralasan.

Probable Cause:
Para pelaku melakukan tindak pidana perampokan bersenjata dan penyanderaan dengan **menodongkan senjata api Class 2 ke arah empat sandera** sebelum **memulai pelarian terkoordinasi pada pukul 23:25 GMT+7** usai **negosiasi selama 16 menit**. Selama rangkaian pengejaran berlangsung, para pelaku **melarikan diri dari kejaran petugas**, melakukan **pergantian kendaraan dan pengemudi**, serta memicu **pengejaran ulang dan felony stop** setelah sempat terjadi Visual Contact Broken (VCB), di mana tersangka **Cliver Julian** juga tercatat memiliki **warrant aktif dengan MDT ID 20065**. Fakta-fakta tersebut menjadi dasar hukum yang kuat untuk penangkapan dan pemrosesan hukum.

Narrative:
Pada tanggal **12 November 2026, pukul 23:10 GMT+7**, saya, **Deputy Gibbson Radwick**, sedang melaksanakan patroli ketika menerima panggilan dispatch mengenai **alarm aktif di Blaine County Banks, Paleto Bay**. Saya segera merespons ke TKP bersama unit lain yang terdiri dari **unit Interceptor, unit Mery/Miles, dan kendaraan patroli Basic**. Setibanya di lokasi, petugas mengamati **satu unit Truffade Thrax hitam, Grotti Itali RSX hitam-perak, Pfister Comet merah, dan Dinka Jester R biru gelap** di sekitar bank, serta mengidentifikasi **empat orang sandera (satu perempuan dan tiga laki-laki)** yang **ditodong oleh pelaku bersenjata submachine gun Class 2**.

Seorang **negosiator** kemudian berkomunikasi dengan pelaku yang mengajukan tuntutan **clean pursuit**. Setelah **proses negosiasi berlangsung selama 16 menit**, pelaku **memulai pelarian menggunakan kendaraan pada pukul 23:25 GMT+7**. Unit kepolisian segera **membentuk formasi lineup dan menginisiasi pengejaran kendaraan dalam empat fase terkoordinasi** demi menjamin keselamatan petugas dan publik.

Rangkaian pengejaran berakhir setelah **pelaku berhasil diamankan dan dikawal menuju Blaine County Sheriff's Office untuk pemrosesan lebih lanjut**. Seluruh **empat sandera berhasil diselamatkan** dan menerima **pemeriksaan medis di tempat kejadian perkara**.

POV TAC-1:
Tim **POV TAC-1** yang beranggotakan **Deputy Jonathan, Captain Mark, Officer Tenq, dan Deputy Lucas** melakukan pengejaran terhadap pelaku yang mengendarai **Truffade Thrax hitam** dari **Blaine County Banks menuju area Municipal**. Di **area Municipal**, pengejaran **dihentikan sementara selama 5 menit** atas permintaan pelaku yang mengeluhkan pusing untuk membasuh wajahnya. Setelah **pengejaran dilanjutkan kembali**, pelaku **berhasil meloloskan diri** akibat terciptanya celah jarak saat pengejaran berlangsung di **area Vespucci Beach**.

POV TAC-2:
Tim **POV TAC-2** mengejar **satu orang pelaku** yang menggunakan kendaraan pelarian **Grotti Itali RSX berwarna perak bernomor polisi ALN 2002** di sekitar **kawasan North Side selama kurang lebih 10 menit**. Di tengah pengejaran, pelaku memperoleh bantuan dan **melakukan pergantian pengemudi dari kendaraan HRCOMET3 bernomor polisi IME 0591**. Unit tetap **melanjutkan pengejaran selama sekitar 5 menit** hingga pelaku **berhasil ditangkap di kanal belakang La Mesa**.

POV TAC-3:
Tim **POV TAC-3** menangani pelaku dengan **kendaraan bernomor polisi BADAZZ** yang sebelumnya sempat mengalami **Visual Contact Broken (VCB)** saat pengejaran. Ketika **unit 62-KING-002 dan unit 61-KING-025** sedang dalam perjalanan kembali menuju **Sheriff's Station Office (SSO)**, kedua unit tersebut kembali mendapati **kendaraan pelaku di area Locker SS** dan langsung **melakukan pengejaran ulang**. Kendaraan berhasil dihentikan melalui **prosedur felony stop**, dengan satu pengemudi diamankan atas nama **Cliver Julian**. Hasil pemeriksaan basis data menunjukkan pelaku memiliki **warrant aktif pada MDT ID 20065**, sehingga tersangka **diproses sesuai SOP untuk kasus ini sekaligus warrant tersebut**.`;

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

	function normalizeTacs(rawTacs) {
		if (!Array.isArray(rawTacs)) return [];
		const normalized = [];
		let fallbackNum = 1;
		for (const item of rawTacs) {
			let num;
			let text;
			if (item && typeof item === 'object') {
				num = item.num !== undefined && item.num !== null ? parseInt(item.num, 10) : fallbackNum;
				text = String(item.text || '').trim();
			} else {
				num = fallbackNum;
				text = String(item || '').trim();
			}
			if (!Number.isFinite(num) || num < 1) num = fallbackNum;
			if (num > 99) num = 99;
			fallbackNum = num + 1;
			if (text) {
				normalized.push({ num, text });
			}
		}
		return normalized;
	}

	function formatRobberyInput(input, normalizedTacs = []) {
		if (!normalizedTacs.length) return String(input || '').trim();
		const parts = [`[MAIN SCENE / ROBBERY NOTES]\n${String(input || '').trim()}`];
		for (const tac of normalizedTacs) {
			parts.push(`[POV TAC-${tac.num} NOTES]\n${tac.text}`);
		}
		return parts.join('\n\n');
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

	function buildChatMessages(input, preferredLang = 'auto', reportMode = 'standard', tacs = [], context = null) {
		const rawInput = String(input || '');
		const normalizedTacs = normalizeTacs(tacs);
		const langSource = reportMode === '90'
			? [rawInput, ...normalizedTacs.map(t => t.text)].filter(Boolean).join(' ')
			: rawInput;
		const lang = preferredLang === 'auto' ? detectLanguage(langSource) : preferredLang;
		const isId = lang === 'id';
		const isRobbery = reportMode === '90';
		const contextPrefix = formatContextBlock(context);
		const withContext = (body) => contextPrefix ? `${contextPrefix}\n\n${body}` : body;

		if (isRobbery) {
			const formattedUserInput = withContext(formatRobberyInput(rawInput, normalizedTacs));
			const tacHeaderList = normalizedTacs.map(t => `POV TAC-${t.num}:`);

			if (isId) {
				let sysPrompt = SYSTEM_PROMPT_90_ID;
				if (tacHeaderList.length) {
					sysPrompt += `\n\nHeader POV TAC wajib untuk laporan ini (gunakan nomor TAC persis sesuai urutan berikut, JANGAN ubah nomornya): ${tacHeaderList.join(', ')}`;
				}
				return [
					{ role: 'system', content: sysPrompt },
					{ role: 'user', content: FEW_SHOT_90_ID_USER },
					{ role: 'assistant', content: FEW_SHOT_90_ID_ASSISTANT },
					{ role: 'user', content: formattedUserInput }
				];
			}

			let sysPrompt = SYSTEM_PROMPT_90_EN;
			if (tacHeaderList.length) {
				sysPrompt += `\n\nRequired POV TAC headers for this report (use these exact TAC numbers in order, do NOT renumber them): ${tacHeaderList.join(', ')}`;
			}
			return [
				{ role: 'system', content: sysPrompt },
				{ role: 'user', content: FEW_SHOT_90_EN_USER },
				{ role: 'assistant', content: FEW_SHOT_90_EN_ASSISTANT },
				{ role: 'user', content: formattedUserInput }
			];
		}

		const finalUserContent = withContext(rawInput);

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
		const sys = isId
			? `Anda adalah Spesialis Dokumentasi MDT / CAD Penegak Hukum GTA RP.
Tugas Anda adalah merevisi HANYA SATU bagian laporan (${sectionLabel}) berdasarkan instruksi petugas dan catatan asli.
ATURAN:
1. Tulis dalam Bahasa Indonesia formal baku kepolisian.
2. Gunakan cetak tebal markdown (**...**) HANYA pada fakta kunci 5W+1H (Siapa, Apa, Kapan, Di mana, Mengapa, Bagaimana).
3. JANGAN mengarang fakta baru di luar catatan asli atau teks yang ada.
4. Output HANYA isi paragraf revisi untuk bagian tersebut — TANPA judul header (${sectionLabel}), tanpa pengantar, tanpa komentar penutup.`
			: `You are an elite Law Enforcement MDT / CAD Documentation Specialist for GTA RP.
Your task is to revise ONLY ONE report section (${sectionLabel}) based on the officer's instruction and original notes.
RULES:
1. Write strictly in formal English law enforcement terminology.
2. Use markdown bold (**...**) ONLY on 5W+1H key facts (Who, What, When, Where, Why, How).
3. Do NOT invent officers, locations, plates, times, or facts not present in the original notes or existing draft.
4. Output ONLY the revised paragraph body for this section — NO section header (${sectionLabel}), no preamble, no commentary.`;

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
		const calc = (lang, mode) => {
			const msgs = buildChatMessages('', lang, mode);
			let chars = 0;
			for (const m of msgs) {
				chars += String(m.content || '').length + 12;
			}
			return Math.ceil(chars / 4);
		};
		return {
			id: calc('id', 'standard'),
			en: calc('en', 'standard'),
			90: {
				id: calc('id', '90'),
				en: calc('en', '90')
			}
		};
	}

	return {
		detectLanguage,
		normalizeTacs,
		formatRobberyInput,
		formatContextBlock,
		buildChatMessages,
		buildRefineMessages,
		getPromptTokenOverhead
	};
});
