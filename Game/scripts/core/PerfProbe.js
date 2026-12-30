/** AIGEN
 * prompt: add a dev-only perf(seconds = 5) console command that measures FPS, frame times, draw calls, triangles, memory counts, pixel ratio and player position
 */
import { game } from "../Game.js";

let activeRun = null;

function formatPos(getPlayer) {
    const pos = getPlayer?.()?.model?.getPosition?.();
    if (!pos) return "n/a";
    return `${pos.x.toFixed(1)}, ${pos.y.toFixed(1)}, ${pos.z.toFixed(1)}`;
}

function removeFromArray(arr, item) {
    if (!Array.isArray(arr)) return;
    const idx = arr.indexOf(item);
    if (idx !== -1) arr.splice(idx, 1);
}

export function installPerfProbe(getPlayer) {
    window.perf = (seconds = 5) => {
        if (activeRun) return "perf: already running";
        if (!(seconds > 0)) return "perf: give a positive number of seconds, for example perf(5)";
        const renderer = game?.renderer;
        const startScene = game?.Scene?.currentScene;
        if (!renderer || !startScene) return "perf: the game hasn't loaded yet";

        const prevAutoReset = renderer.info.autoReset;
        renderer.info.autoReset = false;

        const durationMs = seconds * 1000;
        const frameTimes = [];
        let totalCalls = 0;
        let totalTriangles = 0;
        let started = false;
        let startTime = 0;
        let lastTime = 0;
        let finished = false;

        const cleanup = () => {
            if (finished) return;
            finished = true;
            renderer.info.autoReset = prevAutoReset;
            removeFromArray(startScene.onExit, onSceneExit);
            // Defer removal from renderCallbacks so we don't splice while Game.tick() iterates it.
            queueMicrotask(() => removeFromArray(game.renderCallbacks, onFrame));
            activeRun = null;
        };

        const finish = (reason = null) => {
            if (finished) return;
            cleanup();

            const frames = frameTimes.length;
            if (frames === 0) {
                console.warn(`perf: stopped before capturing any frames${reason ? ` (${reason})` : ""}`);
                return;
            }

            const totalMs = frameTimes.reduce((sum, ms) => sum + ms, 0);
            const avgMs = totalMs / frames;
            const avgFps = 1000 / avgMs;
            const sorted = [...frameTimes].sort((a, b) => a - b);
            const p95Ms = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
            const avgCalls = Math.round(totalCalls / frames);
            const avgTriangles = Math.round(totalTriangles / frames);

            const summary = {
                "Avg FPS": Number(avgFps.toFixed(1)),
                "Avg Frame (ms)": Number(avgMs.toFixed(2)),
                "95th Frame (ms)": Number(p95Ms.toFixed(2)),
                "Draw Calls": avgCalls,
                "Triangles": avgTriangles,
                "Geometries": renderer.info.memory.geometries,
                "Textures": renderer.info.memory.textures,
                "Pixel Ratio": Number(renderer.getPixelRatio().toFixed(2)),
                "Player Position": formatPos(getPlayer),
            };

            if (reason) {
                console.warn(`perf: ended early (${reason}) after ${frames} frames`);
            }
            console.table([summary]);
            console.log(
                `[perf] ${summary["Avg FPS"]} FPS / ${avgCalls} calls / ${avgTriangles.toLocaleString()} tris (${window.innerWidth}x${window.innerHeight}, DPR ${summary["Pixel Ratio"]}, ${frames} frames)`
            );
        };

        const onSceneExit = () => finish("scene changed");

        const onFrame = () => {
            if (finished) return;
            if (game.Scene?.currentScene !== startScene) {
                finish("scene changed");
                return;
            }

            const now = performance.now();
            if (!started) {
                started = true;
                startTime = now;
                lastTime = now;
                renderer.info.reset();
                return;
            }

            frameTimes.push(now - lastTime);
            lastTime = now;
            totalCalls += renderer.info.render.calls;
            totalTriangles += renderer.info.render.triangles;
            renderer.info.reset();

            if (now - startTime >= durationMs) {
                finish();
            }
        };

        activeRun = { finish };
        startScene.onExit.push(onSceneExit);
        game.renderCallbacks.push(onFrame);

        return `perf: measuring for ${seconds}s...`;
    };
}
