/** AIGEN
 * prompt: centralize graphics quality settings (pixel ratio cap, resolution scaling, shadow quality, and detail distance scale)
 */
import { game } from "../Game.js";

const DEFAULT_PIXEL_RATIO_CAP = 2;
const MIN_RESOLUTION = 0.5;
const MAX_RESOLUTION = 1.0;

export const SHADOW_LEVELS = Object.freeze(["high", "medium", "low", "off"]);
export const DETAIL_LEVELS = Object.freeze(["high", "medium", "low"]);
export const VOLUMETRIC_LEVELS = Object.freeze(["high", "low", "off"]); // AIGEN: prompt: volumetric light in the graphics settings
export const CONTACT_SHADOW_LEVELS = Object.freeze(["high", "low", "off"]); // AIGEN: prompt: contact shadows with their own setting
export const FPS_LIMITS = Object.freeze([30, 60, 90, 120, 144, 0]); // AIGEN: prompt: an FPS limiter in the settings; 0 is no limit

const DETAIL_SCALES = Object.freeze({
    high: 1,
    medium: 0.75,
    low: 0.5,
});

let pixelRatioCap = DEFAULT_PIXEL_RATIO_CAP;
let currentResolution = 1.0;
let currentShadowQuality = "high";
let currentDetailQuality = "high";
let currentVolumetric = "high"; // AIGEN
let currentContactShadows = "high"; // AIGEN

function clampResolution(value) {
    const num = Number(value);
    if (!Number.isFinite(num)) return 1.0;
    return Math.max(MIN_RESOLUTION, Math.min(MAX_RESOLUTION, Math.round(num * 10) / 10));
}

function normalizeLevel(value, allowed, fallback) {
    const key = typeof value === "string" ? value.toLowerCase() : "";
    return allowed.includes(key) ? key : fallback;
}

function syncRendererPixelRatio() {
    if (!game?.renderer) return;
    const dpr = window.devicePixelRatio || 1;
    const ratio = Math.min(dpr, pixelRatioCap) * currentResolution;
    game.renderer.setPixelRatio(ratio);
    if (game.Render?.setSize && game.settings) {
        game.Render.setSize(game.settings.width, game.settings.height);
    }
}

export function setPixelRatioCap(cap = DEFAULT_PIXEL_RATIO_CAP) {
    pixelRatioCap = Number.isFinite(cap) && cap > 0 ? cap : DEFAULT_PIXEL_RATIO_CAP;
    syncRendererPixelRatio();
}

export function applyGraphicsQuality(graphics = {}) {
    currentResolution = clampResolution(graphics.resolution ?? 1.0);
    currentShadowQuality = normalizeLevel(graphics.shadows, SHADOW_LEVELS, "high");
    currentDetailQuality = normalizeLevel(graphics.detail, DETAIL_LEVELS, "high");
    currentVolumetric = normalizeLevel(graphics.volumetric, VOLUMETRIC_LEVELS, "high"); // AIGEN
    currentContactShadows = normalizeLevel(graphics.contactShadows, CONTACT_SHADOW_LEVELS, "high"); // AIGEN
    if (game?.settings) game.settings.maxFps = FPS_LIMITS.includes(graphics.fpsLimit) ? graphics.fpsLimit : 60; // AIGEN: read by the engine's tick()
    syncRendererPixelRatio();
}

export function getShadowQuality() {
    return currentShadowQuality;
}

/** AIGEN
 * prompt: volumetric light in the graphics settings. It reads the shadow map, so without shadows it is off too
 */
export function getVolumetricQuality() {
    return currentShadowQuality === "off" ? "off" : currentVolumetric;
}

/** AIGEN
 * prompt: contact shadows with their own setting
 */
export function getContactShadowQuality() {
    return currentContactShadows;
}

export function getDetailScale() {
    return DETAIL_SCALES[currentDetailQuality] ?? 1;
}
