// Build a game-ready character from FBX files with Blender (headless).
//
//   npm run build:character -- TestKnight            -> public/models/TestKnight/TestKnight.glb (+ .blend)
//   npm run build:character -- Knight --legacy       -> use legacy build_character.py
//   npm run build:character -- path/to/folder
//
// Options for the folder go in its character.json (see tools/blender/build_character_rig.py).
// Blender is found via the BLENDER env var, then `blender` on PATH, then the Microsoft Store install.
const { spawn, spawnSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const args = process.argv.slice(2);
const useLegacy = args.includes("--legacy");
const targetArg = args.find((a) => !a.startsWith("-"));
const SCRIPT = path.join(__dirname, "blender", useLegacy ? "build_character.py" : "build_character_rig.py");
const TIMEOUT_MS = 5 * 60 * 1000;

function fail(msg) {
    console.error(`build-character: ${msg}`);
    process.exit(1);
}

function findBlender() {
    if (process.env.BLENDER) return process.env.BLENDER;
    const probe = spawnSync(process.platform === "win32" ? "where" : "which", ["blender"], { encoding: "utf8" });
    if (probe.status === 0 && probe.stdout.trim()) return probe.stdout.trim().split(/\r?\n/)[0];
    if (process.platform === "win32") {
        // Microsoft Store install: app-execution aliases can't be stat()ed, only lstat()ed
        const apps = path.join(process.env.LOCALAPPDATA || "", "Microsoft", "WindowsApps");
        const isAlias = (p) => { try { fs.lstatSync(p); return true; } catch { return false; } };
        if (fs.existsSync(apps)) {
            for (const dir of fs.readdirSync(apps)) {
                const exe = path.join(apps, dir, "blender-launcher.exe");
                if (dir.startsWith("BlenderFoundation.Blender") && isAlias(exe)) return exe;
            }
        }
        for (const base of ["C:\\Program Files\\Blender Foundation"]) {
            if (!fs.existsSync(base)) continue;
            for (const dir of fs.readdirSync(base).sort().reverse()) {
                const exe = path.join(base, dir, "blender.exe");
                if (fs.existsSync(exe)) return exe;
            }
        }
    }
    fail("Blender not found. Install it or set the BLENDER env var to blender(.exe).");
}

if (!targetArg) fail("usage: npm run build:character -- <FolderInPublicModels | path> [--legacy]");
const charDir = fs.existsSync(targetArg) ? path.resolve(targetArg) : path.join(ROOT, "public", "models", targetArg);
if (!fs.existsSync(charDir)) fail(`folder not found: ${charDir}`);

const blender = findBlender();
const logFile = path.join(os.tmpdir(), `build-character-${Date.now()}.log`);
console.log(`Blender: ${blender}\nBuilding: ${charDir}`);

// The Store version's launcher detaches from the console, so the Python side writes to a log file
// and we follow that file until it reports BUILD_OK / BUILD_FAILED.
spawn(blender, ["-b", "--factory-startup", "--python", SCRIPT, "--", charDir, logFile], { stdio: "ignore", windowsHide: true });

let printed = 0;
const started = Date.now();
const timer = setInterval(() => {
    if (!fs.existsSync(logFile)) {
        if (Date.now() - started > TIMEOUT_MS) fail("timed out waiting for Blender to start");
        return;
    }
    const lines = fs.readFileSync(logFile, "utf8").split(/\r?\n/);
    for (; printed < lines.length - 1; printed++) {
        const line = lines[printed];
        if (!/^(FBX version|INFO |\d\d:\d\d:\d\d \| INFO)/.test(line)) console.log(line);
    }
    const done = lines.some((l) => l === "BUILD_OK" || l === "BUILD_FAILED");
    if (done || Date.now() - started > TIMEOUT_MS) {
        clearInterval(timer);
        const ok = lines.includes("BUILD_OK");
        try { fs.unlinkSync(logFile); } catch { /* Blender may still hold it */ }
        if (!done) fail("timed out");
        process.exit(ok ? 0 : 1);
    }
}, 500);
