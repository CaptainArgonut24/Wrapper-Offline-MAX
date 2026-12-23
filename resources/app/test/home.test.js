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
		assert.match(res.text, /<title>GoAniVault \| Create animated videos<\/title>/);
		assert.match(res.text, /<a class="button" href="\/videos">Start<\/a>/);
	});

	it("keeps the video list available at its new address", async () => {
		const res = await request(server.server).get("/videos").expect(200);
		assert.match(res.text, /id="video_list"/);
		assert.doesNotMatch(res.text, /2011studio\.html/);
		assert.match(res.text, /data-list-type="starter"[^>]*>Uploaded Starters/);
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

	it("keeps Whiteboard video creation available without its broken character creator", async () => {
		const res = await request(server.server).get("/create").expect(200);
		assert.match(res.text, /id="thm-whiteboard"[^>]*data-tags="starters ext_lib"/);
		assert.match(res.text, /href="http:\/\/localhost:4343\/go_full\?tray=whiteboard"/);
		assert.doesNotMatch(res.text, /href="\/cc_browser\?themeId=whiteboard"/);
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
