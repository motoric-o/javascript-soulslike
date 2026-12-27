/** AIGEN
 * prompt: print a report after every boss fight (result, time, hits, damage, biggest streak, flasks, boss health left, damage per move) to tune boss health and damage
 * - One row per boss form, because the King and the First Remnant have different targets
 * - Only time in the fight itself counts: not the intro, the change between forms, or cutscenes
 * - Only used on the dev server (see MainLoop.js). fightReport() in the console prints the last ten again
 */
import { game } from "../Game.js";
import { getPlayerLevel } from "../../data/progression.js";
import { STATES } from "../../entities/Character.js";

const STREAK_GAP = 2.2; // hits closer together than this are one streak
const KEEP = 10;
const FLASK = "eucalyptus_flask";

const reports = [];
let getPlayer = null;
let fight = null;

/** Safe to call for every scene; it listens only once. */
export function watchFights(playerGetter) {
    if (getPlayer) return;
    getPlayer = playerGetter;
    game.Event.on("boss:started", ({ encounter }) => begin(encounter));
    game.Event.on("boss:defeated", ({ encounter }) => end(encounter, "won"));
    game.Event.on("boss:reset", ({ encounter }) => end(encounter, fight?.died ? "died" : "left"));
    game.Event.on("player:damaged", onDamage);
    game.bindToUpdate(tick);
}

function begin(encounter) {
    const player = getPlayer();
    fight = {
        encounter,
        died: false,
        time: 0,
        flasks: player.inventory.getQuantity(FLASK),
        streak: 0,
        lastHit: -Infinity,
        forms: new Map(),
        moves: new Map(),
        level: getPlayerLevel(player.stats.levels),
        weapon: player.inventory.getEquipped("rightHand")?.getDisplayName() ?? "Unarmed",
        maxHealth: player.stats.maxHealth,
    };
}

function currentRow() {
    const { name } = fight.encounter.currentForm.config;
    if (!fight.forms.has(name)) {
        fight.forms.set(name, { seconds: 0, hits: 0, blocked: 0, damage: 0, "biggest streak": 0, flasks: 0, "boss HP left": "" });
    }
    return fight.forms.get(name);
}

// Every tick, because a reset has already healed the boss and the player when its event arrives
function tick(dt) {
    if (!fight || fight.died) return;
    const player = getPlayer();
    const form = fight.encounter.currentForm;
    if (!player?.model || !form || !fight.encounter.active) return;

    const row = currentRow();
    fight.time += dt;
    if (fight.encounter.state === "fighting") row.seconds += dt;
    row["boss HP left"] = `${Math.ceil(form.health)} / ${form.stats.maxHealth}`;

    const flasks = player.inventory.getQuantity(FLASK);
    if (flasks < fight.flasks) row.flasks += fight.flasks - flasks;
    fight.flasks = flasks;
    if (player.state === STATES.DEAD) fight.died = true;
}

function onDamage({ amount, moveId, blocked }) {
    if (!fight || fight.died) return;
    const row = currentRow();
    const key = `${fight.encounter.currentForm.config.name}: ${moveId ?? "other"}`;
    if (!fight.moves.has(key)) fight.moves.set(key, { hits: 0, blocked: 0, damage: 0 });
    for (const entry of [row, fight.moves.get(key)]) {
        entry[blocked ? "blocked" : "hits"] += 1;
        entry.damage += amount;
    }
    if (amount <= 0) return;
    fight.streak = fight.time - fight.lastHit < STREAK_GAP ? fight.streak + amount : amount;
    fight.lastHit = fight.time;
    row["biggest streak"] = Math.max(row["biggest streak"], fight.streak);
}

function end(encounter, result) {
    if (fight?.encounter !== encounter) return;
    const { forms, moves, level, weapon, maxHealth } = fight;
    for (const row of forms.values()) row.seconds = Math.round(row.seconds);
    if (result === "won" && forms.size) [...forms.values()].at(-1)["boss HP left"] = "0";
    const report = {
        title: `${encounter.def.name}: ${result} | level ${level}, ${maxHealth} HP, ${weapon}`,
        forms: Object.fromEntries(forms),
        moves: Object.fromEntries([...moves].sort(([, a], [, b]) => b.damage - a.damage)),
    };
    fight = null;
    reports.push(report);
    if (reports.length > KEEP) reports.shift();
    print(report);
}

function print({ title, forms, moves }) {
    console.log(`[Fight] ${title}`);
    console.table(forms);
    if (Object.keys(moves).length) console.table(moves);
}

export function printFightReports() {
    reports.forEach(print);
    return reports.length ? `fightReport: ${reports.length} fight(s), oldest first` : "fightReport: no boss fight has ended yet";
}
