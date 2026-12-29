/** AIGEN
 * prompt 1: give the First Remnant's voice lines a second, deeper voice under them, made in code
 * prompt 2: make his own voice sound like he isn't human: many voices at once, and a whisper that follows his words
 * prompt 3: more voices, with a bigger difference in pitch
 * prompt 4: extreme differences in pitch: an octave below him and a fifth above
 * prompt 5: further apart, with small echoes
 * prompt 6: the delays halfway back, the pitches further apart again
 * Runs in a worker, so the game doesn't freeze while it works on the lines (used by voiceEffects.js).
 * Every added layer is as long as the line, so nothing drifts apart.
 */
const PIECE = 0.046; // seconds
const SEARCH = 0.01; // seconds a piece may move to fit
const BANDS = 16; // of the whisper, from LOWEST to HIGHEST Hz
const LOWEST = 300;
const HIGHEST = 7000;
const ECHO_AFTER = 0.17; // seconds between two echoes
const ECHOES = 3; // each 9 dB quieter than the one before

/** Changes the length of a sound without changing its pitch: overlapping pieces, each placed where it fits the one before */
function stretch(input, factor, sampleRate) {
    const size = Math.round(PIECE * sampleRate) & ~1;
    const hop = size / 2;
    const reach = Math.round(SEARCH * sampleRate);
    const output = new Float32Array(Math.ceil(input.length * factor) + size);
    const fade = Float32Array.from({ length: size }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size));

    let previous = 0; // where the last piece came from
    for (let at = 0, n = 0; at + size <= output.length; at += hop, n++) {
        let from = Math.round(at / factor);
        if (n > 0) {
            const natural = previous + hop; // what would follow the last piece without a jump
            let best = from;
            let bestSum = -Infinity;
            const tryAt = (start) => {
                if (start < 0) return;
                let sum = 0;
                for (let i = 0; i < hop; i += 8) sum += (input[start + i] ?? 0) * (input[natural + i] ?? 0);
                if (sum > bestSum) [best, bestSum] = [start, sum];
            };
            for (let shift = -reach; shift <= reach; shift += 4) tryAt(from + shift);
            for (let shift = -3, coarse = best; shift <= 3; shift++) tryAt(coarse + shift);
            from = best;
        }
        for (let i = 0; i < size; i++) output[at + i] += (input[from + i] ?? 0) * fade[i];
        previous = from;
    }
    return output;
}

/** The sound higher or lower, at the same length: stretched, then played faster or slower back to the old length */
function shift(input, semitones, sampleRate) {
    const ratio = 2 ** (semitones / 12);
    const stretched = stretch(input, ratio, sampleRate);
    const output = new Float32Array(input.length);
    for (let i = 0; i < output.length; i++) {
        const x = i * ratio;
        const k = Math.floor(x);
        const a = stretched[k] ?? 0;
        output[i] = a + ((stretched[k + 1] ?? 0) - a) * (x - k);
    }
    return output;
}

/** A band-pass filter over the whole sound */
function band(input, frequency, q, sampleRate) {
    const w = (2 * Math.PI * frequency) / sampleRate;
    const alpha = Math.sin(w) / (2 * q);
    const a0 = 1 + alpha;
    const b0 = alpha / a0;
    const a1 = (-2 * Math.cos(w)) / a0;
    const a2 = (1 - alpha) / a0;
    const output = new Float32Array(input.length);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < input.length; i++) {
        const x = input[i];
        const y = b0 * (x - x2) - a1 * y1 - a2 * y2;
        x2 = x1; x1 = x; y2 = y1; y1 = y;
        output[i] = y;
    }
    return output;
}

const rms = (samples) => Math.sqrt(samples.reduce((sum, v) => sum + v * v, 0) / samples.length);

/** The words without a voice: noise that gets, band by band, as loud as the line is at each moment. As loud as the line overall. */
function whisperOf(input, sampleRate) {
    const noise = Float32Array.from({ length: input.length }, () => Math.random() * 2 - 1);
    const output = new Float32Array(input.length);
    const smooth = Math.exp(-1 / (0.012 * sampleRate));
    const step = (HIGHEST / LOWEST) ** (1 / (BANDS - 1));
    for (let b = 0; b < BANDS; b++) {
        const frequency = LOWEST * step ** b;
        const voice = band(input, frequency, 4, sampleRate);
        const hiss = band(noise, frequency, 4, sampleRate);
        let loudness = 0;
        for (let i = 0; i < input.length; i++) {
            loudness = smooth * loudness + (1 - smooth) * Math.abs(voice[i]);
            output[i] += hiss[i] * loudness;
        }
    }
    const even = rms(input) / (rms(output) || 1);
    for (let i = 0; i < output.length; i++) output[i] *= even;
    return output;
}

/** The sound, followed by a few quieter repeats of itself; the first is `level` dB next to it */
function repeat(input, level, sampleRate) {
    const gap = Math.round(ECHO_AFTER * sampleRate);
    const output = new Float32Array(input.length + gap * ECHOES);
    output.set(input);
    for (let n = 1; n <= ECHOES; n++) {
        const gain = 10 ** ((level - 9 * (n - 1)) / 20);
        for (let i = 0; i < input.length; i++) output[i + gap * n] += input[i] * gain;
    }
    return output;
}

/**
 * Levels are in dB next to the line; a layer without one is left out.
 * level: the deeper copy (the King inside him), crowd: two copies a little higher and lower (many voices), deep: far below, high: far above, echo: the first repeat of everything, whisper: see whisperOf()
 */
export function mixVoice(dry, sampleRate, { level = null, crowd = null, deep = null, high = null, whisper = null, echo = null }) {
    const layers = [];
    const add = (db, delay, make) => {
        if (db !== null) layers.push({ samples: make(), late: Math.round(delay * sampleRate), gain: 10 ** (db / 20) });
    };
    add(level, 0.03, () => shift(dry, -3, sampleRate));
    add(crowd, 0.018, () => shift(dry, 0.35, sampleRate));
    add(crowd, 0.029, () => shift(dry, -0.45, sampleRate));
    add(deep, 0.052, () => shift(dry, -12, sampleRate));
    add(high, 0.035, () => shift(dry, 12, sampleRate));
    add(whisper, 0.012, () => whisperOf(dry, sampleRate));

    const mixed = new Float32Array(dry.length + Math.round(0.07 * sampleRate));
    mixed.set(dry);
    for (const { samples, late, gain } of layers) {
        for (let i = 0; i < samples.length; i++) mixed[i + late] += samples[i] * gain;
    }
    return echo === null ? mixed : repeat(mixed, echo, sampleRate);
}

if (typeof WorkerGlobalScope !== "undefined" && self instanceof WorkerGlobalScope) {
    self.onmessage = ({ data: { id, channels, sampleRate, options } }) => {
        const mixed = channels.map((channel) => mixVoice(channel, sampleRate, options));
        self.postMessage({ id, mixed }, mixed.map((channel) => channel.buffer));
    };
}
