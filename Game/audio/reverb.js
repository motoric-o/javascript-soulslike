/** AIGEN
 * prompt 1: give the boss victory sound a reverb, so it sounds longer
 * prompt 2: the sound was cut off early; let it finish by itself
 * Returns a new buffer with the reverb's tail added after the sound, so it plays like any other file. The original stays as it is.
 * @param {{ seconds?: number, wet?: number, preDelay?: number }} options
 *   seconds: until the tail is 60 dB quieter, so about half of it can be heard; wet: its loudness next to the dry sound; preDelay: seconds before it starts
 */
const DARKEN = 2200; // Hz; a large hall swallows the high tones

export async function addReverb(buffer, { seconds = 4, wet = 0.8, preDelay = 0.03 } = {}) {
    const { sampleRate } = buffer;
    const context = new OfflineAudioContext(2, Math.ceil((buffer.duration + preDelay + seconds) * sampleRate), sampleRate);

    const source = context.createBufferSource();
    // The sound plus silence up to the end: once its source stops, the browser stops working out the tail and cuts it off
    source.buffer = context.createBuffer(buffer.numberOfChannels, context.length, sampleRate);
    for (let c = 0; c < buffer.numberOfChannels; c++) source.buffer.copyToChannel(buffer.getChannelData(c), c);
    const hall = context.createConvolver(); // evens out the impulse's loudness by itself
    hall.buffer = makeImpulse(context, seconds);
    const tone = context.createBiquadFilter();
    tone.type = "lowpass";
    tone.frequency.value = DARKEN;
    const delay = context.createDelay(1);
    delay.delayTime.value = preDelay;
    const level = context.createGain();
    level.gain.value = wet;
    source.connect(context.destination);
    source.connect(delay).connect(hall).connect(tone).connect(level).connect(context.destination);
    source.start();
    return context.startRendering();
}

/** AIGEN
 * prompt: every sound made in the Lower Kingdom has a reverb (moved out of addReverb(), so AreaReverb.js uses it too)
 * Noise that dies away by 60 dB sounds like a hall. Left and right differ, which makes it wide.
 */
export function makeImpulse(context, seconds) {
    const { sampleRate } = context;
    const impulse = context.createBuffer(2, Math.ceil(seconds * sampleRate), sampleRate);
    for (let c = 0; c < 2; c++) {
        const samples = impulse.getChannelData(c);
        for (let i = 0; i < samples.length; i++) samples[i] = (Math.random() * 2 - 1) * 10 ** (-3 * i / samples.length);
    }
    return impulse;
}
