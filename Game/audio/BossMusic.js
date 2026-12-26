/** AIGEN
 * prompt: boss fight music, driven by the boss events
 * - boss:started plays the fight track of the boss's current form, fading in
 * - boss:phase swaps to the phase's track if it has one; boss:formChanged swaps to the next form's track
 * - boss:defeated and boss:reset (the player died or left) fade the music out
 * - cutscene:started for remnant_intro plays the King's transformation track; cutscene:ended stops it
 * - Tracks come from Game/data/bossMusic.js; the volume follows the Master and BGM settings every frame
 */
import * as THREE from "three";
import { game } from "../scripts/Game.js";
import { BOSS_MUSIC, TRANSFORMATION_MUSIC } from "../data/bossMusic.js";

const ROOT = "/sounds/";
const VOLUME = 0.55;
const FADE_IN = 1.5; // seconds
const FADE_OUT = 2.0;

let installed = false;
const playing = []; // { sound, level, target, speed, url }

function channelVolume() {
    return game.Audio?.getChannelVolume?.("bgm") ?? 1;
}

function fadeOutAll(seconds = FADE_OUT) {
    for (const track of playing) {
        track.target = 0;
        track.speed = 1 / Math.max(seconds, 0.05);
    }
}

function play(path, { loop = true, rate = 1, fadeIn = FADE_IN } = {}) {
    const audio = game.Audio;
    if (!audio?.listener || !path) return;
    const url = ROOT + path;
    const current = playing.find((t) => t.url === url && t.target > 0);
    if (current) return; // already the track in use
    fadeOutAll(fadeIn);

    const sound = new THREE.Audio(audio.listener);
    const track = { sound, level: 0, target: 1, speed: 1 / Math.max(fadeIn, 0.05), url };
    playing.push(track);
    audio.loadBuffer(url)
        .then((buffer) => {
            if (track.target <= 0 && track.level <= 0) return;
            sound.setBuffer(buffer);
            sound.setLoop(loop);
            sound.setPlaybackRate(rate);
            sound.setVolume(0);
            if (audio.listener.context.state === "running") sound.play();
            else track.waiting = true;
        })
        .catch((err) => console.warn(`[BossMusic] Could not load ${url}`, err));
}

function update(dt) {
    const step = Math.min(dt ?? 0.016, 0.1); // the engine passes its tick length
    const running = game.Audio?.listener?.context.state === "running";
    for (let i = playing.length - 1; i >= 0; i--) {
        const track = playing[i];
        if (track.waiting && running && track.sound.buffer) {
            track.waiting = false;
            track.sound.play();
        }
        track.level += THREE.MathUtils.clamp(track.target - track.level, -track.speed * step, track.speed * step);
        if (track.sound.buffer) track.sound.setVolume(track.level * VOLUME * channelVolume());
        const ended = track.sound.buffer && !track.sound.loop && !track.sound.isPlaying && !track.waiting && track.level > 0;
        if ((track.target <= 0 && track.level <= 0.001) || ended) {
            try { if (track.sound.isPlaying) track.sound.stop(); } catch { }
            try { track.sound.disconnect(); } catch { }
            playing.splice(i, 1);
        }
    }
}

function formMusic(encounter) {
    const byForm = BOSS_MUSIC[encounter?.id];
    return byForm?.[encounter?.currentForm?.config?.id];
}

/** Stop every boss track now, for example when the scene changes. */
export function stopBossMusic() {
    for (const track of playing) {
        try { if (track.sound.isPlaying) track.sound.stop(); } catch { }
        try { track.sound.disconnect(); } catch { }
    }
    playing.length = 0;
}

/** Start listening to the boss and cutscene events. Safe to call more than once. */
/** AIGEN: every boss track, loaded once ahead of the fight */
function preloadTracks() {
    const urls = new Set([TRANSFORMATION_MUSIC.track]);
    for (const forms of Object.values(BOSS_MUSIC)) {
        for (const music of Object.values(forms)) {
            urls.add(music.track);
            for (const track of Object.values(music.phases ?? {})) urls.add(track);
        }
    }
    for (const url of urls) game.Audio.loadBuffer(ROOT + url).catch(() => { });
}

export function installBossMusic() {
    if (installed || !game?.Event) return;
    installed = true;
    const events = game.Event;
    preloadTracks(); // AIGEN: load the files now, so the music starts right when the fight does

    events.on("boss:started", ({ encounter }) => {
        const music = formMusic(encounter);
        if (music) play(music.track, { rate: music.rate });
    });
    events.on("boss:phase", ({ encounter, phase }) => {
        const music = formMusic(encounter);
        const track = music?.phases?.[phase];
        if (track) play(track, { rate: music.rate });
    });
    events.on("boss:formChanged", ({ encounter }) => {
        const music = formMusic(encounter);
        if (music) play(music.track, { rate: music.rate, fadeIn: 2.5 });
    });
    events.on("boss:intermission", () => fadeOutAll(1.2));
    events.on("boss:defeated", () => fadeOutAll(2.5));
    events.on("boss:reset", () => fadeOutAll(1.0));
    events.on("cutscene:started", ({ id }) => {
        if (id === TRANSFORMATION_MUSIC.cutscene) play(TRANSFORMATION_MUSIC.track, { loop: false, fadeIn: 0.4 });
    });
    events.on("cutscene:ended", ({ id }) => {
        if (id !== TRANSFORMATION_MUSIC.cutscene) return;
        // only the transformation track: the First Remnant's music may already have started on boss:formChanged
        for (const track of playing) {
            if (track.url !== ROOT + TRANSFORMATION_MUSIC.track) continue;
            track.target = 0;
            track.speed = 1;
        }
    });

    game.bindToUpdate(update);
}
