/** AIGEN
 * prompt: a list of every cutscene by name, so any of them can be played with playCutscene("name"), also the ones that aren't made yet
 * - lines: { text } for a cutscene without shots, or { text, from, to } in Blender frames
 * - endsBlack: the screen stays black afterwards, because an ending screen or the credits follow
 */
import endingAshen from "./ending_ashen.js";
import endingEnduringKingdom from "./ending_enduring_kingdom.js";
import endingVerdant from "./ending_verdant.js";
import geronIntro from "./geron_intro.js";
import kingIntro from "./king_intro.js";
import remnantIntro from "./remnant_intro.js";
import { UNFINISHED } from "./unfinished.js";

export const CUTSCENES = Object.freeze({
    ...UNFINISHED,
    geron_intro: geronIntro,
    king_intro: kingIntro,
    remnant_intro: remnantIntro,
    ending_verdant: endingVerdant,
    ending_ashen: endingAshen,
    ending_enduring_kingdom: endingEnduringKingdom,
});
