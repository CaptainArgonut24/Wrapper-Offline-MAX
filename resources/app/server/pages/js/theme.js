/* Wrapper Offline: MAX site themes
   - Gradient themes, solid color themes, and an optional background image
     (https link, /pages/img path, or an uploaded file)
   - Saved in this browser (localStorage). Only active while "Custom themes" is switched on in Settings.
   - Load in <head> of every page:  <script src="/pages/js/theme.js"></script>
   - On the Settings page the picker builds itself inside <section id="theme_card">.
   All names and colors here are original; no third-party logos, names or artwork are used. */
(function () {
	var THEME_KEY = "ft_theme";
	var BG_KEY = "ft_theme_bg";
	var MAX_FILE = 8 * 1024 * 1024;

	/* gradient theme helper: mode "dark" = light text on a dark glass look, "light" = dark text on a light glass look */
	function G(id, name, grad, mode, accent) {
		var dark = mode === "dark";
		return {
			id: id, name: name, grad: grad, bg: dark ? "#14142a" : "#e8e8f4",
			panel: dark ? "rgba(0,0,0,.38)" : "rgba(255,255,255,.55)",
			side: dark ? "rgba(0,0,0,.55)" : "rgba(20,20,40,.62)",
			card: dark ? "rgba(255,255,255,.12)" : "rgba(255,255,255,.72)",
			head: dark ? "rgba(0,0,0,.6)" : "rgba(20,20,40,.72)",
			text: dark ? "#f3f3fb" : "#1e1e32",
			accent: accent
		};
	}

	/* ADD YOUR OWN GRADIENT THEMES HERE: G(id, name, css-gradient, "dark" or "light", accent-hex) */
	var GRADIENTS = [
		G("aurora",    "Aurora",       "linear-gradient(135deg,#0b1f2a 0%,#146c72 50%,#4ee3b2 100%)", "dark",  "#6df0c8"),
		G("twilight",  "Twilight",     "linear-gradient(135deg,#1a1040 0%,#5b2a86 55%,#e0568a 100%)", "dark",  "#ff8fc0"),
		G("nebula",    "Nebula",       "linear-gradient(135deg,#0b0b2b 0%,#3a1c71 40%,#d76d77 75%,#ffaf7b 100%)", "dark", "#ffb48a"),
		G("ember",     "Ember",        "linear-gradient(135deg,#1c0220 0%,#6b0f1a 55%,#ff6a00 100%)", "dark",  "#ff9a4d"),
		G("deepsea",   "Deep Sea",     "linear-gradient(160deg,#021b3a 0%,#0b4f8a 55%,#1fa2c7 100%)", "dark",  "#6fd6ff"),
		G("orchid",    "Orchid Night", "linear-gradient(135deg,#240b36 0%,#8e2de2 60%,#f093fb 100%)", "dark",  "#e9a8ff"),
		G("bubblegum", "Bubblegum",    "linear-gradient(135deg,#ff9ad5 0%,#b79cff 50%,#7fd0ff 100%)", "light", "#a03cc4"),
		G("cotton",    "Cotton Candy", "linear-gradient(135deg,#a1c4fd 0%,#c2e9fb 45%,#fbc2eb 100%)", "light", "#6a5acd"),
		G("citrus",    "Citrus Splash","linear-gradient(135deg,#ffd36e 0%,#ff8a5c 50%,#e84a8a 100%)", "light", "#c2255c"),
		G("lagoon",    "Lagoon",       "linear-gradient(135deg,#7ef0d0 0%,#3fc1e0 50%,#3f7fe0 100%)", "light", "#0b5f8e"),
		G("meadow",    "Meadow",       "linear-gradient(135deg,#d4fc79 0%,#96e6a1 55%,#4fc3a1 100%)", "light", "#1f7a4d"),
		G("peach",     "Peach Fizz",   "linear-gradient(135deg,#ffecd2 0%,#fcb69f 55%,#ff8fa3 100%)", "light", "#d6336c")
	];

	/* ADD YOUR OWN SOLID THEMES HERE */
	var SOLIDS = [
		{ id: "default",  name: "Default",  bg: "#ffffff", panel: "#eeeeee", side: "#2d2d2d", card: "#ffffff", head: "#000000", text: "#333333", accent: "#d85e27" },
		{ id: "midnight", name: "Midnight", bg: "#12141c", panel: "#1c2030", side: "#0c0e14", card: "#262b3f", head: "#07080c", text: "#e4e7f2", accent: "#6c8cff" },
		{ id: "ocean",    name: "Ocean",    bg: "#e8f4fa", panel: "#cfe8f4", side: "#0b4a6e", card: "#ffffff", head: "#073754", text: "#1d3b4c", accent: "#0b7fc0" },
		{ id: "forest",   name: "Forest",   bg: "#e9f2e6", panel: "#d3e6cd", side: "#254021", card: "#f7fbf5", head: "#18291a", text: "#233322", accent: "#2f8f3a" },
		{ id: "sunset",   name: "Sunset",   bg: "#fff1e6", panel: "#ffdcc2", side: "#5a2a1b", card: "#fffaf5", head: "#3b1a10", text: "#4a2a1c", accent: "#e8601c" },
		{ id: "rose",     name: "Rose",     bg: "#fdeef2", panel: "#f8d3de", side: "#5b2335", card: "#fff9fb", head: "#3d1423", text: "#4d2230", accent: "#d6336c" },
		{ id: "slate",    name: "Slate",    bg: "#2b2f36", panel: "#3a3f48", side: "#1d2026", card: "#454b56", head: "#14161a", text: "#eceff4", accent: "#43bca5" }
	];
	var THEMES = GRADIENTS.concat(SOLIDS);

	var root = document.documentElement;
	var styleEl = document.createElement("style");
	styleEl.id = "ft_theme_css";
	(document.head || root).appendChild(styleEl);

	/* ---------- storage ---------- */
	function get(k) { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } }
	function set(k, v) {
		try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); return true; }
		catch (e) { return false; }
	}
	function themeById(id) {
		for (var i = 0; i < THEMES.length; i++) if (THEMES[i].id === id) return THEMES[i];
		return SOLIDS[0];
	}
	/* the "Custom themes" checkbox in Settings stores this key (data-local setting) */
	function enabled() { return get("THEMES_ENABLED") === "true"; }

	/* Only allow image sources that can't break out of a CSS url("...") */
	function safeBg(v) {
		if (!v || v.length > 4800000) return "";
		if (/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+\/=]+$/.test(v)) return v;
		if (/^https:\/\/[^\s"'()<>\\]+$/i.test(v)) return v;
		if (/^\/pages\/img\/[^\s"'()<>\\?#]+\.(png|jpe?g|gif|webp|svg)$/i.test(v)) return v;
		return "";
	}

	function rgba(hex, a) {
		var n = parseInt(hex.slice(1), 16);
		return "rgba(" + (n >> 16 & 255) + "," + (n >> 8 & 255) + "," + (n & 255) + "," + a + ")";
	}

	/* ---------- apply ---------- */
	function apply() {
		var id = get(THEME_KEY);
		var bg = safeBg(get(BG_KEY));
		if (!enabled() || root.classList.contains("dark") || (!id && !bg)) {
			styleEl.textContent = "";
			root.classList.remove("ft-themed");
			return;
		}
		var t = themeById(id || "default");
		/* solid colors go see-through only when a background image is showing; gradient themes are already see-through */
		function v(c) { return (bg && c.charAt(0) === "#") ? rgba(c, 0.86) : c; }

		var layer = bg ? "url(\"" + bg + "\")" : (t.grad || "");
		var css =
			":root{--primary:" + t.accent + "}" +
			"html.ft-themed body{background-color:" + t.bg + "!important;color:" + t.text + "!important}" +
			(layer ? "html.ft-themed body{background-image:" + layer + "!important;background-size:cover!important;background-position:center!important;background-attachment:fixed!important;background-repeat:no-repeat!important}" : "") +
			"html.ft-themed header,html.ft-themed .site-header{background:" + v(t.head) + "!important}" +
			"html.ft-themed main{background:transparent!important}" +
			"html.ft-themed .ft_left{background:" + v(t.panel) + "!important}" +
			"html.ft-themed .ft_right{background:" + v(t.side) + "!important}" +
			"html.ft-themed .video,html.ft-themed .card,html.ft-themed .theme{background:" + v(t.card) + "!important}" +
			"html.ft-themed .card{border-color:" + rgba(t.accent, 0.35) + "!important}" +
			"html.ft-themed .video .dur,html.ft-themed .video .modified,html.ft-themed .stats," +
			"html.ft-themed .page_top p,html.ft-themed .card_sub,html.ft-themed .opt_page p,html.ft-themed .opt_page h3," +
			"html.ft-themed .field_label,html.ft-themed .link_item label,html.ft-themed .link_base{color:" + t.text + "!important}" +
			"html.ft-themed .page_head h1,html.ft-themed .page_top h1,html.ft-themed .card h2,html.ft-themed .opt_page h2{color:" + t.accent + "!important}" +
			"html.ft-themed .video .title,html.ft-themed .links_box a{color:" + t.accent + "!important}" +
			"html.ft-themed .btn,html.ft-themed .btn_primary,html.ft-themed .obtn,html.ft-themed .opt_btn,html.ft-themed #load_more{background:" + t.accent + "!important;color:#fff!important}" +
			"html.ft-themed .btn:hover,html.ft-themed .btn_primary:hover,html.ft-themed .obtn:hover,html.ft-themed .opt_btn:hover,html.ft-themed #load_more:hover{filter:brightness(1.12)}" +
			"html.ft-themed{--s-ink:" + t.text + ";--s-ink2:" + t.text + ";--s-mute:" + t.text + ";--s-icon:" + t.text + ";--s-line:" + rgba(t.text, 0.3) + ";--s-sel:" + rgba(t.accent, 0.28) + ";--s-hover:" + rgba(t.accent, 0.14) + ";--s-card:" + v(t.card) + ";--s-card-line:" + rgba(t.accent, 0.35) + ";--s-btn:" + t.accent + ";--s-btn-h:" + t.accent + ";--s-toggle:" + rgba(t.text, 0.35) + "}" +
			"html.ft-themed .tab.selected{color:" + t.accent + "!important;box-shadow:0 -5px " + t.accent + "!important}";

		styleEl.textContent = css;
		root.classList.add("ft-themed");
	}
	apply();

	/* ---------- settings picker ---------- */
	function build() {
		var card = document.getElementById("theme_card");
		if (!card) return;

		card.innerHTML =
			'<h2>Site Theme</h2>' +
			'<p class="card_sub">Pick a gradient or solid theme, and optionally add your own background image. Saved in this browser.</p>' +
			'<h3 style="margin:0 0 8px;font-size:15px;color:#222">Gradient themes</h3>' +
			'<div id="th_grads" style="display:flex;flex-wrap:wrap;gap:12px"></div>' +
			'<h3 style="margin:20px 0 8px;font-size:15px;color:#222">Solid themes</h3>' +
			'<div id="th_solids" style="display:flex;flex-wrap:wrap;gap:12px"></div>' +
			'<h3 style="margin:22px 0 4px;font-size:15px;color:#222">Background image</h3>' +
			'<p class="card_sub" style="margin-bottom:10px">Paste an image link (https://&hellip; or /pages/img/&hellip;) or upload a PNG, JPG, WebP or GIF. An image replaces the theme\'s gradient but keeps its colors. Uploads are shrunk to fit browser storage.</p>' +
			'<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">' +
				'<input type="text" id="th_url" placeholder="https://example.com/background.jpg" autocomplete="off" spellcheck="false" style="flex:1 1 280px;padding:9px 11px;font-size:14px;font-family:inherit;border:1px solid #b9c6d3;border-radius:8px;box-sizing:border-box">' +
				'<button type="button" class="opt_btn" id="th_url_go">Use link</button>' +
			'</div>' +
			'<input type="file" id="th_file" accept="image/png,image/jpeg,image/webp,image/gif">' +
			'<div class="actions">' +
				'<button type="button" class="opt_btn" id="th_bg_remove">Remove background image</button>' +
				'<button type="button" class="obtn" id="th_reset">Reset to default</button>' +
				'<span id="th_msg" class="msg" role="status"></span>' +
			'</div>';

		/* show the picker only while the toggle is on, and re-apply when it changes */
		function syncEnabled() { card.hidden = !enabled(); }
		syncEnabled();
		document.addEventListener("change", function (e) {
			if (e.target && e.target.id === "THEMES_ENABLED") { syncEnabled(); apply(); }
			if (e.target && e.target.id === "DARK_MODE") apply();
		});

		var gradBox = document.getElementById("th_grads");
		var solidBox = document.getElementById("th_solids");
		var msg = document.getElementById("th_msg");
		function say(t, k) { msg.textContent = t; msg.className = "msg " + (k || ""); }

		function swatch(t, cur) {
			var b = document.createElement("button");
			b.type = "button";
			b.title = t.name;
			b.style.cssText = "padding:8px;background:#fff;border-radius:10px;cursor:pointer;font-family:inherit;border:2px solid " + (t.id === cur ? "#ff8400" : "#b9c6d3");
			var prev = document.createElement("div");
			prev.style.cssText = "width:110px;height:60px;border-radius:6px;overflow:hidden;border:1px solid #ccc;display:flex;flex-direction:column;background:" + (t.grad || t.bg);
			prev.innerHTML =
				'<div style="height:10px;background:' + t.head + '"></div>' +
				'<div style="flex:1;display:flex">' +
					'<div style="flex:1;background:' + t.panel + ';padding:5px"><div style="height:8px;background:' + t.accent + ';border-radius:2px;width:70%"></div></div>' +
					'<div style="width:28px;background:' + t.side + '"></div>' +
				'</div>';
			var cap = document.createElement("div");
			cap.textContent = t.name;
			cap.style.cssText = "font-size:12px;color:#555;margin-top:6px";
			b.appendChild(prev);
			b.appendChild(cap);
			b.addEventListener("click", function () {
				if (!set(THEME_KEY, t.id === "default" && !get(BG_KEY) ? "" : t.id)) { say("Couldn't save. Your browser may be blocking storage.", "err"); return; }
				apply(); renderSwatches();
				say(t.name + " theme applied.", "ok");
			});
			return b;
		}

		function renderSwatches() {
			var cur = get(THEME_KEY) || "default";
			gradBox.innerHTML = ""; solidBox.innerHTML = "";
			GRADIENTS.forEach(function (t) { gradBox.appendChild(swatch(t, cur)); });
			SOLIDS.forEach(function (t) { solidBox.appendChild(swatch(t, cur)); });
		}

		function setBg(src, okText) {
			var clean = safeBg(src);
			if (!clean) { say("That image source isn't allowed. Use an https:// link or a /pages/img/ path.", "err"); return false; }
			if (!set(BG_KEY, clean)) { say("Couldn't save. The image may be too big for browser storage.", "err"); return false; }
			if (!get(THEME_KEY)) set(THEME_KEY, "default");
			apply(); renderSwatches();
			say(okText || "Background applied.", "ok");
			return true;
		}

		/* link: make sure it actually loads before saving it */
		function useLink() {
			var val = document.getElementById("th_url").value.trim();
			if (!val) { say("Paste an image link first.", "err"); return; }
			var im = new Image();
			im.onload = function () { if (setBg(val)) document.getElementById("th_url").value = ""; };
			im.onerror = function () { say("Couldn't load that image. Check the link.", "err"); };
			im.src = val;
		}
		document.getElementById("th_url_go").addEventListener("click", useLink);
		document.getElementById("th_url").addEventListener("keydown", function (e) {
			if (e.key === "Enter") { e.preventDefault(); useLink(); }
		});

		/* upload: downscale to max 1920px wide JPEG so it fits in localStorage */
		var fileInput = document.getElementById("th_file");
		fileInput.addEventListener("change", function () {
			var f = fileInput.files && fileInput.files[0];
			fileInput.value = "";
			if (!f) return;
			if (!/^image\/(png|jpe?g|webp|gif)$/i.test(f.type)) { say("Please choose a PNG, JPG, WebP or GIF image.", "err"); return; }
			if (f.size > MAX_FILE) { say("That image is too big. Pick one under 8 MB.", "err"); return; }
			var reader = new FileReader();
			reader.onerror = function () { say("Couldn't read that file.", "err"); };
			reader.onload = function () {
				var im = new Image();
				im.onerror = function () { say("That file isn't a valid image.", "err"); };
				im.onload = function () {
					var w = im.naturalWidth, h = im.naturalHeight;
					if (!w || !h) { say("That file isn't a valid image.", "err"); return; }
					var scale = Math.min(1, 1920 / w);
					var c = document.createElement("canvas");
					c.width = Math.round(w * scale);
					c.height = Math.round(h * scale);
					c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
					setBg(c.toDataURL("image/jpeg", 0.8), "Uploaded background applied.");
				};
				im.src = reader.result;
			};
			reader.readAsDataURL(f);
		});

		document.getElementById("th_bg_remove").addEventListener("click", function () {
			set(BG_KEY, "");
			if (get(THEME_KEY) === "default") set(THEME_KEY, "");
			apply(); renderSwatches();
			say("Background image removed.", "ok");
		});
		document.getElementById("th_reset").addEventListener("click", function () {
			set(THEME_KEY, ""); set(BG_KEY, "");
			apply(); renderSwatches();
			say("Reset to the default look.", "ok");
		});

		renderSwatches();
	}

	if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build);
	else build();
})();
