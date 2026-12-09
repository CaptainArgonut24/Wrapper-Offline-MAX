const max = require("./voices.json");
const pro = require("./voices-pro.json");

const voices = { ...max.voices };
const reservedIds = new Set([...Object.keys(voices), ...Object.keys(pro.voices)]);
const names = new Set(Object.values(voices).map(voice => voice.desc.toLowerCase()));

for (const [originalId, voice] of Object.entries(pro.voices)) {
	let id = originalId;
	if (Object.prototype.hasOwnProperty.call(voices, id)) {
		let number = 2;
		do {
			id = `${originalId}${number++}`;
		} while (reservedIds.has(id));
	}
	reservedIds.add(id);

	let desc = voice.desc;
	let number = 2;
	while (names.has(desc.toLowerCase())) desc = `${voice.desc} ${number++}`;
	names.add(desc.toLowerCase());
	voices[id] = { ...voice, desc, proVoice: true };
}

module.exports = {
	voices,
	languages: { ...pro.languages, ...max.languages }
};
