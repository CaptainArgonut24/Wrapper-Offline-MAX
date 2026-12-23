Object.assign(process.env, require("../env"), require("../config"));

const assert = require("assert");
const { EventEmitter } = require("events");
const fs = require("fs");
const https = require("https");
const { Readable, Writable, pipeline } = require("stream");
const { promisify } = require("util");
const httpz = require("@octanuary/httpz");
const request = require("supertest");
const xmldoc = require("xmldoc");
const max = require("../wrapper/data/voices.json");
const pro = require("../wrapper/data/voices-pro.json");
const voicepack = require("../wrapper/data/voices-danielbitten.json");
const catalog = require("../wrapper/data/voice-catalog");
const processVoice = require("../wrapper/models/tts");
const asset = require("../wrapper/models/asset");
const fileUtil = require("../utils/realFileUtil");
const server = new httpz.Server();
server.add(require("../wrapper/middlewares/req.body"));
server.add(require("../wrapper/controllers/tts"));

describe("TTS", () => {
	let originalGet;
	let originalRequest;
	let originalSave;
	let originalDuration;

	beforeEach(() => {
		originalGet = https.get;
		originalRequest = https.request;
		originalSave = asset.save;
		originalDuration = fileUtil.mp3Duration;
	});

	afterEach(() => {
		https.get = originalGet;
		https.request = originalRequest;
		asset.save = originalSave;
		fileUtil.mp3Duration = originalDuration;
	});

	it("preserves MAX voices and imports every PRO voice with unique numbered names", () => {
		assert.strictEqual(Object.keys(catalog.voices).length, Object.keys(max.voices).length + Object.keys(pro.voices).length + Object.keys(voicepack.voices).length + 2);
		for (const [id, voice] of Object.entries(max.voices)) {
			assert.deepStrictEqual(catalog.voices[id], voice);
		}
		const imported = Object.values(catalog.voices).filter(voice => voice.proVoice && voice.desc.includes("(PRO:"));
		assert.strictEqual(imported.length, Object.keys(pro.voices).length);
		assert(imported.some(voice => /^Zoe \d+ \(PRO:/.test(voice.desc)));
		assert.strictEqual(new Set(imported.map(voice => voice.desc.toLowerCase())).size, imported.length);
		const maxNames = new Set(Object.values(max.voices).map(voice => voice.desc.toLowerCase()));
		assert(imported.every(voice => !maxNames.has(voice.desc.toLowerCase())));
	});

	it("lists imported voices as valid XML", async () => {
		const response = await request(server.server).post("/goapi/getTextToSpeechVoices/").send({});
		const xml = new xmldoc.XmlDocument(response.text);
		const english = xml.childWithAttribute("id", "en");
		assert(english.children.some(voice => /^Zoe \d+ \(PRO:/.test(voice.attr.desc)));
		assert(response.text.includes("AT&amp;T"));
	});

	it("imports voice-pack entries with distinct source-labelled names", () => {
		for (const [id, voice] of Object.entries(voicepack.voices)) {
			const imported = catalog.voices[`danielbitten-${id}`];
			assert.strictEqual(imported.arg, voice.arg);
			assert(imported.desc.includes("(DanielBitten:"));
		}
		assert(/^James \d+ \(DanielBitten: STAR\)$/.test(catalog.voices["danielbitten-james"].desc));
		assert(/^Eric \d+ \(PRO: ivona\)$/.test(catalog.voices.eric2.desc));
		assert(/^Eric \d+ \(ReadLoud\) \(PRO: ivona\)$/.test(catalog.voices.eric_readloud.desc));
	});

	it("routes DanielBitten iSpeech voices through GoSpeech", async () => {
		https.get = (options, callback) => {
			assert.strictEqual(options.hostname, "gospeech.replit.app");
			const url = new URL(options.path, "https://gospeech.replit.app");
			assert.strictEqual(url.pathname, "/service/ispeech_makemp3");
			assert.strictEqual(url.searchParams.get("voice"), "usenglishfemale");
			assert.strictEqual(url.searchParams.get("text"), "hello & goodbye");
			const response = Readable.from([Buffer.from("audio")]);
			response.statusCode = 200;
			const req = new EventEmitter();
			req.setTimeout = () => req;
			process.nextTick(() => callback(response));
			return req;
		};
		const response = await processVoice("danielbitten-julie", "hello & goodbye");
		response.resume();
	});

	it("generates LazyPy audio and rejects unexpected audio URLs", async () => {
		let audioUrl = "https://lazypy.ro/tts/assets/audio/test.mp3";
		https.request = (options, callback) => {
			assert.strictEqual(options.hostname, "lazypy.ro");
			const req = new EventEmitter();
			req.setTimeout = () => req;
			req.end = body => {
				assert.strictEqual(new URLSearchParams(body).get("voice"), "Brian");
				const response = Readable.from([Buffer.from(JSON.stringify({ success: true, audio_url: audioUrl }))]);
				response.statusCode = 200;
				process.nextTick(() => callback(response));
			};
			return req;
		};
		https.get = (url, callback) => {
			assert.strictEqual(url.hostname, "lazypy.ro");
			const response = Readable.from([Buffer.from("audio")]);
			response.statusCode = 200;
			const req = new EventEmitter();
			req.setTimeout = () => req;
			process.nextTick(() => callback(response));
			return req;
		};
		const response = await processVoice("lazypy-brian", "hello");
		response.resume();
		audioUrl = "https://example.com/audio.mp3";
		await assert.rejects(processVoice("lazypy-brian", "hello"), /unexpected audio URL/);
	});

	it("converts STAR WAV responses to MP3", async () => {
		const wav = Buffer.alloc(44 + 16000);
		wav.write("RIFF", 0);
		wav.writeUInt32LE(wav.length - 8, 4);
		wav.write("WAVEfmt ", 8);
		wav.writeUInt32LE(16, 16);
		wav.writeUInt16LE(1, 20);
		wav.writeUInt16LE(1, 22);
		wav.writeUInt32LE(8000, 24);
		wav.writeUInt32LE(16000, 28);
		wav.writeUInt16LE(2, 32);
		wav.writeUInt16LE(16, 34);
		wav.write("data", 36);
		wav.writeUInt32LE(16000, 40);
		https.get = (options, callback) => {
			assert.strictEqual(options.hostname, "speech.seedy.cc");
			const url = new URL(options.path, "https://speech.seedy.cc");
			assert.strictEqual(url.searchParams.get("voice"), "VW James");
			const response = Readable.from([wav]);
			response.statusCode = 200;
			response.headers = { "content-type": "audio/x-wav" };
			const req = new EventEmitter();
			req.setTimeout = () => req;
			process.nextTick(() => callback(response));
			return req;
		};
		const chunks = [];
		const output = new Writable({ write(chunk, encoding, done) { chunks.push(chunk); done(); } });
		await promisify(pipeline)(await processVoice("danielbitten-james", "hello"), output);
		assert((await originalDuration(Buffer.concat(chunks))) > 0);
	});

	it("routes imported voices to the PRO provider and saves the resulting audio", async () => {
		https.get = (options, callback) => {
			assert.strictEqual(options.hostname, "gospeech.replit.app");
			assert(options.path.startsWith("/service/polly_makemp3?"));
			assert(options.path.includes("text=hello+%26+goodbye"));
			const response = Readable.from([Buffer.from("audio")]);
			response.statusCode = 200;
			const req = new EventEmitter();
			req.setTimeout = () => req;
			process.nextTick(() => callback(response));
			return req;
		};
		fileUtil.mp3Duration = async () => 123;
		asset.save = async (filepath, ext, meta) => {
			assert.strictEqual(fs.readFileSync(filepath, "utf8"), "audio");
			assert.strictEqual(ext, "mp3");
			assert(meta.title.includes("hello & goodbye"));
			return "test.mp3";
		};
		const id = Object.keys(catalog.voices).find(key => catalog.voices[key].proVoice && catalog.voices[key].source === "polly");
		const response = await request(server.server).post("/goapi/convertTextToSoundAsset/").send({ voice: id, text: "hello & goodbye" });
		assert.strictEqual(response.text.charAt(0), "0");
		const xml = new xmldoc.XmlDocument(response.text.substring(1));
		assert.strictEqual(xml.childNamed("asset").childNamed("title").val.includes("hello & goodbye"), true);
	});

	it("reports HTTP errors and unimplemented PRO providers instead of hanging", async () => {
		https.get = (options, callback) => {
			const response = Readable.from([]);
			response.statusCode = 503;
			const req = new EventEmitter();
			req.setTimeout = () => req;
			process.nextTick(() => callback(response));
			return req;
		};
		const id = Object.keys(catalog.voices).find(key => catalog.voices[key].proVoice && catalog.voices[key].source === "polly");
		await assert.rejects(processVoice(id, "hello"), /HTTP 503/);
		const unsupported = Object.keys(catalog.voices).find(key => catalog.voices[key].proVoice && catalog.voices[key].source === "various");
		await assert.rejects(processVoice(unsupported, "hello"), /not implemented/);
	});

	it("keeps existing MAX provider routing", async () => {
		https.get = (url, callback) => {
			assert(url.startsWith("https://synthesis-service.scratch.mit.edu/synth?"));
			const response = Readable.from([Buffer.from("audio")]);
			response.statusCode = 200;
			const req = new EventEmitter();
			process.nextTick(() => callback(response));
			return req;
		};
		const response = await processVoice("Alto", "hello");
		assert.strictEqual(response.statusCode, 200);
		response.resume();
	});

	it("requires an explicitly configured credential for PRO Vampi voices", async () => {
		const previous = process.env.VAMPI_TTS_AUTHORIZATION;
		delete process.env.VAMPI_TTS_AUTHORIZATION;
		try {
			const id = Object.keys(catalog.voices).find(key => catalog.voices[key].proVoice && catalog.voices[key].source === "various3");
			await assert.rejects(processVoice(id, "hello"), /VAMPI_TTS_AUTHORIZATION/);
		} finally {
			if (previous !== undefined) process.env.VAMPI_TTS_AUTHORIZATION = previous;
		}
	});

	it("converts PRO WAV responses into MP3 audio", async () => {
		const wav = Buffer.alloc(44 + 16000);
		wav.write("RIFF", 0);
		wav.writeUInt32LE(wav.length - 8, 4);
		wav.write("WAVEfmt ", 8);
		wav.writeUInt32LE(16, 16);
		wav.writeUInt16LE(1, 20);
		wav.writeUInt16LE(1, 22);
		wav.writeUInt32LE(8000, 24);
		wav.writeUInt32LE(16000, 28);
		wav.writeUInt16LE(2, 32);
		wav.writeUInt16LE(16, 34);
		wav.write("data", 36);
		wav.writeUInt32LE(16000, 40);
		https.get = (options, callback) => {
			assert(options.path.startsWith("/service/seediffusion_makewav?"));
			const response = Readable.from([wav]);
			response.statusCode = 200;
			const req = new EventEmitter();
			req.setTimeout = () => req;
			process.nextTick(() => callback(response));
			return req;
		};
		const id = Object.keys(catalog.voices).find(key => catalog.voices[key].proVoice && catalog.voices[key].source === "various1");
		const chunks = [];
		const output = new Writable({ write(chunk, encoding, done) { chunks.push(chunk); done(); } });
		await promisify(pipeline)(await processVoice(id, "hello"), output);
		assert(Buffer.concat(chunks).length > 100);
		assert((await originalDuration(Buffer.concat(chunks))) > 0);
	});

	it("returns an error when the audio stream fails", async () => {
		https.get = (options, callback) => {
			const response = new Readable({
				read() { this.destroy(new Error("audio stream failed")); }
			});
			response.statusCode = 200;
			const req = new EventEmitter();
			req.setTimeout = () => req;
			process.nextTick(() => callback(response));
			return req;
		};
		const id = Object.keys(catalog.voices).find(key => catalog.voices[key].proVoice && catalog.voices[key].source === "polly");
		const response = await request(server.server).post("/goapi/convertTextToSoundAsset/").send({ voice: id, text: "hello" });
		assert(response.text.startsWith("1<error>"));
		assert(response.text.includes("audio stream failed"));
	});
});
