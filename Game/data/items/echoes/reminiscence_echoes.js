/** AIGEN
 * prompt 1: the five Reminiscence Echoes: four scattered at -5% max HP each, Geron's at -20% and granted straight from his drops
 * prompt 2: Geron's costs 10% instead of 20%
 * prompt 3: name and describe the fourth echo, after the servants whose chapel holds it on the new map
 * Descriptions follow .agents/docs/narration.md. reminiscence_fourth keeps its id, because saved games use it.
 */
import ReminiscenceEcho from "../../../items/ReminiscenceEcho.js";

/** AIGEN
 * prompt: a poetic line on the screen every time an echo is released
 */
export const RELEASED_TEXT = "REMINISCENCE UNBOUND";

const ECHOES = {
    reminiscence_departed: {
        name: "Echo of the Departed",
        shortLabel: "EDP",
        description: "A stray recollection left in the forest by those who fled Mnelum.",
        releaseCost: 0.05,
    },
    reminiscence_abandoned: {
        name: "Echo of the Abandoned",
        shortLabel: "EAB",
        description: "The memory of a town that went on living after its people were gone.",
        releaseCost: 0.05,
    },
    reminiscence_unforgiven: {
        name: "Echo of the Unforgiven",
        shortLabel: "EUF",
        description: "Sealed away with the memories the kingdom could not bear to face.",
        releaseCost: 0.05,
    },
    reminiscence_fourth: {
        name: "Echo of the Faithful",
        shortLabel: "EFA",
        description: "The prayers of those who served the castle, still waiting for an answer.",
        releaseCost: 0.05,
    },
    reminiscence_geron: {
        name: "Geron's Reminiscence Echo",
        shortLabel: "GER",
        description: "The heaviest of Orin's ties to Mnelum: the man he once admired and followed.",
        releaseCost: 0.1,
        directDrop: true,
    },
};

/** id -> share of base max HP lost when released */
export const ECHO_RELEASE_COSTS = Object.freeze(
    Object.fromEntries(Object.entries(ECHOES).map(([id, data]) => [id, data.releaseCost]))
);

export const ECHO_FACTORIES = Object.fromEntries(
    Object.entries(ECHOES).map(([id, data]) => [id, () => new ReminiscenceEcho({ id, ...data })])
);
