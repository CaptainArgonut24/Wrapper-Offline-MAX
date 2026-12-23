const Char = require("../models/char");
const database = require("../../data/database"), DB = new database(true);
const httpz = require("@octanuary/httpz");
const { SWF_URL, STORE_URL, CLIENT_URL } = process.env;
const group = new httpz.Group();

/** path of an editor swf, or of its dark copy */
const swfUrl = (name, dark) => `${SWF_URL}/${name}${dark ? "_DARK" : ""}.swf`;

// themelist page
group.route("GET", "/create", (req, res) => {
	const { TRUNCATED_THEMELIST } = DB.select();
	res.render("create", { truncatedThemelist: TRUNCATED_THEMELIST });
});
group.route("GET", "/pages/html/2011studio.html", (req, res) => {
	res.redirect("/create");
});
// flash pages
group.route("GET", "/cc", async (req, res) => {
	const { DARK_CHARACTER_CREATOR: dark } = DB.select();
	let flashvars = {
		appCode: "go",
		ctc: "go",
		isEmbed: 1,
		isLogin: "Y",
		m_mode: "school",
		page: "",
		siteId: "go",
		tlang: "en_US",
		ut: 60,
		// options
		bs: "adam",
		original_asset_id: req.query["id"] || "",
		themeId: "family",
		// paths
		apiserver: "/",
		storePath: STORE_URL + "/<store>",
		clientThemePath: CLIENT_URL + "/<client_theme>"
	};
	Object.assign(flashvars, req.query);
	if (flashvars.original_asset_id) {
		const char = Char.load(flashvars.original_asset_id);
		flashvars.themeId = Char.getTheme(char);
		delete flashvars.bs;
	}
	res.render("app/char", {
		dark,
		title: "Character Creator",
		attrs: {
			data: swfUrl("cc", dark),
			type: "application/x-shockwave-flash", 
			id: "char_creator", 
			width: "960", 
			height: "600", 
			class: "char_object"
		},
		params: {
			flashvars,
			allowScriptAccess: "always",
			movie: swfUrl("cc", dark),
		},
		isExternal: req.query.external || false,
		object: toObjectString
	});
});
group.route("GET", "/cc_browser", async (req, res) => {
	const { DARK_CHARACTER_CREATOR: dark } = DB.select();
	let flashvars = {
		appCode: "go",
		ctc: "go",
		isEmbed: 1,
		isLogin: "Y",
		m_mode: "school",
		page: "",
		siteId: "go",
		tlang: "en_US",
		ut: 60,
		// options
		themeId: "family",
		// paths
		apiserver: "/",
		storePath: STORE_URL + "/<store>",
		clientThemePath: CLIENT_URL + "/<client_theme>"
	};
	Object.assign(flashvars, req.query);
	res.render("app/char", {
		dark,
		title: "Character Browser",
		attrs: {
			data: swfUrl("browser", dark),
			type: "application/x-shockwave-flash", 
			id: "char_creator", 
			width: "100%", 
			height: "600", 
			class: "char_object"
		},
		params: {
			flashvars,
			allowScriptAccess: "always",
			movie: swfUrl("cc", dark),
		},
		isExternal: req.query.external || false,
		object: toObjectString
	});
});
group.route("GET", "/go_full", async (req, res) => {
	const { IS_WIDE, DARK_VIDEO_MAKER: dark } = DB.select();
	let flashvars = {
		appCode: "go",
		collab: 0,
		ctc: "go",
		goteam_draft_only: 1,
		isLogin: "Y",
		isWide: IS_WIDE,
		lid: 0,
		nextUrl: "/",
		page: "",
		retut: 1,
		siteId: "go",
		tray: "custom",
		tlang: "en_US",
		ut: 60,
		apiserver: `http://localhost:${process.env.SERVER_PORT}/`,
		storePath: STORE_URL + "/<store>",
		clientThemePath: CLIENT_URL + "/<client_theme>",
	};
	Object.assign(flashvars, req.query);
	res.render("app/studio", {
		dark,
		attrs: {
			data: swfUrl("go_full", dark),
			type: "application/x-shockwave-flash", width: "100%", height: "100%",
		},
		params: {
			flashvars,
			allowScriptAccess: "always",
		},
		object: toObjectString
	});
});
group.route("GET", "/player", async (req, res) => {
	const { IS_WIDE, DEFAULT_WATERMARK } = DB.select();
	let flashvars = {
		autostart: 1,
		isWide: IS_WIDE,
		ut: 60,
		apiserver: "/",
		storePath: STORE_URL + "/<store>",
		clientThemePath: CLIENT_URL + "/<client_theme>",
	};
	if (DEFAULT_WATERMARK == "wix") {
		flashvars.isWixPaid = 1;
	}
	Object.assign(flashvars, req.query);
	res.render("app/player", {
		attrs: {
			data: SWF_URL + "/player.swf",
			type: "application/x-shockwave-flash", width: "100%", height: "100%",
		},
		params: {
			flashvars,
			allowFullScreen: "true",
			allowScriptAccess: "always",
		},
		object: toObjectString
	});
});
group.route("GET", "/exporter", async (req, res) => {
	const { IS_WIDE, DEFAULT_WATERMARK } = DB.select();
	let flashvars = {
		autostart: 1,
		isWide: IS_WIDE,
		ut: 60,
		apiserver: "/",
		storePath: STORE_URL + "/<store>",
		clientThemePath: CLIENT_URL + "/<client_theme>",
	};
	if (DEFAULT_WATERMARK == "wix") {
		flashvars.isWixPaid = 1;
	}
	Object.assign(flashvars, req.query);
	res.render("app/exporter", {
		attrs: {
			data: SWF_URL + "/exporter.swf",
			type: "application/x-shockwave-flash",
		},
		params: {
			flashvars,
			allowFullScreen: "true",
			allowScriptAccess: "always",
		},
		object: toObjectString
	});
});

function toAttrString(table) {
	return typeof (table) == "object" ? new URLSearchParams(table).toString() : table.replace(/"/g, "\\\"");
}
function toParamString(table) {
	return Object.keys(table).map(key =>
		`<param name="${key}" value="${toAttrString(table[key])}">`
	).join(" ");
}
function toObjectString(attrs, params) {
	return `<object id="obj" ${Object.keys(attrs).map(key =>
		`${key}="${attrs[key].replace(/"/g, "\\\"")}"`
	).join(" ")}>${toParamString(params)}</object>`;
}

module.exports = group;
