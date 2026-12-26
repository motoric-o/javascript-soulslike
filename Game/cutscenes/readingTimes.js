/** AIGEN
 * prompt: share the timing of spoken lines between the cutscenes that play as text and the bosses' last words
 */
const PER_LETTER = 0.06;
const SHORTEST_LINE = 2;
export const LINE_GAP = 0.35;

/** Gives each { text } the time in seconds it needs to be read: { text, from, to } */
export function readingTimes(lines) {
    let at = LINE_GAP;
    return lines.map(({ text }) => {
        const from = at;
        const to = from + Math.max(SHORTEST_LINE, text.length * PER_LETTER);
        at = to + LINE_GAP;
        return { text, from, to };
    });
}
