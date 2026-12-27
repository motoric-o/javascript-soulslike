/** AIGEN
 * prompt: the torch and fountain loops fade out and then start again; make them loop without a gap
 * - Both files fade in at the start, and fade out into one or two seconds of silence at the end
 * - Returns a new buffer without those parts, whose end blends into its start. The original buffer stays as it is
 * - The blend keeps the loudness of noise even (fire, water). Music would need a straight fade
 */
const WINDOW = 0.05; // seconds per loudness reading
const QUIET = 0.45; // share of the usual loudness below which an end counts as faded
const FADE_MARGIN = 0.25; // seconds, for the part of a fade that is still above QUIET

export function makeSeamlessLoop(context, buffer, blend = 1.5) {
    const { sampleRate, numberOfChannels } = buffer;
    const samples = buffer.getChannelData(0);
    const size = Math.floor(WINDOW * sampleRate);
    const levels = [];
    for (let i = 0; i + size <= samples.length; i += size) {
        let sum = 0;
        for (let k = i; k < i + size; k++) sum += samples[k] * samples[k];
        levels.push(Math.sqrt(sum / size));
    }
    const usual = [...levels].sort((a, b) => a - b)[Math.floor(levels.length / 2)];
    const isLoud = (level) => level >= usual * QUIET;
    const margin = Math.floor(FADE_MARGIN * sampleRate);
    const start = levels.findIndex(isLoud) * size + margin;
    const end = (levels.findLastIndex(isLoud) + 1) * size - margin;
    const overlap = Math.floor(blend * sampleRate);
    const length = end - start - overlap;
    if (!(usual > 0) || length <= overlap) return buffer; // silent or too short to blend

    const loop = context.createBuffer(numberOfChannels, length, sampleRate);
    for (let c = 0; c < numberOfChannels; c++) {
        const from = buffer.getChannelData(c);
        const to = loop.getChannelData(c);
        to.set(from.subarray(start, start + length));
        // what follows the loop's last sample fades out over its first ones
        for (let i = 0; i < overlap; i++) {
            const angle = (i / overlap) * Math.PI / 2;
            to[i] = from[start + i] * Math.sin(angle) + from[start + length + i] * Math.cos(angle);
        }
    }
    return loop;
}
