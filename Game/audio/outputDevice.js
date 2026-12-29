/** AIGEN
 * prompt: a setting for the audio device the game plays on
 * - All sound goes through one AudioContext, whose setSinkId() moves it to another device. "" is the system's default
 * - Browsers hide the devices until the site may use the microphone, so unlockDevices() asks for it and lets go of it at once. Nothing is recorded
 * - A chosen device that isn't connected is replaced by the default until it is back; the choice stays
 */

const media = () => navigator.mediaDevices;

let context = null;
let wanted = ""; // the chosen device
let current = ""; // the one it plays on
let queue = Promise.resolve();

/** False in browsers that can't switch, and on pages without https (localhost is fine). */
export function canChooseOutput() {
    return Boolean(media()?.enumerateDevices && window.AudioContext && "setSinkId" in AudioContext.prototype);
}

/** @returns {Promise<{ id: string, name: string }[] | null>} without the default; null while the browser hides them */
export async function listOutputDevices() {
    const all = (await media().enumerateDevices()).filter((device) => device.kind === "audiooutput");
    if (!all.some((device) => device.deviceId && device.label)) return all.length ? null : [];
    // "default" and "communications" are copies of other entries
    return all
        .filter(({ deviceId }) => deviceId && deviceId !== "default" && deviceId !== "communications")
        .map(({ deviceId, label }) => ({ id: deviceId, name: label.replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)$/i, "") })); // Chrome adds the USB ids
}

/** Asks for the permission that shows the devices. @returns {Promise<"ok" | "denied" | "failed">} failed: for example no microphone connected */
export async function unlockDevices() {
    try {
        const stream = await media().getUserMedia({ audio: true });
        for (const track of stream.getTracks()) track.stop();
        if (context) enqueue(onDevicesChanged); // a saved choice can be used now
        return "ok";
    } catch (error) {
        return error?.name === "NotAllowedError" || error?.name === "SecurityError" ? "denied" : "failed";
    }
}

async function switchOutput() {
    const id = wanted;
    if (id === current) return;
    try {
        await context.setSinkId(id);
        current = id;
    } catch (error) {
        if (id !== wanted) return; // another choice is next in the queue
        console.warn("[OutputDevice] Not available, playing on the default device:", error?.name);
        if (current === "") return;
        await context.setSinkId("").catch(() => {});
        current = "";
    }
}

async function onDevicesChanged() {
    if (!wanted) return;
    const found = (await listOutputDevices().catch(() => null))?.some(({ id }) => id === wanted);
    if (found) return switchOutput(); // plugged in again, or allowed again
    if (current === "") return;
    await context.setSinkId("").catch(() => {});
    current = "";
}

const enqueue = (work) => { queue = queue.then(work, work); return queue; }; // one switch at a time

/** @param {AudioContext} audioContext @param {string} id "" for the system's default */
export function setOutputDevice(audioContext, id = "") {
    if (!canChooseOutput()) return;
    if (!context) {
        context = audioContext;
        media().addEventListener("devicechange", () => enqueue(onDevicesChanged));
    }
    if (id === wanted) return;
    wanted = id;
    enqueue(switchOutput);
}
