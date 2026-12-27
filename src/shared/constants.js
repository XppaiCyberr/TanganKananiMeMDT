(function (root, factory) {
	const api = factory();
	if (typeof module === 'object' && module.exports) {
		module.exports = api;
	}
	root.TKConstants = api;
})(typeof globalThis !== 'undefined' ? globalThis : self, function () {
	'use strict';

	const APP_NAME = 'Tangan Kanan MDT';
	const APP_VERSION = '1.3.1-ext';
	const DONATE_URL = 'https://bagibagi.co/xppaicyberr';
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
		apiKeys: [],
		keyIndex: 0,
		model: 'auto',
		lang: 'auto',
		uiLang: 'id', // 'id' | 'en'
		autoJoinEditor: true,
		autoApplyOnGenerate: true,
		streamEditToMdt: true,
		autoFillProcessedSuspects: true,
		compactPrompt: true,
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

	return {
		APP_NAME,
		APP_VERSION,
		DONATE_URL,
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
		PRESET_EN_USER
	};
});
