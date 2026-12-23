(function () {
	document.querySelectorAll("[data-view-target][data-view-key]").forEach(function (control) {
		var target = document.getElementById(control.dataset.viewTarget);
		if (!target) {
			console.error("View layout target not found:", control.dataset.viewTarget);
			return;
		}
		var saved;
		try {
			saved = localStorage.getItem(control.dataset.viewKey);
		} catch (error) {
			console.warn("Unable to read the saved view layout:", error);
		}
		control.value = saved === "horizontal" ? "horizontal" : "vertical";
		target.dataset.layout = control.value;
		control.addEventListener("change", function () {
			target.dataset.layout = control.value;
			try {
				localStorage.setItem(control.dataset.viewKey, control.value);
			} catch (error) {
				console.warn("Unable to save the view layout:", error);
			}
		});
	});
})();
