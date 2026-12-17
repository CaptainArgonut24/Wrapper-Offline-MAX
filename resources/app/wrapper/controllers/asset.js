const Asset = require("../models/asset");
const database = require("../../data/database"), DB = new database();
const ffmpeg = require("fluent-ffmpeg");
const { fromFile } = require("file-type");
const { extensions, mimeTypes } = require("file-type/supported");
const fs = require("fs");
const httpz = require("@octanuary/httpz")
const path = require("path");
const { promisify } = require("util");
const pipeline = promisify(require("stream").pipeline);
const tempfile = require("tempfile");
const fileUtil = require("../utils/fileUtil");
const fileTypes = require("../data/fileTypes.json");
const header = process.env.XML_HEADER;
const thumbUrl = process.env.THUMB_BASE_URL;
const group = new httpz.Group();

ffmpeg.setFfmpegPath(require("@ffmpeg-installer/ffmpeg").path);
ffmpeg.setFfprobePath(require("@ffprobe-installer/ffprobe").path);

function listAssets(filters) {
	const files = DB.select("assets", filters);
	return `${header}<ugc more="0">${
		files.map(Asset.meta2Xml).join("")}</ugc>`;
}

function escapeXml(value) {
	return String(value ?? "")
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;");
}

/*
delete
*/
group.route("POST", "/api_v2/asset/delete/", (req, res) => {
	const id = req.body?.data?.id || req.body?.data?.starter_id || req.body?.id;
	if (!id) {
		res.statusCode = 400;
		res.json({ status: "error" });
		return;
	}

	const asset = DB.get("assets", id);
	if (!asset) {
		res.statusCode = 404;
		res.json({ status: "error" });
		return;
	}
	try {
		Asset.delete(id);
		res.json({ status: "ok" });
	} catch (error) {
		console.error("Controllers.asset#delete error:", error);
		res.statusCode = 500;
		res.json({ status: "error" });
	}
});

/*
list
*/
group.route("GET", "/api/assets/list", (req, res) => {
	res.json(DB.select("assets"));
});
group.route("POST", "/api_v2/assets/imported", (req, res) => {
	res.assert(req.body.data.type, 400, { status: "error" });
	if (req.body.data.type == "prop") req.body.data.subtype ||= 0;

	// what's even the point of this if it still uses an xml
	// it's dumb
	res.json({
		status: "ok",
		data: {
			xml: listAssets(req.body.data)
		}
	});
});
group.route("POST", "/goapi/getUserAssetsXml/", (req, res) => {
	if (req.body.type !== "char") {
		res.statusCode = 307;
		res.setHeader("Location", "/api_v2/assets/imported");
		res.end();
		return;
	} else if (!req.body.themeId) {
		res.statusCode = 400;
		res.end("1<error><code>malformed</code><message/></error>");
		return;
	}

	let themeId;
	switch (req.body.themeId) {
		case "custom":
			themeId = "family";
			break;
		case "action":
		case "animal":
		case "space":
		case "vietnam":
			themeId = "cc2";
			break;
		default:
			themeId = req.body.themeId;
	}

	const filters = {
		themeId,
		type: "char"
	};
	if (req.body.assetId && req.body.assetId !== "null") filters.id = req.body.assetId;
	res.setHeader("Content-Type", "application/xml");
	res.end(listAssets(filters));
});

/*
load
*/
group.route("*", /\/(assets|goapi\/getAsset)\/([\S]*)/, (req, res, next) => {
	let id;
	switch (req.method) {
		case "GET":
			id = req.body.assetId = req.matches[2];
			break;
		case "POST":
			id = req.body.assetId;
			break;
		default:
			next();
			return;
	}
	// reject blank ids and path traversal
	if (!id || id.includes("..") || /[\/\\]/.test(id)) {
		res.statusCode = 400;
		res.end();
		return;
	}

	const fail = (err) => {
		if (err.message === "404" || err.code === "ENOENT") {
			res.statusCode = 404;
		} else {
			console.log("Error loading asset:", err);
			res.statusCode = 500;
		}
		res.end();
	};

	try {
		const ext = id.split(".")[1] || "xml";
		const mime = mimeTypes[extensions.indexOf(ext)];
		const readStream = Asset.load(id);
		readStream.on("error", fail);
		if (mime) res.setHeader("Content-Type", mime);
		readStream.pipe(res);
	} catch (err) {
		fail(err);
	}
});

/*
thumb
*/
group.route("GET", /\/stock_thumbs\/([\S]+)/, (req, res) => {
	const base = path.resolve(__dirname, "../../", "./" + thumbUrl);
	const filepath = path.join(base, req.matches[1]);
	if (filepath.startsWith(base + path.sep) && fs.existsSync(filepath)) {
		fs.createReadStream(filepath).pipe(res);
	} else {
		res.statusCode = 404;
		res.end();
	}
});

/*
info
*/
// get
group.route("POST", "/api_v2/asset/get", (req, res) => {
	const id = req.body?.data?.id || req.body?.data?.starter_id;
	if (!id) {
		// reply with 200 so Flash doesn't throw an unhandled ioError (#2044)
		res.json({ status: "error" });
		return;
	}

	const info = DB.get("assets", id)?.data;
	if (info) {
		// add stuff that will never be useful in an offline lvm clone
		info.share = { type: "none" };
		info.published = "";
		res.json({
			status: "ok",
			data: info
		});
	} else {
		res.statusCode = 404;
		res.json({ status: "not_found" });
	}
});
// update
group.route("POST", "/api_v2/asset/update/", (req, res) => {
	const data = req.body?.data || {};
	const id = data.id || data.starter_id;
	const { title, tags } = data;
	// empty tags are allowed
	if (!id || !title || tags === undefined) {
		res.statusCode = 400;
		res.json({ status: "malformed" });
		return;
	}

	if (DB.update("assets", id, { tags, title })) {
		res.json({ status: "ok" });
	} else {
		res.statusCode = 404;
		res.json({ status: "not_found" });
	}
});

/*
save
*/
group.route("POST", "/api/asset/upload", async (req, res) => {
	const file = req.files?.import;
	if (typeof file === "undefined" || !req.body.type || !req.body.subtype) {
		res.status(400).json({
			msg: "malformed"
		});
		return;
	}

	// get the filename and extension
	const { filepath } = file;
	const origName = file.originalFilename;
	const filename = path.parse(origName).name;
	const ext = (await fromFile(filepath))?.ext;

	if (typeof ext === "undefined") {
		// filetype couldn't be determined
		res.status(400).json({
			msg: "File type could not be determined."
		});
		return;
	}

	// validate the file type
	if ((fileTypes[req.body.type] || []).indexOf(ext) < 0) {
		res.status(400).json({
			msg: "Invalid file type."
		});
		return;
	}

	let info = {
		type: req.body.type,
		subtype: req.body.subtype,
		title: req.body.name || filename,
	}, stream;

	switch (info.type) {
		case "bg":
		case "watermark": {
			if (info.type == "bg" && ext != "swf") {
				stream = await fileUtil.resizeImage(filepath, 550, 354);
			} else {
				stream = fs.createReadStream(filepath);
			}
			stream.pause();

			// save asset
			info.file = await Asset.save(stream, ext, info);
			break;
		}
		case "sound": {
			if (ext != "mp3") {
				stream = await fileUtil.convertToMp3(filepath, ext);
			} else {
				stream = fs.createReadStream(filepath);
			}
			const temppath = tempfile(".mp3");
			// wait until the file is fully written
			await pipeline(stream, fs.createWriteStream(temppath));
			info.duration = await fileUtil.mp3Duration(temppath);
			info.file = await Asset.save(temppath, "mp3", info);
			info.downloadtype = "progressive";
			break;
		}
		case "prop": {
			let { ptype } = req.body;
			// verify the prop type
			switch (ptype) {
				case "placeable":
				case "wearable":
				case "holdable":
					info.ptype = ptype;
					break;
				default:
					info.ptype = "placeable";
			}

			if (info.subtype == "video") {
				delete info.ptype;
				const temppath = tempfile(".flv");
				await new Promise((resolve, rej) => {
					// get the height and width
					ffmpeg(filepath).ffprobe((e, data) => {
						if (e) return rej(e);
						const video = data.streams.find((s) => s.width && s.height);
						info.width = video?.width;
						info.height = video?.height;

						// convert the video to an flv
						ffmpeg(filepath)
							.output(temppath)
							.on("end", async () => {
								const readStream = fs.createReadStream(temppath);
								info.file = await Asset.save(readStream, "flv", info);

								// save the first frame
								ffmpeg(filepath)
									.seek("0:00")
									.output(path.join(
										__dirname,
										"../../",
										process.env.ASSET_FOLDER,
										info.id.slice(0, -3) + "png"
									))
									.outputOptions("-frames", "1")
									.on("end", () => resolve(info.id))
									.on("error", rej)
									.run();
							})
							.on("error", rej)
							.run();
					});
				});
			} else {
				info.file = await Asset.save(filepath, ext, info);
			}
			break;
		}
		default: {
			res.status(400).json({
				msg: "Invalid asset type."
			});
			return;
		}
	}

	// stuff for the lvm
	info.enc_asset_id = info.file;

	res.json(info);
})
group.route("POST", "/goapi/saveSound/", async (req, res) => {
	const isRecord = Boolean(req.body.bytes);

	let filepath, ext, stream;
	if (isRecord) {
		filepath = tempfile(".ogg");
		ext = "ogg";
		const buffer = Buffer.from(req.body.bytes, "base64");
		fs.writeFileSync(filepath, buffer);
	} else {
		// read the file
		filepath = req.files?.Filedata?.filepath;
		ext = filepath && (await fromFile(filepath))?.ext;
	}

	if (!ext) {
		res.statusCode = 400;
		res.end("1<error><code>malformed</code><message/></error>");
		return;
	}

	let info = {
		type: "sound",
		subtype: req.body.subtype,
		title: req.body.title
	};

	if (ext != "mp3") {
		stream = await fileUtil.convertToMp3(filepath, ext);
	} else {
		stream = fs.createReadStream(filepath);
	}

	const temppath = tempfile(".mp3");
	await pipeline(stream, fs.createWriteStream(temppath));
	info.duration = await fileUtil.mp3Duration(temppath);
	const id = await Asset.save(temppath, "mp3", info);
	res.end(
		`0<response><asset><id>${id}</id><enc_asset_id>${id}</enc_asset_id><type>sound</type><subtype>${escapeXml(info.subtype)}</subtype><title>${escapeXml(info.title)}</title><published>0</published><tags></tags><duration>${info.duration}</duration><downloadtype>progressive</downloadtype><file>${id}</file></asset></response>`
	);
});

module.exports = group;
