const assert = require("node:assert");
const request = require("supertest");

describe("Home and video list", () => {
	let server;

	before(() => {
		Object.assign(process.env, require("../env"), require("../config"));
		const port = process.env.SERVER_PORT;
		process.env.SERVER_PORT = "0";
		server = require("../wrapper/server")();
		process.env.SERVER_PORT = port;
	});

	after(() => server.server.close());

	it("shows Start links to the video list on the home page", async () => {
		const res = await request(server.server).get("/").expect(200);
		assert.match(res.text, /<title>Wrapper Offline: MAX \| Create animated videos<\/title>/);
		assert.match(res.text, /<a class="button" href="\/videos">Start<\/a>/);
	});

	it("keeps the video list available at its new address", async () => {
		const res = await request(server.server).get("/videos").expect(200);
		assert.match(res.text, /id="video_list"/);
		assert.doesNotMatch(res.text, /2011studio\.html/);
		assert.match(res.text, /data-list-type="starter"[^>]*>Uploaded Starters/);
		assert.match(res.text, /id="video-sort"/);
		assert.match(res.text, /id="video-scope"/);
		assert.match(res.text, /id="video-view" data-view-target="video_list"/);
		assert.match(res.text, /Upload a Starter/);
		assert.doesNotMatch(res.text, /UPLOAD STUFF|SHOP FOR MODS/);
	});

	it("redirects the old 2011 theme page to Create", async () => {
		await request(server.server).get("/pages/html/2011studio.html").expect(302).expect("Location", "/create");
		await request(server.server).get("/create").expect(200);
	});

	it("loads dark mode on the main pages and exposes its setting", async () => {
		for (const url of ["/", "/videos", "/create", "/settings"]) {
			const res = await request(server.server).get(url).expect(200);
			assert.match(res.text, /src="\/pages\/js\/dark-mode\.js"/);
			assert.match(res.text, /href="\/pages\/css\/dark-mode\.css"/);
		}
		const settings = await request(server.server).get("/settings").expect(200);
		assert.match(settings.text, /id="DARK_MODE" data-local="true"/);
	});

	it("switches the video maker and character creator to dark separately", async () => {
		const agent = request(server.server);
		const settings = await agent.get("/settings").expect(200);
		assert.match(settings.text, /type="checkbox" id="DARK_VIDEO_MAKER"/);
		assert.match(settings.text, /type="checkbox" id="DARK_CHARACTER_CREATOR"/);

		const { body: before } = await agent.get("/api/settings/list").expect(200);
		const set = (setting, value) => agent.post("/api/settings/update").type("form").send({ setting, value }).expect(200);
		const check = async (studioDark, charDark) => {
			await set("DARK_VIDEO_MAKER", studioDark);
			await set("DARK_CHARACTER_CREATOR", charDark);
			for (const [url, name, dark] of [["/go_full", "go_full", studioDark], ["/cc", "cc", charDark], ["/cc_browser", "browser", charDark]]) {
				const { text } = await agent.get(url).expect(200);
				const file = `/${name}${dark ? "_DARK" : ""}.swf`;
				assert.ok(text.includes(file), `${url} should load ${file}`);
				assert.equal(text.includes("_DARK.swf"), dark, `${url} dark: ${dark}`);
				assert.equal(text.includes("#12161b"), dark, `${url} page colors`);
			}
		};
		try {
			await check(false, false);
			await check(true, false);
			await check(false, true);
		} finally {
			await set("DARK_VIDEO_MAKER", before.DARK_VIDEO_MAKER);
			await set("DARK_CHARACTER_CREATOR", before.DARK_CHARACTER_CREATOR);
		}
	});

	it("keeps Whiteboard video creation available without its broken character creator", async () => {
		const res = await request(server.server).get("/create").expect(200);
		assert.match(res.text, /id="thm-whiteboard"[^>]*data-tags="starters ext_lib"/);
		assert.match(res.text, /href="http:\/\/localhost:4343\/go_full\?tray=whiteboard"/);
		assert.doesNotMatch(res.text, /href="\/cc_browser\?themeId=whiteboard"/);
	});

	it("exposes My Library and video workspace settings from the main pages", async () => {
		for (const url of ["/videos", "/create", "/settings"]) {
			const res = await request(server.server).get(url).expect(200);
			assert.match(res.text, /href="\/library"/);
		}
		const library = await request(server.server).get("/library").expect(200);
		assert.match(library.text, /id="library-grid"/);
		assert.match(library.text, /id="library-view" data-view-target="library-grid"/);
		assert.match(library.text, /value="tts">TTS Generated/);
		assert.match(library.text, /value="movie">Starters/);
		const settings = await request(server.server).get("/settings").expect(200);
		assert.match(settings.text, /id="DEFAULT_THEME"/);
		assert.match(settings.text, /id="theme-visibility-options"/);
		await request(server.server).get("/pages/js/video-themes.js").expect(200);
		await request(server.server).get("/pages/js/view-layout.js").expect(200);
	});

	it("restores and independently saves library and video layouts", () => {
		const fs = require("node:fs");
		const path = require("node:path");
		const vm = require("node:vm");
		const source = fs.readFileSync(path.join(__dirname, "..", "server", "pages", "js", "view-layout.js"), "utf8");
		const values = { LIBRARY_LAYOUT: "horizontal", VIDEO_LAYOUT: "invalid" };
		const targets = { library: { dataset: {} }, videos: { dataset: {} } };
		function control(target, key) {
			return {
				dataset: { viewTarget: target, viewKey: key },
				addEventListener(event, callback) { this.change = callback; }
			};
		}
		const library = control("library", "LIBRARY_LAYOUT");
		const videos = control("videos", "VIDEO_LAYOUT");
		vm.runInNewContext(source, {
			document: {
				querySelectorAll: () => [library, videos],
				getElementById: id => targets[id]
			},
			localStorage: {
				getItem: key => values[key],
				setItem: (key, value) => { values[key] = value; }
			},
			console
		});
		assert.strictEqual(targets.library.dataset.layout, "horizontal");
		assert.strictEqual(targets.videos.dataset.layout, "vertical");
		videos.value = "horizontal";
		videos.change();
		assert.strictEqual(targets.videos.dataset.layout, "horizontal");
		assert.strictEqual(values.VIDEO_LAYOUT, "horizontal");
		assert.strictEqual(values.LIBRARY_LAYOUT, "horizontal");
		library.value = "vertical";
		library.change();
		assert.strictEqual(values.LIBRARY_LAYOUT, "vertical");
		assert.strictEqual(values.VIDEO_LAYOUT, "horizontal");
	});

	it("reports asset deletion accurately for library and editor requests", async () => {
		const Database = require("../data/database");
		const originalDelete = Database.prototype.delete;
		const calls = [];
		Database.prototype.delete = (table, id) => {
			calls.push([table, id]);
			if (id === "failure") throw new Error("test database failure");
			return id === "exists";
		};
		try {
			await request(server.server).post("/api_v2/asset/delete/")
				.field("id", "exists").expect(200, { status: "ok" });
			await request(server.server).post("/api_v2/asset/delete/")
				.send({ data: { starter_id: "missing" } }).expect(404, { status: "error" });
			await request(server.server).post("/api_v2/asset/delete/")
				.send({}).expect(400, { status: "error" });
			await request(server.server).post("/api_v2/asset/delete/")
				.field("id", "failure").expect(500, { status: "error" });
			assert.deepStrictEqual(calls, [["assets", "exists"], ["assets", "missing"], ["assets", "failure"]]);
		} finally {
			Database.prototype.delete = originalDelete;
		}
	});

	it("keeps an asset in memory if deleting it cannot be saved", () => {
		const Database = require("../data/database");
		const db = Object.create(Database.prototype);
		db.json = { assets: [{ id: "fixture" }] };
		db.get = () => ({ index: 0 });
		db.save = () => false;
		assert.throws(() => db.delete("assets", "fixture"), /Unable to save/);
		assert.deepStrictEqual(db.json.assets, [{ id: "fixture" }]);
	});

	it("archives and restores videos, reporting invalid or failed updates", async () => {
		const Database = require("../data/database");
		const originalSelect = Database.prototype.select;
		const originalSave = Database.prototype.save;
		const data = { movies: [{ id: "fixture" }], assets: [] };
		let saveResult = true;
		Database.prototype.select = () => data;
		Database.prototype.save = () => saveResult;
		try {
			await request(server.server).post("/api/movies/organize").send({ id: "fixture", archived: "true" }).expect(200);
			assert.strictEqual(data.movies[0].archived, true);
			await request(server.server).post("/api/movies/organize").send({ id: "fixture", archived: "false" }).expect(200);
			assert.strictEqual(data.movies[0].archived, false);
			await request(server.server).post("/api/movies/organize").send({ id: "fixture", archived: "invalid" }).expect(400);
			await request(server.server).post("/api/movies/organize").send({ id: "missing", archived: "true" }).expect(404);
			saveResult = false;
			await request(server.server).post("/api/movies/organize").send({ id: "fixture", archived: "true" }).expect(500);
		} finally {
			Database.prototype.select = originalSelect;
			Database.prototype.save = originalSave;
		}
	});

	it("reports missing GoExport configuration and invalid export requests", async () => {
		const Database = require("../data/database");
		const originalGet = Database.prototype.get;
		const originalSelect = Database.prototype.select;
		Database.prototype.get = (table, id) => id === "fixture" ? { data: { id } } : false;
		Database.prototype.select = () => ({ GOEXPORT_PATH: "" });
		try {
			await request(server.server).post("/api/export/goexport").send({}).expect(400);
			await request(server.server).post("/api/export/goexport").send({ id: "missing" }).expect(404);
			const res = await request(server.server).post("/api/export/goexport").send({ id: "fixture" }).expect(400);
			assert.match(res.body.message, /GoExport path/);
			await request(server.server).get("/api/export/goexport/missing").expect(404);
		} finally {
			Database.prototype.get = originalGet;
			Database.prototype.select = originalSelect;
		}
	});

	it("adds missing export settings even when a settings file has extra keys", () => {
		const fs = require("fs");
		const Database = require("../data/database");
		const originalExists = fs.existsSync;
		const originalRead = fs.readFileSync;
		const originalSave = Database.prototype.save;
		const savedSettings = {
			TRUNCATED_THEMELIST: true, SHOW_WAVEFORMS: true, DEFAULT_WATERMARK: "default",
			IS_WIDE: "1", SAVE_LOG_FILES: false, HIDE_NAVBAR: true, extraOne: 1, extraTwo: 2
		};
		let migrated;
		fs.existsSync = () => true;
		fs.readFileSync = () => Buffer.from(JSON.stringify(savedSettings));
		Database.prototype.save = data => { migrated = data; return true; };
		try {
			new Database(true);
			assert.strictEqual(migrated.GOEXPORT_PATH, "");
			assert.strictEqual(migrated.GOEXPORT_PYTHON, "python");
			assert.strictEqual(migrated.extraOne, 1);
		} finally {
			fs.existsSync = originalExists;
			fs.readFileSync = originalRead;
			Database.prototype.save = originalSave;
		}
	});

	it("imports videos and starters as different types", async () => {
		const movie = require("../wrapper/models/movie");
		const originalUpload = movie.upload;
		const types = [];
		movie.upload = async (buffer, isStarter) => {
			types.push(isStarter);
			return "test-id";
		};
		try {
			for (const type of ["false", "true"]) {
				await request(server.server).post("/api/movie/upload")
					.field("is_starter", type)
					.attach("import", Buffer.from([0x50, 0x4b, 0x03, 0x04]), "test.zip")
					.expect(200, { id: "test-id" });
			}
			assert.deepStrictEqual(types, [false, true]);
			await request(server.server).post("/api/movie/upload")
				.field("is_starter", "true")
				.attach("import", Buffer.from("not a zip"), "bad.zip")
				.expect(400);
			assert.deepStrictEqual(types, [false, true]);
		} finally {
			movie.upload = originalUpload;
		}
	});

	it("propagates invalid package errors instead of hanging", async () => {
		const movie = require("../wrapper/models/movie");
		await assert.rejects(movie.upload(Buffer.from("not a zip"), true));
	});

	it("redirects the dashboard video URL to the video list", async () => {
		await request(server.server).get("/dashboard/videos").expect(302).expect("Location", "/videos");
	});
});
