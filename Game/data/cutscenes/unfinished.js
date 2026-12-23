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
    geron_intro: {
        lines: spoken(
            "Well, look who has returned.",
            "I thought the kingdom had seen the last of you.",
            "Stand aside, Geron.",
            "Still the same, I see.",
            "Always believing yourself to be in the right.",
            "Move.",
            "I have no intention of fighting you.",
            "Then you should have stayed away."
        ),
    },
    ending_verdant: {
        endsBlack: true,
        lines: spoken(
            "Was I truly wrong... to wish that someone would remember?",
            "No. But it's okay.",
            "And I forgive you."
        ),
    },
    ending_ashen: {
        endsBlack: true,
        lines: spoken(
            "And what of me?",
            "After all that I have carried... will you simply let me disappear?",
            "I cannot carry you forever.",
            "But that does not mean you never mattered."
        ),
    },
    ending_enduring_kingdom: {
        endsBlack: true,
        lines: spoken(
            "Then you would preserve it?",
            "Even knowing what it has become?",
            "Even knowing what it has done to us?",
            "I will not let it all be lost.",
            "Their Memories... their suffering... everything that brought us here.",
            "Then perhaps... you understand me after all.",
            "I will carry it all."
        ),
    },
};
