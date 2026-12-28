/** AIGEN
 * prompt 1: main menu music that starts at its 4th second with a fade in
 * prompt 2: music for the end credits, one track for the true ending and one for the other two
 * It keeps playing while a scene loads, unlike the boss music.
 */
import MusicPlayer from "./MusicPlayer.js";

export const MUSIC_FADE = 4; // AIGEN: seconds; the birds of the true ending go down as slowly as its music comes in

const SCREEN_MUSIC = {
    mainMenu: { track: "Music/Main Menu/lasercheese_sorrowful_memory_01.ogg", from: 4, fadeIn: 4 },
    trueEnding: { track: "Music/End Credits/True/leberch-sad-emotional-509537.mp3", fadeIn: MUSIC_FADE, loop: false }, // ends by itself, together with the credits
    otherEndings: { track: "Music/End Credits/Bad or Neutral/lasercheese_ashen_echo_theme_01.ogg", fadeIn: 2 },
};

const music = new MusicPlayer({ volume: 0.6 });

/** AIGEN: load it early, so it starts at the right moment */
export function preloadScreenMusic(name) {
    MusicPlayer.preload([SCREEN_MUSIC[name].track]);
}

export function playScreenMusic(name) {
    const { track, ...options } = SCREEN_MUSIC[name];
    music.install();
    music.play(track, options);
}

export function fadeOutScreenMusic(seconds) {
    music.fadeOut(seconds);
}
