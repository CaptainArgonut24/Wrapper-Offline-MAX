const max = require("./voices.json");
const pro = require("./voices-pro.json");
const voicepack = require("./voices-danielbitten.json");

const voices = { ...max.voices };
const reservedIds = new Set([...Object.keys(voices), ...Object.keys(pro.voices)]);
function nameParts(desc) {
	const base = desc.replace(/(?:\s*\([^()]*\))+$/, "").trim();
	return { base, suffix: desc.slice(base.length) };
}

const names = new Set(Object.values(voices).map(voice => nameParts(voice.desc).base.toLowerCase()));

function uniqueName(desc) {
	const { base, suffix } = nameParts(desc);
	let name = base;
	const numbered = /^(.*) (\d+)$/.exec(base);
	const stem = numbered ? numbered[1] : base;
	let number = numbered ? Number(numbered[2]) + 1 : 2;
	while (names.has(name.toLowerCase())) name = `${stem} ${number++}`;
	names.add(name.toLowerCase());
	return name + suffix;
}

for (const [originalId, voice] of Object.entries(pro.voices)) {
	let id = originalId;
	if (Object.prototype.hasOwnProperty.call(voices, id)) {
		let number = 2;
		do {
			id = `${originalId}${number++}`;
		} while (reservedIds.has(id));
	}
	reservedIds.add(id);

	const desc = uniqueName(voice.desc);
	voices[id] = { ...voice, desc: `${desc} (PRO: ${voice.source})`, proVoice: true };
}

function addImportedVoice(id, voice, label) {
	const desc = uniqueName(voice.desc);
	if (Object.prototype.hasOwnProperty.call(voices, id)) throw new Error(`Duplicate TTS voice ID: ${id}`);
	voices[id] = { ...voice, desc: `${desc} (${label})`, proVoice: true };
}

for (const [originalId, voice] of Object.entries(voicepack.voices)) {
	const provider = voice.source === "star" ? "STAR" : "GoSpeech iSpeech";
	addImportedVoice(`danielbitten-${originalId}`, voice, `DanielBitten: ${provider}`);
}

addImportedVoice("lazypy-brian", { country: "GB", language: "en", gender: "M", source: "lazypy", arg: "Brian", desc: "Brian" }, "LazyPy: StreamElements");
addImportedVoice("lazypy-joanna", { country: "US", language: "en", gender: "F", source: "lazypy", arg: "Joanna", desc: "Joanna" }, "LazyPy: StreamElements");

module.exports = {
	voices,
	languages: { ...pro.languages, ...max.languages }
};
