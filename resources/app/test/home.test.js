const assert = require("node:assert");
const request = require("supertest");
const vm = require("node:vm");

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
		assert.match(res.text, /<title>Goanimate Local \| Create animated videos<\/title>/);
		assert.match(res.text, /src="\/pages\/img\/logo.png" alt="Goanimate Local"/);
		assert.match(res.text, /<a class="button" href="\/videos">Start<\/a>/);
	});

	it("keeps the video list available at its new address", async () => {
		const res = await request(server.server).get("/videos").expect(200);
		assert.match(res.text, /id="video_list"/);
		assert.match(res.text, /Welcome to the Goanimate Local video list!/);
		assert.match(res.text, />UPLOAD<\/div>/);
		assert.match(res.text, /Upload a Starter/);
		assert.doesNotMatch(res.text, /2011studio\.html/);
		assert.match(res.text, /class="site-footer"/);
		assert.match(res.text, />Caillou<\/a>/);
		assert.match(res.text, /href="\/library">My Library<\/a>/);
		assert.doesNotMatch(res.text, /class="footer-button" href="\/settings">Settings/);
		assert.match(res.text, /Wrapper Studios\. All rights reserved\./);
		assert.doesNotMatch(res.text, /readloud\.net|FanAnimate|D E D S E D|Looly/);
	});

	it("shows the shared footer outside the video maker", async function () {
		this.timeout(10000);
		const home = await request(server.server).get("/").expect(200);
		const settings = await request(server.server).get("/settings").expect(200);
		const create = await request(server.server).get("/create").expect(200);
		assert.match(home.text, /class="site-footer"/);
		assert.match(home.text, /branding\.js/);
		assert.match(settings.text, /class="site-footer"/);
		assert.doesNotMatch(create.text, /class="site-footer"/);
		assert.match(create.text, /id="themes"/);
		assert.match(create.text, /theme-cover/);
	});

	it("provides the My Library page and PRO-style local preferences", async () => {
		const library = await request(server.server).get("/library").expect(200);
		const settings = await request(server.server).get("/settings").expect(200);
		assert.match(library.text, /<h1>My Library<\/h1>/);
		assert.match(library.text, /id="library-files"/);
		for (const setting of ["DEFAULT_THEME", "VIDEO_SORT_ORDER", "COMPACT_VIDEO_LIST",
			"REMEMBER_VIDEO_FILTERS", "VIDEO_LAYOUT", "DARK_MODE"]) {
			assert.match(settings.text, new RegExp('id="' + setting + '"'));
		}
		for (const logo of ["Wrapper: Offline", "FlashThemes", "Goanimate Local"]) {
			assert.match(settings.text, new RegExp(logo.replace(":", "\\:")));
		}
		assert.doesNotMatch(settings.text, /\{ label: "None"/);
	});

	it("distinguishes uploaded starters from videos", async () => {
		const Movie = require("../wrapper/models/movie");
		const originalUpload = Movie.upload;
		const types = [];
		Movie.upload = async (buffer, isStarter) => {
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
		} finally {
			Movie.upload = originalUpload;
		}
	});

	it("chooses a welcome message when the video list loads", async () => {
		const res = await request(server.server).get("/videos").expect(200);
		const script = res.text.match(/<script id="welcome-script">([\s\S]*?)<\/script>/);
		assert.ok(script);
		function messageAt(random) {
			const element = { textContent: "" };
			const math = Object.create(Math);
			math.random = () => random;
			vm.runInNewContext(script[1], {
				document: { getElementById: () => element },
				Math: math
			});
			return element.textContent;
		}
		const first = messageAt(0);
		const last = messageAt(0.999999);
		assert.ok(first);
		assert.ok(last);
		assert.notStrictEqual(first, last);
	});

	it("redirects the dashboard video URL to the video list", async () => {
		await request(server.server).get("/dashboard/videos").expect(302).expect("Location", "/videos");
	});
});
