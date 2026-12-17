(function () {
	const logos = [
		"/pages/img/wrapper-offline.png",
		"/pages/img/flashthemes.webp",
		"/pages/img/logo.png"
	];

	function applyHeaderLogo() {
		const saved = localStorage.getItem("ft_logo");
		const source = logos.includes(saved) ? saved : "/pages/img/logo.png";
		document.querySelectorAll("[data-brand-logo]").forEach((logo) => {
			logo.hidden = false;
			logo.style.display = "";
			logo.src = source;
		});
	}

	const darkMode = localStorage.getItem("DARK_MODE") === "true";
	document.documentElement.classList.toggle("dark", darkMode);
	const modernStyles = document.createElement("link");
	modernStyles.rel = "stylesheet";
	modernStyles.href = "/pages/css/modern-ui.css";
	(document.head || document.documentElement).appendChild(modernStyles);
	const darkStyles = document.createElement("link");
	darkStyles.rel = "stylesheet";
	darkStyles.href = "/pages/css/dark-mode.css";
	(document.head || document.documentElement).appendChild(darkStyles);

	window.applyHeaderLogo = applyHeaderLogo;
	document.addEventListener("DOMContentLoaded", applyHeaderLogo);
})();
