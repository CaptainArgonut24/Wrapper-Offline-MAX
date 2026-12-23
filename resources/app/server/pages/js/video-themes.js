(() => {
	function readVisibility() {
		try {
			const value = JSON.parse(localStorage.getItem("THEME_VISIBILITY") || "{}");
			if (value && typeof value === "object" && !Array.isArray(value)) return value;
			console.warn("Invalid saved theme visibility settings.");
		} catch (error) {
			console.warn("Unable to read theme visibility settings:", error);
		}
		return {};
	}

	function getThemes(root) {
		return Array.from(root.querySelectorAll("#themes .theme")).map(card => {
			const link = card.querySelector('a[href*="/go_full?tray="]');
			const title = card.querySelector("h3");
			if (!link || !title) return null;
			const id = new URL(link.getAttribute("href"), location.origin).searchParams.get("tray");
			return id ? { id, label: title.textContent.trim(), card } : null;
		}).filter(Boolean);
	}

	const createThemes = document.getElementById("themes");
	if (createThemes) {
		const themes = getThemes(document);
		const visibility = readVisibility();
		for (const theme of themes) theme.card.hidden = visibility[theme.id] === false;
		const selected = themes.find(theme => theme.id === localStorage.getItem("DEFAULT_THEME")) ||
			themes.find(theme => theme.id === "custom");
		if (selected) {
			document.getElementById("default-theme-link").href = "/go_full?tray=" + encodeURIComponent(selected.id);
			document.getElementById("default-theme-name").textContent = selected.label;
		}
		return;
	}

	const options = document.getElementById("theme-visibility-options");
	if (!options) return;
	const select = document.getElementById("DEFAULT_THEME");
	const status = document.getElementById("video-theme-status");
	const showAll = document.getElementById("themes-enable-all");
	const hideAll = document.getElementById("themes-disable-all");
	const visibility = readVisibility();

	fetch("/create").then(response => {
		if (!response.ok) throw new Error("Unable to load the Create page.");
		return response.text();
	}).then(html => {
		const themes = getThemes(new DOMParser().parseFromString(html, "text/html"));
		if (!themes.length) throw new Error("No video themes were found.");
		select.replaceChildren();
		for (const theme of themes) {
			select.add(new Option(theme.label, theme.id));
			const label = document.createElement("label");
			const input = document.createElement("input");
			input.type = "checkbox";
			input.dataset.themeId = theme.id;
			input.checked = visibility[theme.id] !== false;
			input.addEventListener("change", () => {
				visibility[theme.id] = input.checked;
				localStorage.setItem("THEME_VISIBILITY", JSON.stringify(visibility));
			});
			label.append(input, document.createTextNode(theme.label));
			options.append(label);
		}
		const saved = localStorage.getItem("DEFAULT_THEME") || "custom";
		select.value = themes.some(theme => theme.id === saved) ? saved : "custom";
		select.disabled = false;
		select.addEventListener("change", () => localStorage.setItem("DEFAULT_THEME", select.value));
		function setAll(checked) {
			options.querySelectorAll("input[data-theme-id]").forEach(input => {
				input.checked = checked;
				visibility[input.dataset.themeId] = checked;
			});
			localStorage.setItem("THEME_VISIBILITY", JSON.stringify(visibility));
		}
		showAll.disabled = hideAll.disabled = false;
		showAll.addEventListener("click", () => setAll(true));
		hideAll.addEventListener("click", () => setAll(false));
		status.textContent = "";
	}).catch(error => {
		console.error("Unable to load video theme settings:", error);
		status.textContent = "Unable to load themes. Reload this page and try again.";
	});
})();
