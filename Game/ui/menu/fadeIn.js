/** AIGEN
 * prompt: the level-up and upgrade menus fade in visibly after the dialogue
 * Not a CSS animation: that one follows the clock, so a slow frame while the menu opens skipped most of it.
 */
const LONGEST_STEP = 0.05; // seconds one frame may add, however long it took
const running = new WeakMap(); // element -> frame request

/** Fades an element in from nothing. Calling it again starts over. */
export function fadeIn(el, seconds) {
    cancelAnimationFrame(running.get(el));
    let time = 0;
    let last = null;
    el.style.opacity = "0";
    const step = (now) => {
        if (last !== null) time += Math.min(LONGEST_STEP, (now - last) / 1000);
        last = now;
        const t = Math.min(1, time / seconds);
        el.style.opacity = String(t * t * (3 - 2 * t));
        if (t < 1) running.set(el, requestAnimationFrame(step));
        else el.style.opacity = "";
    };
    running.set(el, requestAnimationFrame(step));
}
