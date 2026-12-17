const importer = $("#importer");
const previewer = $("#previewer");
const cc = $("#cc_window");
const studio = $("#obj");
const body = $("body");

/*
studio functions
*/
const tutorialReload = (new URLSearchParams(window.location.search)).get("tutorial");
interactiveTutorial = {
	neverDisplay: function() {
		return tutorialReload ? false : true;
	}
};
/*
search suggestions
called by the editor through ExternalInterface; must always return an array
*/
window.SearchSuggestion = (function() {
	let related = null; // term -> [related terms]
	let words = [];
	function add(from, to) {
		if (!related[from]) related[from] = [];
		if (related[from].indexOf(to) == -1) related[from].push(to);
	}
	function load() {
		if (related) return;
		related = {};
		try {
			const xhr = new XMLHttpRequest();
			xhr.open("GET", STORE_URL + "/common/terms.json", false);
			xhr.send();
			if (xhr.status == 200) {
				const terms = JSON.parse(xhr.responseText);
				Object.keys(terms).forEach(function(key) {
					const variants = Array.isArray(terms[key]) ? terms[key] : [];
					add(key, key);
					variants.forEach(function(v) {
						add(key, v);
						add(v, v);
						add(v, key);
					});
				});
				words = Object.keys(related).sort();
			}
		}
		catch (e) { console.warn("Could not load search terms:", e) }
	}
	return {
		suggest: function(input) {
			load();
			input = String(input || "").toLowerCase();
			if (!input) return [];
			const out = [];
			for (let i = 0; i < words.length && out.length < 10; i++)
				if (words[i].indexOf(input) == 0 && words[i] != input) out.push(words[i]);
			return out;
		},
		getControlTerms: function(input) {
			load();
			input = String(input || "").toLowerCase();
			return related[input] ? related[input].slice() : [input];
		}
	};
})();

function studioLoaded(arg) { console.log(arg) }
function quitStudio() { window.location.href = "/videos" }

/*
show and hide widgets
*/
let importerVisible = false;
function showImporter() {
	switch(importerVisible) {
		case true: {
			hideImporter();
			break;
		}
		case false:
		default: {
			importerVisible = true;
			importer.height(window.innerHeight);
			importer.show();
			if (!importer.data("importer"))
				importer.data("importer", new AssetImporter(importer));
		}
	}
	return true;
}
function hideImporter() {
	importerVisible = false;
	importer.hide();
}

function showCCWindow(themeId) {
	hideImporter();
	cc.find("iframe").attr("src", "/cc_browser?themeId="+themeId+"&external=true");
	cc.css("display", "block");
	studio.css("height", "1px");
	body.css("background-color", "#262d3f");
}
function hideCCWindow() {
	cc.css("display", "none");
	cc.find("iframe").attr("src", "");
	studio.css("height", "");
	body.css("background-color", "");
}

function initPreviewPlayer(dataXmlStr, startFrame, containsChapter, themeList) {
	movieDataXmlStr = dataXmlStr;
	filmXmlStr = dataXmlStr.split("<filmxml>")[1].split("</filmxml>")[0];
	hideImporter(); // hide importer before previewing
	// update flashvars
	const flashvars = new URLSearchParams({
		apiserver: "/",
		isEmbed: 1,
		tlang: "en_US",
		isInitFromExternal: 1,
		startFrame: startFrame,
		autostart: 1,
		isPreview: 1,
		storePath: STORE_URL + "/<store>",
		clientThemePath: CLIENT_URL + "/<client_theme>",
	}).toString();
	previewer.find("object param[name='flashvars']").attr("value", flashvars);
	previewer.css("display", "block");
	studio.css("height", "1px");
	body.css("background-color", "#262d3f");
}
function retrievePreviewPlayerData() { return movieDataXmlStr }
function hidePreviewer() {
	previewer.css("display", "none");
	previewer.find("object param[name='flashvars']").attr("value", "");
	studio.css("height", "");
	body.css("background-color", "");
}
