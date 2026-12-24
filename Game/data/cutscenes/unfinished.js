/** AIGEN
 * prompt: the cutscenes without shots in the game yet; they play as a short fade with their lines as text
 * Give one its own file with a folder, actors and frames once it is exported, as in king_intro.js.
 */
const spoken = (...texts) => texts.map((text) => ({ text }));

export const UNFINISHED = {
    prologue: {
        lines: spoken(
            "In this world, thoughts could take form.",
            "They were called Memories.",
            "The kingdom of Mnelum kept them all, and from them came its king.",
            "But people kept their hatred too. Their grief. Their vengeance.",
            "One guard spoke against it, and was cast out.",
            "Now he returns."
        ),
    },
};
