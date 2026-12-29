/** AIGEN
 * prompt 1: share the timing of spoken lines between the cutscenes that play as text and the bosses' last words
 * prompt 2: a recorded line stays on screen as long as its recording (`seconds`)
 */
const PER_LETTER = 0.06;
const SHORTEST_LINE = 2;
export const LINE_GAP = 0.35;

/** Gives each { text, seconds? } its time on screen: { ...line, from, to } */
export function readingTimes(lines) {
    let at = LINE_GAP;
    return lines.map((line) => {
        const from = at;
        const to = from + (line.seconds ?? Math.max(SHORTEST_LINE, line.text.length * PER_LETTER)); // AIMOD
        at = to + LINE_GAP;
        return { ...line, from, to };
    });
}
