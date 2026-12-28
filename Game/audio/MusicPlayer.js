/** AIGEN
 * prompt 1: boss fight music that fades in and out and follows the volume settings (moved here from BossMusic.js)
 * prompt 2: play an intro that blends into its loop, and start a track from a later second, so the menu and the credits can use it too
 * - One track at a time per player: play() fades the others out
 * - The fade-in waits until the file is loaded and the browser allows sound
 * - With an intro, both files are scheduled on the audio clock, so a slow frame or a hidden tab can't shift the blend.
 *   The intro has to end with the same music as the loop: the loop's last seconds run under the intro's, then it starts over
 */
import * as THREE from "three";
import { game } from "../scripts/Game.js";

const ROOT = "/sounds/";
const BLEND = 2; // seconds
const LONGEST_STEP = 0.1;

export default class MusicPlayer {
    constructor({ volume = 0.55 } = {}) {
        this.volume = volume;
        this.tracks = []; // { path, sounds, level, target, speed, started }
        this._update = (dt) => this.update(dt);
    }

    /** Call once the game exists. Safe to call more than once. */
    install() {
        if (!game.stepped.includes(this._update)) game.bindToUpdate(this._update);
    }

    static preload(paths) {
        for (const path of paths) if (path) game.Audio.loadBuffer(ROOT + path).catch(() => { });
    }

    /**
     * @param {string} path Under public/sounds/
     * @param {{ intro?: string, from?: number, loop?: boolean, rate?: number, fadeIn?: number }} options
     *   from: the second it starts at; a loop still repeats the whole file
     */
    play(path, { intro = null, from = 0, loop = true, rate = 1, fadeIn = 1.5 } = {}) {
        const audio = game.Audio;
        if (!audio?.listener || !path) return;
        if (this.tracks.some((t) => t.path === path && t.target > 0)) return; // already the track in use
        this.fadeOut(fadeIn);

        const track = { path, sounds: [], level: 0, target: 1, speed: 1 / Math.max(fadeIn, 0.05), started: false };
        this.tracks.push(track);
        Promise.all([path, intro].filter(Boolean).map((file) => audio.loadBuffer(ROOT + file)))
            .then(([main, lead]) => {
                if (!this.tracks.includes(track)) return; // stopped while it was loading
                const make = (buffer, loops) => {
                    const sound = new THREE.Audio(audio.listener);
                    sound.setBuffer(buffer);
                    sound.setLoop(loops);
                    sound.setPlaybackRate(rate);
                    sound.gain.gain.value = 0; // AIGEN: prompt: a short leak when the credits begin; setVolume(0) takes about 30 ms to get there, so the start was heard at full volume
                    track.sounds.push(sound);
                    return sound;
                };
                const body = make(main, loop);
                body.offset = from;
                track.start = lead ? () => blendIntoLoop(make(lead, false), body, rate) : () => body.play();
            })
            .catch((err) => {
                console.warn(`[Music] Could not play ${path}`, err);
                this._remove(track);
            });
    }

    fadeOut(seconds = 2, path = null) {
        for (const track of this.tracks) {
            if (path && track.path !== path) continue;
            track.target = 0;
            track.speed = 1 / Math.max(seconds, 0.05);
        }
    }

    /** Silence now, for example when the scene changes. */
    stop() {
        for (const track of [...this.tracks]) this._remove(track);
    }

    update(dt) {
        const step = Math.min(dt ?? 0.016, LONGEST_STEP);
        const running = game.Audio.listener.context.state === "running";
        const channel = game.Audio.getChannelVolume("bgm");
        for (const track of [...this.tracks]) {
            if (!track.started) {
                if (track.target <= 0) this._remove(track);
                if (track.target <= 0 || !track.start || !running) continue;
                track.started = true;
                track.start();
            }
            track.level += THREE.MathUtils.clamp(track.target - track.level, -track.speed * step, track.speed * step);
            for (const sound of track.sounds) sound.setVolume(track.level * this.volume * channel);
            const ended = !track.sounds.some((sound) => sound.isPlaying);
            if (ended || (track.target <= 0 && track.level <= 0.001)) this._remove(track);
        }
    }

    _remove(track) {
        const i = this.tracks.indexOf(track);
        if (i !== -1) this.tracks.splice(i, 1);
        for (const sound of track.sounds) {
            try { if (sound.isPlaying) sound.stop(); } catch { }
            try { sound.disconnect(); } catch { }
        }
    }
}

/** Both play the same notes during the blend, so a straight fade keeps the volume even. */
function blendIntoLoop(intro, body, rate) {
    const { context } = intro;
    const seconds = Math.min(BLEND, intro.buffer.duration, body.buffer.duration);
    const end = intro.buffer.duration / rate;
    const start = end - seconds / rate;
    const now = context.currentTime;
    const fade = (sound, from, to) => {
        const gain = context.createGain();
        gain.gain.setValueAtTime(from, now);
        gain.gain.setValueAtTime(from, now + start);
        gain.gain.linearRampToValueAtTime(to, now + end);
        sound.setFilter(gain);
    };
    fade(intro, 1, 0);
    fade(body, 0, 1);
    body.offset = body.buffer.duration - seconds;
    intro.play();
    body.play(start);
}
