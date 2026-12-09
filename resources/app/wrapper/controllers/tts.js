const fs = require("fs");
const httpz = require("@octanuary/httpz")
const tempfile = require("tempfile");
const { pipeline, Readable } = require("stream");
const { promisify } = require("util");
const Asset = require("../models/asset");
const fileUtil = require("../../utils/realFileUtil");
const processVoice = require("../models/tts");
const info = require("../data/voice-catalog");
const group = new httpz.Group();
const pipelineAsync = promisify(pipeline);

function xmlEscape(value) {
	return String(value == null ? "" : value)
		.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

/*
generate the list
*/
const voices = info.voices, langs = {};
Object.keys(voices).forEach((i) => {
	const v = voices[i], l = v.language;
	langs[l] = langs[l] || [];
	langs[l].push(`<voice id="${xmlEscape(i)}" desc="${xmlEscape(v.desc)}" sex="${xmlEscape(v.gender)}" demo-url="" country="${xmlEscape(v.country)}" plus="N"/>`);
});
const xml = `${process.env.XML_HEADER}<voices>${
	Object.keys(langs).sort().map(i => {
		const v = langs[i], l = info.languages[i];
		return `<language id="${xmlEscape(i)}" desc="${xmlEscape(l)}">${v.join("")}</language>`;
	}).join("")}</voices>`;

/*
list
*/
group.route("POST", "/goapi/getTextToSpeechVoices/", (req, res) => {
	res.setHeader("Content-Type", "text/html; charset=UTF-8");
	res.end(xml);
});

/*
load
*/
group.route("POST", "/goapi/convertTextToSoundAsset/", async (req, res) => {
	const { voice, text } = req.body;
	if (!voice || !text || typeof voice != "string" || typeof text != "string") {
		res.statusCode = 400;
		res.end("1<error><code>ERR_ASSET_404</code><message>Choose a voice and enter text.</message><text></text></error>");
		return;
	}
	let filepath;
	try {
		if (!Object.prototype.hasOwnProperty.call(voices, voice)) throw new Error("The voice you requested is unavailable.");
		const data = await processVoice(voice, text);
		filepath = tempfile(".mp3");
		await pipelineAsync(Buffer.isBuffer(data) ? Readable.from([data]) : data, fs.createWriteStream(filepath));
		const duration = await fileUtil.mp3Duration(filepath);
		const meta = { duration, type: "sound", subtype: "tts", title: `[${voices[voice].desc}] ${text}` };
		const id = await Asset.save(filepath, "mp3", meta);
		res.end(`0<response><asset><id>${xmlEscape(id)}</id><enc_asset_id>${xmlEscape(id)}</enc_asset_id><type>sound</type><subtype>tts</subtype><title>${xmlEscape(meta.title)}</title><published>0</published><tags></tags><duration>${meta.duration}</duration><downloadtype>progressive</downloadtype><file>${xmlEscape(id)}</file></asset></response>`);
	} catch (e) {
		console.error("Error generating TTS:", e);
		res.end(`1<error><code>ERR_ASSET_404</code><message>${xmlEscape((e && (e.message || e)) || "Unable to generate speech.")}</message><text></text></error>`);
	} finally {
		if (filepath) fs.unlink(filepath, error => {
			if (error && error.code != "ENOENT") console.error("Unable to remove temporary TTS file:", error);
		});
	}
});

module.exports = group;
