/** AIGEN
 * prompt 1: boss fight music, driven by the boss events
 * - boss:started plays the fight track of the boss's current form, fading in
 * - boss:phase swaps to the phase's track if it has one; boss:formChanged swaps to the next form's track
 * - boss:defeated and boss:reset (the player died or left) fade the music out
 * - cutscene:started for remnant_intro plays the King's transformation track; cutscene:ended stops it
 * - Tracks come from Game/data/bossMusic.js; the volume follows the Master and BGM settings every frame
 * prompt 2: the King's track has an intro that blends into a loop
 * - The playing itself is in MusicPlayer.js
 * prompt 3: the transformation track loops, because the voice lines made the cutscene longer than the track
 * - Only the first track of each boss is loaded early; the rest of a fight loads when it starts, because decoded music takes a lot of memory
 */
import { game } from "../scripts/Game.js";
import { BOSS_MUSIC, TRANSFORMATION_MUSIC } from "../data/bossMusic.js";
import MusicPlayer from "./MusicPlayer.js";

const music = new MusicPlayer({ volume: 0.55 });
let installed = false;

function formMusic(encounter) {
    return BOSS_MUSIC[encounter?.id]?.[encounter?.currentForm?.config?.id];
}

function playForm(encounter, fadeIn) {
    const form = formMusic(encounter);
    if (form) music.play(form.track, { intro: form.intro, rate: form.rate, fadeIn });
}

/** Stop every boss track now, for example when the scene changes. */
export function stopBossMusic() {
    music.stop();
}

/** AIGEN: prompt: when the cutscene blacks out, everything is muted except his voice */
export function fadeOutBossMusic(seconds) {
    music.fadeOut(seconds);
}

/** Start listening to the boss and cutscene events. Safe to call more than once. */
export function installBossMusic() {
    if (installed || !game?.Event) return;
    installed = true;
    const events = game.Event;
    music.install();
    // the first form's track, so the music starts right when the fight does
    for (const forms of Object.values(BOSS_MUSIC)) {
        const first = Object.values(forms)[0];
        MusicPlayer.preload([first?.intro, first?.track]);
    }
    MusicPlayer.preload([TRANSFORMATION_MUSIC.track]);

    events.on("boss:started", ({ encounter }) => {
        playForm(encounter);
        for (const form of Object.values(BOSS_MUSIC[encounter?.id] ?? {})) {
            MusicPlayer.preload([form.intro, form.track, ...Object.values(form.phases ?? {})]);
        }
    });
    events.on("boss:phase", ({ encounter, phase }) => {
        const form = formMusic(encounter);
        const track = form?.phases?.[phase];
        if (track) music.play(track, { rate: form.rate });
    });
    events.on("boss:formChanged", ({ encounter }) => playForm(encounter, 2.5));
    events.on("boss:intermission", () => music.fadeOut(1.2));
    events.on("boss:defeated", () => music.fadeOut(2.5));
    events.on("boss:reset", () => music.fadeOut(1.0));
    events.on("cutscene:started", ({ id }) => {
        if (id === TRANSFORMATION_MUSIC.cutscene) music.play(TRANSFORMATION_MUSIC.track, { fadeIn: 0.4 });
    });
    events.on("cutscene:ended", ({ id }) => {
        // only the transformation track: the First Remnant's music may already have started on boss:formChanged
        if (id === TRANSFORMATION_MUSIC.cutscene) music.fadeOut(1, TRANSFORMATION_MUSIC.track);
    });
}
