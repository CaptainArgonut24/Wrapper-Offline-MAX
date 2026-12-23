const https = require("https");
const ffmpeg = require("fluent-ffmpeg");
const { PassThrough } = require("stream");

function getAudio(options, wav) {
	return new Promise((resolve, reject) => {
		const request = https.get(options, response => {
			if (response.statusCode < 200 || response.statusCode >= 300) {
				response.resume();
				reject(new Error(`TTS service returned HTTP ${response.statusCode}.`));
				return;
			}
			const convertWav = wav === true || (wav === "auto" && /^(audio\/(x-)?wav|audio\/wave)(;|$)/i.test(response.headers["content-type"] || ""));
			if (!convertWav) {
				resolve(response);
				return;
			}
			const output = new PassThrough();
			const command = ffmpeg(response).inputFormat("wav").audioBitrate(128).toFormat("mp3");
			response.on("error", error => output.destroy(error));
			command.on("error", error => output.destroy(error));
			command.pipe(output);
			resolve(output);
		});
		request.on("error", reject);
		request.setTimeout(30000, () => request.destroy(new Error("TTS request timed out.")));
	});
}

function getLazyPyAudio(voice, text) {
	const body = new URLSearchParams({ voice, text, service: "StreamElements" }).toString();
	return new Promise((resolve, reject) => {
		const request = https.request({
			hostname: "lazypy.ro",
			path: "/tts/request_tts.php",
			method: "POST",
			headers: { "Content-Type": "application/x-www-form-urlencoded", "Content-Length": Buffer.byteLength(body) }
		}, response => {
			const chunks = [];
			response.on("data", chunk => chunks.push(chunk));
			response.on("error", reject);
			response.on("end", () => {
				if (response.statusCode < 200 || response.statusCode >= 300) {
					reject(new Error(`LazyPy returned HTTP ${response.statusCode}.`));
					return;
				}
				let result;
				try {
					result = JSON.parse(Buffer.concat(chunks).toString());
				} catch (error) {
					reject(new Error("LazyPy returned invalid JSON."));
					return;
				}
				if (!result.success) {
					reject(new Error(`LazyPy: ${result.error_msg || "speech generation failed."}`));
					return;
				}
				let url;
				try {
					url = new URL(result.audio_url);
				} catch (error) {
					reject(new Error("LazyPy returned an invalid audio URL."));
					return;
				}
				if (url.protocol !== "https:" || url.hostname !== "lazypy.ro" || !url.pathname.startsWith("/tts/assets/audio/")) {
					reject(new Error("LazyPy returned an unexpected audio URL."));
					return;
				}
				getAudio(url, false).then(resolve, reject);
			});
		});
		request.on("error", reject);
		request.setTimeout(30000, () => request.destroy(new Error("LazyPy request timed out.")));
		request.end(body);
	});
}

module.exports = function processProVoice(voice, rawText) {
	const text = rawText.split("#%").pop().substring(0, 180);
	let host = "gospeech.replit.app";
	let path;
	let params;
	let wav = false;
	let headers;

	switch (voice.source) {
		case "lazypy":
			return getLazyPyAudio(voice.arg, text);
		case "polly":
			path = "/service/polly_makemp3";
			params = { text, voice: voice.arg };
			break;
		case "various1":
			path = "/service/seediffusion_makewav";
			params = { voice: voice.arg, text };
			wav = true;
			break;
		case "various2":
			path = "/service/vampitts_makemp3";
			params = { text, voice: voice.arg, rate: "0", pitch: "0" };
			break;
		case "various3":
			if (!process.env.VAMPI_TTS_AUTHORIZATION) {
				return Promise.reject(new Error("Set VAMPI_TTS_AUTHORIZATION to use this PRO voice provider."));
			}
			host = "voice.vampi.tech";
			path = "/api/synthesizeSpeech";
			params = { text, voice: voice.arg, provider: voice.engine };
			headers = { Authorization: process.env.VAMPI_TTS_AUTHORIZATION };
			break;
		case "voiceforge":
			path = "/service/voiceforge_makewav";
			params = { voice: voice.arg, text, rate: "170", pitch: "1" };
			wav = true;
			break;
		case "vocalware": {
			const [eid, lid, vid] = voice.arg;
			path = "/service/oddcast2_makemp3";
			params = { eid, lid, vid, txt: text };
			break;
		}
		case "acapela":
			path = "/service/acapela_makemp3";
			params = { text, voice: voice.arg, audio: "null" };
			break;
		case "ivona":
			host = "eric-generator.replit.app";
			path = `/${encodeURIComponent(voice.arg)}`;
			params = { text, pitch: "0", rate: "0", pauses: "0" };
			break;
		case "star":
			host = "speech.seedy.cc";
			path = "/synthesize";
			params = { voice: voice.arg, text };
			wav = "auto";
			break;
		case "ispeech2":
			path = "/service/ispeech_makemp3";
			params = { text, voice: voice.arg, speed: "0", pitch: "100" };
			break;
		default:
			return Promise.reject(new Error(`PRO TTS provider "${voice.source}" is not implemented in the source version.`));
	}

	return getAudio({ hostname: host, path: `${path}?${new URLSearchParams(params)}`, headers }, wav);
};
