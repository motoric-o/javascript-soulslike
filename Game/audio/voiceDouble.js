/** AIGEN
 * prompt: give the First Remnant's voice lines a second, deeper voice under them, made in code
 * addDouble() returns a new buffer: the line, with a lower copy of itself quietly and a moment later underneath. The copy is as long as the line, so the two don't drift apart. The original stays as it is.
 * The copy is made by first shortening the sound without changing its pitch (overlapping pieces, each placed where it fits the one before), then playing that slower, back to the old length.
 */
const PIECE = 0.046; // seconds
const SEARCH = 0.01; // seconds a piece may move to fit

function shorten(input, factor, sampleRate) {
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
            const likeness = (start) => {
                let sum = 0;
                for (let i = 0; i < hop; i += 8) sum += (input[start + i] ?? 0) * (input[natural + i] ?? 0);
                return sum;
            };
            let best = from;
            let bestSum = -Infinity;
            const tryAt = (start) => {
                if (start < 0) return;
                const sum = likeness(start);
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

/**
 * @param {{ semitones?: number, delay?: number, level?: number }} options
 *   semitones: how much lower the copy is; delay: seconds it comes later; level: its loudness next to the line, in dB
 */
export function addDouble(context, buffer, { semitones = -3, delay = 0.03, level = -15 } = {}) {
    const { sampleRate, numberOfChannels, length } = buffer;
    const ratio = 2 ** (semitones / 12);
    const late = Math.round(delay * sampleRate);
    const gain = 10 ** (level / 20);
    const result = context.createBuffer(numberOfChannels, length + late, sampleRate);

    for (let c = 0; c < numberOfChannels; c++) {
        const dry = buffer.getChannelData(c);
        const short = shorten(dry, ratio, sampleRate);
        const mixed = result.getChannelData(c);
        mixed.set(dry);
        for (let i = 0; i < length; i++) {
            const x = i * ratio;
            const k = Math.floor(x);
            const low = short[k] + ((short[k + 1] ?? 0) - short[k]) * (x - k);
            mixed[i + late] += low * gain;
        }
    }
    return result;
}
