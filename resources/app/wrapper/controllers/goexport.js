const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");
const httpz = require("@octanuary/httpz");
const Database = require("../../data/database");
const DB = new Database();
const settings = new Database(true);
const jobs = new Map();
const group = new httpz.Group();

group.route("POST", "/api/export/goexport", (req, res) => {
	if (!req.body.id) return res.status(400).json({ status: "error", message: "A video ID is required." });
	const movie = DB.get("movies", req.body.id)?.data;
	if (!movie) return res.status(404).json({ status: "error", message: "Video not found." });
	if ([...jobs.values()].some(job => job.state === "running")) {
		return res.status(409).json({ status: "error", message: "Wait for the current export to finish." });
	}
	const config = settings.select();
	const executablePath = String(config.GOEXPORT_PATH || "").trim();
	if (!executablePath || !path.isAbsolute(executablePath)) {
		return res.status(400).json({ status: "error", message: "Set an absolute GoExport path in Settings first." });
	}
	try {
		if (!fs.statSync(executablePath).isFile()) throw new Error("Not a file");
	} catch (error) {
		return res.status(400).json({ status: "error", message: "The configured GoExport file does not exist." });
	}
	const scriptMode = path.extname(executablePath).toLowerCase() === ".py";
	if (!scriptMode && process.platform === "win32" && path.extname(executablePath).toLowerCase() !== ".exe") {
		return res.status(400).json({ status: "error", message: "Choose GoExport.exe or its main.py file." });
	}
	const outputDirectory = path.join(__dirname, "../../", process.env.SAVED_FOLDER, "Exports");
	try {
		fs.mkdirSync(outputDirectory, { recursive: true });
	} catch (error) {
		console.error("Unable to create export directory:", error);
		return res.status(500).json({ status: "error", message: "Unable to create the export directory." });
	}
	const safeTitle = String(movie.title || "video").replace(/[^a-zA-Z0-9 _-]/g, "_").trim().slice(0, 100) || "video";
	const safeId = String(movie.id).replace(/[^a-zA-Z0-9_-]/g, "_");
	const jobId = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
	const outputBase = path.join(outputDirectory, `${safeTitle}_${safeId}_${jobId}`);
	const origin = `http://localhost:${process.env.SERVER_PORT}`;
	const args = scriptMode ? [executablePath] : [];
	args.push("--json", "record", "-id", movie.id, "-out", outputBase, "-f", "mp4", "--no-outro",
		"--url", `${origin}/`, "--api-url", `${origin}/`,
		"--swf-url", `${origin}${process.env.SWF_URL}/player.swf`,
		"--store-path", `${origin}${process.env.STORE_URL}/<store>`,
		"--client-theme-path", `${origin}${process.env.CLIENT_URL}/<client_theme>`);
	if (config.IS_WIDE === "0") args.push("--no-wide");
	const job = {
		id: jobId,
		state: "running",
		outputPath: outputBase + ".mp4",
		output: "",
		error: null
	};
	while (jobs.size >= 30) {
		const finished = [...jobs.values()].find(item => item.state !== "running");
		if (!finished) break;
		jobs.delete(finished.id);
	}
	jobs.set(job.id, job);
	let child;
	try {
		child = spawn(scriptMode ? String(config.GOEXPORT_PYTHON || "python").trim() : executablePath, args, {
			cwd: path.dirname(executablePath), stdio: ["ignore", "pipe", "pipe"], windowsHide: true
		});
	} catch (error) {
		job.state = "failed";
		job.error = error.message;
		return res.status(500).json({ status: "error", message: `Could not start GoExport: ${error.message}` });
	}
	const capture = chunk => { job.output = (job.output + chunk.toString()).slice(-8000); };
	child.stdout.on("data", capture);
	child.stderr.on("data", capture);
	child.on("error", error => { job.state = "failed"; job.error = error.message; });
	child.on("close", code => {
		if (job.state === "failed") return;
		if (code !== 0) {
			job.state = "failed";
			job.error = `GoExport exited with code ${code}.`;
		} else if (!fs.existsSync(job.outputPath)) {
			job.state = "failed";
			job.error = "GoExport did not create an MP4 file.";
		} else {
			job.state = "complete";
		}
	});
	res.json({ status: "ok", jobId: job.id });
});

group.route("GET", /\/api\/export\/goexport\/([^/]+)$/, (req, res) => {
	const job = jobs.get(req.matches[1]);
	if (!job) return res.status(404).json({ status: "error", message: "Export job not found." });
	res.json({ status: "ok", job });
});

group.route("GET", /\/api\/export\/goexport\/([^/]+)\/file$/, (req, res) => {
	const job = jobs.get(req.matches[1]);
	if (!job) return res.status(404).json({ status: "error", message: "Export job not found." });
	if (job.state !== "complete") return res.status(409).json({ status: "error", message: "Export is not ready." });
	try {
		if (!fs.statSync(job.outputPath).isFile()) throw new Error("Not a file");
	} catch (error) {
		return res.status(404).json({ status: "error", message: "Export file is unavailable." });
	}
	res.setHeader("Content-Type", "video/mp4");
	res.setHeader("Content-Disposition", `attachment; filename="${path.basename(job.outputPath)}"`);
	const stream = fs.createReadStream(job.outputPath);
	stream.on("error", error => {
		console.error("Unable to stream exported video:", error);
		if (!res.headersSent) res.statusCode = 500;
		res.destroy(error);
	});
	stream.pipe(res);
});

module.exports = group;
