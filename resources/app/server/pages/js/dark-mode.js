(function () {
	document.documentElement.classList.toggle("dark", localStorage.getItem("DARK_MODE") === "true");
})();
