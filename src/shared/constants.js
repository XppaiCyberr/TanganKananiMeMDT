(function (root, factory) {
	const api = factory();
	if (typeof module === 'object' && module.exports) {
		module.exports = api;
	}
	root.TKConstants = api;
})(typeof globalThis !== 'undefined' ? globalThis : self, function () {
	'use strict';

	const APP_NAME = 'Tangan Kanan XPP';
	const APP_VERSION = '1.1.0-ext';
	const DEFAULT_PROVIDER = 'openrouter';
	const OPENROUTER_MODEL = 'google/gemma-4-31b-it';
	const GROQ_MODEL = 'qwen/qwen3.8-27b';
	const OPENROUTER_ENDPOINT = 'https://openrouter.ai/api/v1/chat/completions';
	const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
	const MIN_INPUT_WORDS = 80;
	const MAX_HISTORY_ITEMS = 100;
	const MAX_DRAFT_ITEMS = 50;

	const MODEL_PRICING = {
		'google/gemma-4-31b-it': { input: 0.10, output: 0.34, label: 'Gemma 4 31B' },
		'qwen/qwen3.8-27b': { input: 0.035, output: 1.50, label: 'Qwen 3.8 27B' }
	};

	const DEFAULT_OFFICER_PROFILE = {
		rank: '',
		name: '',
		badge: '',
		callsign: '',
		department: ''
	};

	const DEFAULT_SETTINGS = {
		executionMode: 'direct', // 'direct' | 'php-proxy'
		phpProxyUrl: '',
		apiKeys: [],
		keyIndex: 0,
		model: 'auto',
		lang: 'auto',
		uiLang: 'id', // 'id' | 'en'
		reportMode: 'standard',
		autoJoinEditor: true,
		autoApplyOnGenerate: true,
		streamEditToMdt: true,
		autoFillProcessedSuspects: true,
		strictMinWords: false,
		autoLeaveAfterApply: false,
		drawerDocked: true,
		drawerWidth: 540,
		officerProfile: { ...DEFAULT_OFFICER_PROFILE }
	};

	const PRESET_ID_USER = 'pada 10 November 2026, sekitar pukul 12.39 terdapat laporan tentang Vangelico Roberry. Saya Kael Osteon bersama dengan officer yang lain merespon laporan tersebut. Diketahui ada 1 hostage dan 2 suspek dengan senjata class 1 sedang menodongkan pistol ke arah tawanan, dengan mobil merah plat OCT 5066. Setelah terjadi negosiasi dengan 13 menit clean persuit, maka pengejaran dilakukan di area muncipal. Pengejaran dilakukan sampai 1 suspek turun dari mobil dan ganti ke sepeda motor warna putih. Pengejaran dibagi menajdi 2 tim. Tim 1 mengejar mobil, dan tim 2 mengejar motor. Suspek yang menggunakan mobil menyerah setelah masuk di canal dan diproses ke alta PD. Sedangkan suspek yang membawa motor pengejaran dilanjutkan dengan berjalan kaki karena sepeda motor meledak, selama proses pengejaran dengan berajalan kaki, suspek membuang hasil curiannya kemudian suspek berhasil diamankan dan diproses di alta PD. Adapun barang bukti yang terkumpul adalah Diamond, senjata class 1, painting, special metal.';

	const PRESET_EN_USER = `On November 11, 2026, I, Deputy Boy, alongside Deputy Charlos, was conducting routine patrol in the Clinton Avenue area when we encountered an individual later identified as Gideon Blackwood, who was associated with a black sedan.

During our observation, we noticed the individual engaging in what appeared to be a suspicious transaction. We also observed what appeared to be narcotics concealed in the individual's rear pocket, raising further suspicion regarding possible unlawful activity.

Recognizing the circumstances, I issued a verbal command instructing the individual to immediately cease all activities, surrender, and raise his hands. Gideon Blackwood complied with the instructions without hesitation and surrendered peacefully without offering any resistance.

Following the successful apprehension, Deputy Charlos and I secured the individual and transported him to Alta Police Department for further investigation and legal processing.`;

	const PRESET_90_EN = {
		main: `On November 12, 2026, at 23:10 GMT+7, I, Deputy Gibbson Radwick, was patrolling when dispatch reported an active alarm at Blaine County Banks in Paleto Bay. Responded with Interceptor, Mery/Miles unit, and Basic patrol vehicle. Observed black Truffade Thrax, black and silver Grotti Itali RSX, red Pfister Comet, and dark blue Dinka Jester R near bank. Four hostages (one female, three males) held at gunpoint by suspect with Class 2 submachine gun. Negotiator engaged, suspect demanded clean pursuit. After 16 minutes negotiation, suspect initiated escape at 23:25 GMT+7, lineup established, 4-phase pursuit started. Suspect apprehended, transported to Blaine County Sheriff's Office, hostages rescued and med evaluation at scene.`,
		tacs: [
			`Deputy Jonathan, Capt. Mark, Officer Tenq, Deputy Lucas pursuing suspect in black Truffade Thrax from Blaine County Banks toward Municipal area. At Municipal area suspect felt dizzy, pursuit halted 5 minutes to splash water on face. Pursuit resumed, suspect managed to escape due to gap at Vespucci Beach area.`,
			`Suspect using "ITALIRSX" silver colour as getaway vehicle with plate number "ALN 2002", 1 suspect inside vehicle, pursuit ongoing around North Side for 10 minutes, driver got help changing driver from "HRCOMET3" plate "IME 0591", continued pursuit around 5 minutes and suspect caught at Canal behind LA MESA.`,
			`suspect menggunakan kendaraan plat BADAZZ ditemukan sedang berada di Area Locker SS, awalnya sudah terjadi VCB pada saat pengejaran namun unit 62-KING-002 dan 61-KING-025 sedang perjalanan pulang dari pengejaran ke SSO, melihat kembali kendaraan tersebut dan langsung melakukan pengejaran lagi, kendaraan berhasil distopkan dan felony stop hingga mendapati 1 suspect a/n Cliver Julian (pengemudi) dan diproses SOP, cek ternyata WARRANT dari MDT ID 20065 ikut diproses.`
		]
	};

	const PRESET_90_ID = {
		main: `Pada 12 November 2026 pukul 23:10 GMT+7, saya Deputy Gibbson Radwick sedang patroli mendapat panggilan dispatch alarm aktif di Blaine County Banks Paleto Bay. Merespons bersama unit Interceptor, Mery/Miles, dan Basic patrol. Terlihat Truffade Thrax hitam, Grotti Itali RSX hitam silver, Pfister Comet merah, dan Dinka Jester R biru gelap di sekitar bank. Terdapat 4 sandera (1 perempuan, 3 laki-laki) ditodong suspect bersenjata Class 2 SMG. Negosiator masuk, suspect minta clean pursuit. Setelah 16 menit negosiasi, suspect kabur pukul 23:25 GMT+7, unit membentuk lineup dan memulai pengejaran 4 fase. Pelaku diamankan ke Blaine County Sheriff's Office dan sandera selamat setelah pemeriksaan medis di TKP.`,
		tacs: [
			`TAC-1 berisi Deputy Jonathan, Capt. Mark, Officer Tenq, dan Deputy Lucas mengejar Truffade Thrax hitam dari Blaine County Banks ke area Municipal. Di Municipal pelaku pusing dan pursuit jeda 5 menit untuk cuci muka. Pengejaran lanjut, namun suspect lolos karena ada celah di area Vespucci Beach.`,
			`TAC-2 mengejar 1 suspect menggunakan Grotti Itali RSX warna silver plat ALN 2002 di sekitar North Side selama 10 menit, pelaku sempat dibantu ganti pengemudi dari HRCOMET3 plat IME 0591, pengejaran berlanjut sekitar 5 menit hingga suspect tertangkap di Canal belakang La Mesa.`,
			`TAC-3 menangani kendaraan plat BADAZZ di Area Locker SS yang sebelumnya sempat VCB. Unit 62-KING-002 dan 61-KING-025 saat perjalanan pulang ke SSO melihat kembali kendaraan tersebut lalu mengejar ulang, melakukan felony stop dan mengamankan pengemudi Cliver Julian. Saat dicek ternyata memiliki WARRANT aktif MDT ID 20065 dan diproses bersamaan.`
		]
	};

	return {
		APP_NAME,
		APP_VERSION,
		DEFAULT_PROVIDER,
		OPENROUTER_MODEL,
		GROQ_MODEL,
		OPENROUTER_ENDPOINT,
		GROQ_ENDPOINT,
		MIN_INPUT_WORDS,
		MAX_HISTORY_ITEMS,
		MAX_DRAFT_ITEMS,
		MODEL_PRICING,
		DEFAULT_OFFICER_PROFILE,
		DEFAULT_SETTINGS,
		PRESET_ID_USER,
		PRESET_EN_USER,
		PRESET_90_EN,
		PRESET_90_ID
	};
});
