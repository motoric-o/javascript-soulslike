/** AIGEN
 * prompt: play the credits track of the ending that was reached, fading in and out
 */
import * as THREE from "three";
import { game } from "../scripts/Game.js";

const ROOT = "/sounds/Music/End Credits/";
const VOLUME = 0.55;
const FADE = 2; // seconds

/** @returns a function that fades the music out and stops it */
export function playCreditsMusic(file) {
    const { listener } = game.Audio;
    const sound = new THREE.Audio(listener);
    let stopped = false;
    const fadeTo = (volume) => {
        const { gain } = sound.gain;
        const now = listener.context.currentTime;
        gain.cancelScheduledValues(now);
        gain.setValueAtTime(gain.value, now);
        gain.linearRampToValueAtTime(volume, now + FADE);
    };

    game.Audio.loadBuffer(ROOT + file).then((buffer) => {
        if (stopped) return;
        sound.setBuffer(buffer);
        sound.setLoop(true);
        sound.gain.gain.value = 0;
        sound.play();
        fadeTo(VOLUME * game.Audio.getChannelVolume("bgm"));
    }).catch((err) => console.warn(`[CreditsMusic] can't play ${file}:`, err));

    return () => {
        if (stopped) return;
        stopped = true;
        if (!sound.isPlaying) return;
        fadeTo(0);
        setTimeout(() => {
            sound.stop();
            sound.disconnect();
        }, FADE * 1000);
    };
}
