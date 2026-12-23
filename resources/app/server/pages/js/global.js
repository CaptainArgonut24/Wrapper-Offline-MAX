/*
set dark mode
*/
if (localStorage.getItem("DARK_MODE") == "true") {
	document.documentElement.classList.add("dark");
}

function toggleDarkMode() {
	if ($("html").hasClass("dark")) {
		$("html").removeClass("dark");
	} else {
		$("html").addClass("dark");
	}
}


/*
tabs
*/
window.addEventListener("load", () => {
	$(".tab_navigation .tab").on("click", (event) => {
		const clicked = $(event.target);
		const num = clicked.attr("data-triggers");
		if (num) {
			// get siblings
			const buttons = clicked.siblings("a");
			const pages = clicked.parent().siblings();
			// toggle button
			buttons.removeClass("selected");
			clicked.addClass("selected");
			// hide other pages and show current one
			pages.hide()
			$(pages[num]).show();
		}
	});
});


/*
movie uploading
*/
$(document).on("change", "#file", (event) => {
	event.preventDefault();
	const file = event.target.files[0];
	if (!file) return;
	/** @type {Element} */
	const isStarter = event.target.nextElementSibling.checked;
	/*if (file.type !== "application/x-zip-compressed" || file.type !== "application/zip") {
		alert("Bastard");
		return;
	}*/

	let b = new FormData();
	b.append("import", file);
	b.append("is_starter", isStarter);
	$.ajax({
		url: "/api/movie/upload",
		method: "POST",
		data: b,
		processData: false,
		contentType: false,
		dataType: "json"
	})
		.done((res) => {
			window.location.href = isStarter ? "/videos?type=starter" : "/go_full?movieId=" + encodeURIComponent(res.id);
		})
		.fail((xhr) => {
			alert((xhr.responseJSON && xhr.responseJSON.msg) || "Upload failed.");
		})
		.always(() => { event.target.value = ""; });
});

/*
check for updates
*/
function checkForUpdates() {
	$.get("/api/settings/get_updates")
		.done((res) => {
			if (res.updates_available) {
				const go = confirm("Updates are available! Would you like to visit the release page?");
				if (go) {
					window.open("https://github.com/Wrapper-Offline/Wrapper-Offline/releases/tag/" + res.tag_name);
				}
			} else {
				alert("No updates available. Check again later.");
			}
		})
		.fail(() => alert("Error getting updates. Try again later."));
}
