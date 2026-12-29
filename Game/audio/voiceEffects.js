/** AIGEN
 * prompt: effects that make the First Remnant's voice not sound human
 * - addVoices(): the layers under a line (see voiceWorker.js), worked out in a worker
 * - makeSwell(): a reverse reverb, which rises into a line before he speaks
 * - addHelmet(): the voice of someone inside a helmet (prompt 2: make Orin sound like he wears one)
 * - pressVoice(): a quiet recording as loud as it can be without distorting
 * All return a new buffer; the original stays as it is.
 */
import { makeImpulse } from "./reverb.js";

let worker = null;
let nextId = 0;
const waiting = new Map();

function startWorker() {
    worker = new Worker(new URL("./voiceWorker.js", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }) => {
        waiting.get(data.id)?.resolve(data.mixed);
        waiting.delete(data.id);
    };
    worker.onerror = (error) => {
        for (const { reject } of waiting.values()) reject(error);
        waiting.clear();
    };
}

/** @param {{ level?: number, crowd?: number, deep?: number, high?: number, echo?: number, whisper?: number }} options see mixVoice() */
export async function addVoices(context, buffer, options) {
    if (!worker) startWorker();
    const channels = Array.from({ length: buffer.numberOfChannels }, (_, c) => buffer.getChannelData(c).slice());
    const id = nextId++;
    const mixed = await new Promise((resolve, reject) => {
        waiting.set(id, { resolve, reject });
        worker.postMessage({ id, channels, sampleRate: buffer.sampleRate, options }, channels.map((channel) => channel.buffer));
    });
    const result = context.createBuffer(mixed.length, mixed[0].length, buffer.sampleRate);
    mixed.forEach((channel, c) => result.copyToChannel(channel, c));
    return result;
}

const loudness = (samples) => Math.sqrt(samples.reduce((sum, v) => sum + v * v, 0) / samples.length);

/** `seconds` long, made from the first words of the line: their echo, played backwards, so it ends where they begin */
export async function makeSwell(buffer, seconds) {
    const { sampleRate } = buffer;
    const line = buffer.getChannelData(0);
    let peak = 0;
    for (const v of line) peak = Math.max(peak, Math.abs(v));
    const onset = Math.max(0, line.findIndex((v) => Math.abs(v) > peak * 0.08));
    const words = line.slice(onset, onset + Math.round(0.8 * sampleRate)).reverse();

    const length = Math.round(seconds * sampleRate);
    const context = new OfflineAudioContext(1, words.length + length, sampleRate);
    const source = context.createBufferSource();
    source.buffer = context.createBuffer(1, context.length, sampleRate); // with silence after the words, so the tail isn't cut off
    source.buffer.copyToChannel(words, 0);
    const hall = context.createConvolver();
    hall.buffer = makeImpulse(context, seconds * 2);
    source.connect(hall).connect(context.destination);
    source.start();
    const tail = (await context.startRendering()).getChannelData(0).slice(words.length).reverse();

    const even = (loudness(words) * 0.4) / (loudness(tail) || 1); // about 8 dB under the voice
    const soft = Math.round(0.05 * sampleRate);
    for (let i = 0; i < tail.length; i++) tail[i] *= even * Math.min(1, i / (length * 0.4), (tail.length - i) / soft);
    const swell = new AudioBuffer({ length: tail.length, numberOfChannels: 1, sampleRate });
    swell.copyToChannel(tail, 0);
    return swell;
}

const HELMET_AMOUNT = 0.75; // AIGEN: how much of the helmet is heard; the rest is the clean line
const RING = { delay: 0.0031, feedback: 0.5, level: 0.45 }; // AIGEN: the sound going round inside; the delay sets its hollow note
// AIGEN: how long the sound takes off the inside of the helmet (seconds), and how loud it comes back
const BOUNCES = [[0.0012, 0.4], [0.0027, -0.28], [0.0043, 0.18]];

/** AIGEN
 * prompt 1: make Orin sound like he wears a helmet
 * prompt 2: less muffled, more hollow and resonating, at 75% strength
 * prompt 3: the voices lost their bass
 * Slightly softer highs, a hollow ring around 700 Hz, short bounces off the metal and a sound that goes round inside. As loud as the line was.
 */
export async function addHelmet(buffer) {
    const { numberOfChannels, sampleRate, length } = buffer;
    const context = new OfflineAudioContext(numberOfChannels, length + Math.round(0.08 * sampleRate), sampleRate);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = (type, frequency, q, gain = 0) => new BiquadFilterNode(context, { type, frequency, Q: q, gain });
    const tone = [filter("lowshelf", 250, 0, 5), filter("lowpass", 6000, 0.7), filter("peaking", 700, 2.5, 8), filter("peaking", 2100, 3, 3)];
    const shell = tone.reduce((from, to) => from.connect(to), source);
    const inside = new GainNode(context, { gain: HELMET_AMOUNT }); // AIMOD
    inside.connect(context.destination);
    source.connect(new GainNode(context, { gain: 1 - HELMET_AMOUNT })).connect(context.destination); // AIGEN
    shell.connect(inside);
    const ring = new DelayNode(context, { delayTime: RING.delay }); // AIGEN
    shell.connect(ring).connect(new GainNode(context, { gain: RING.feedback })).connect(ring);
    ring.connect(new GainNode(context, { gain: RING.level })).connect(inside);
    for (const [seconds, level] of BOUNCES) {
        const delay = new DelayNode(context, { delayTime: seconds });
        shell.connect(delay).connect(new GainNode(context, { gain: level })).connect(inside);
    }
    source.start();
    const result = await context.startRendering();

    const even = loudness(buffer.getChannelData(0)) / (loudness(result.getChannelData(0).subarray(0, length)) || 1);
    for (let c = 0; c < numberOfChannels; c++) {
        const samples = result.getChannelData(c);
        for (let i = 0; i < samples.length; i++) samples[i] *= even;
    }
    return result;
}

/** AIGEN
 * prompt: Geron's death voice is still barely heard; make it louder
 * More volume alone would distort: the recording is a few short peaks with almost nothing between them. This raises the quiet parts up to the peaks and rounds the peaks off.
 */
export function pressVoice(buffer) {
    const { numberOfChannels, sampleRate, length } = buffer;
    const LEVEL = 0.8; // where the voice is held
    const MOST = 25; // the largest gain, so silence stays silent
    const attack = Math.exp(-1 / (sampleRate * 0.003));
    const release = Math.exp(-1 / (sampleRate * 0.08));
    const ahead = Math.round(sampleRate * 0.004); // looks ahead, so a sudden shout is caught in time
    const result = new AudioBuffer({ length, numberOfChannels, sampleRate });
    for (let c = 0; c < numberOfChannels; c++) {
        const from = buffer.getChannelData(c);
        const to = result.getChannelData(c);
        let loud = 0;
        for (let i = 0; i < length; i++) {
            const next = Math.abs(from[Math.min(length - 1, i + ahead)]);
            const slow = next > loud ? attack : release;
            loud = slow * loud + (1 - slow) * next;
            to[i] = Math.tanh(from[i] * Math.min(MOST, LEVEL / (loud + 1e-6)));
        }
    }
    return result;
}
