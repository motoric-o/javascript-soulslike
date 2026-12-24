/** AIGEN
 * prompt 1: read the camera, cuts and character positions exported from Blender, and give their values for any moment
 * prompt 2: no twitch when the camera or a character jumps inside a shot, like the King's intro at frame 34
 * prompt 3: no twitch at the cuts: a clip keeps Blender's own times, so frame 1 is at 1/30 s and not at 0
 * The files come from tools/blender/export_cutscene.py: 7 numbers per frame, position x y z and rotation x y z w.
 */
import * as THREE from "three";
import { game } from "../scripts/Game.js";

const JUMP_DISTANCE = 1; // metres in one frame: a cut or a teleport, never a movement (the fastest camera does 0.23)
const JUMP_TURN = Math.cos(THREE.MathUtils.degToRad(40) / 2); // the same for a turn of 40 degrees

const _q = new THREE.Quaternion();
const cache = new Map();

export default class Shots {
    constructor(data) {
        this.data = data;
        this.duration = (data.end - data.start) / data.fps;
        this._cuts = new Set(data.shots.map((shot) => shot.frame));
    }

    /** The shot file, one clip per character, and the props (AIMOD: like the glowing eyes of an ending). Loaded once, then kept. */
    static load(folder, actorNames, propNames = []) {
        if (!cache.has(folder)) {
            const loading = Promise.all([
                fetch(`${folder}/shots.json`).then((response) => response.json()),
                Promise.all(actorNames.map((name) => game.Assets.getAnimations(`${folder}/${name}.glb`))),
                Promise.all(propNames.map((name) => game.Assets.instantiate(`${folder}/${name}.glb`))),
            ]).then(([data, clips, props]) => ({
                shots: new Shots(data),
                clips: Object.fromEntries(actorNames.map((name, i) => [name, clips[i][0]])),
                props: Object.fromEntries(propNames.map((name, i) => [name, props[i]])),
            }));
            loading.catch(() => cache.delete(folder)); // a failed load may be tried again
            cache.set(folder, loading);
        }
        return cache.get(folder);
    }

    /** The exact place between two exported frames. Never between two shots: the last frame of a shot is held instead. */
    at(seconds) {
        const { fps, start, end } = this.data;
        const frame = THREE.MathUtils.clamp(start + seconds * fps, start, end);
        const index = Math.floor(frame) - start;
        const blend = this._cuts.has(index + 1 + start) || index + start >= end ? 0 : frame - Math.floor(frame);
        const shown = index + start;
        const shot = this.data.shots.findLast((each) => each.frame <= shown);
        return { frame, index, blend, shot, clipTime: (start + index + blend) / fps };
    }

    /** The first and last moment of every shot, in seconds. */
    edges() {
        const { fps, start, end, shots } = this.data;
        return shots.flatMap(({ frame }, i) => [frame, (shots[i + 1]?.frame ?? end + 1) - 1]).map((frame) => (frame - start) / fps);
    }

    /** True if a track is somewhere else entirely on the next frame. */
    jumpsAfter(values, index) {
        const a = index * 7;
        const b = a + 7;
        if (index < 0 || b >= values.length) return false;
        const moved = Math.hypot(values[b] - values[a], values[b + 1] - values[a + 1], values[b + 2] - values[a + 2]);
        const turned = Math.abs(values[a + 3] * values[b + 3] + values[a + 4] * values[b + 4] + values[a + 5] * values[b + 5] + values[a + 6] * values[b + 6]);
        return moved > JUMP_DISTANCE || turned < JUMP_TURN;
    }

    /** The same moment for one character: they stay on their frame until they jump, body and clip together. */
    forTrack(values, moment) {
        if (moment.blend === 0 || !this.jumpsAfter(values, moment.index)) return moment;
        return { ...moment, blend: 0, clipTime: (this.data.start + moment.index) / this.data.fps };
    }

    /** Writes the value of a track (the camera or a character) into position and quaternion. */
    sample(values, { index, blend }, position, quaternion) {
        const a = index * 7;
        position.fromArray(values, a);
        quaternion.fromArray(values, a + 3);
        if (blend > 0) {
            const b = a + 7;
            position.x += (values[b] - position.x) * blend;
            position.y += (values[b + 1] - position.y) * blend;
            position.z += (values[b + 2] - position.z) * blend;
            quaternion.slerp(_q.fromArray(values, b + 3), blend);
        }
    }

    sampleCamera(moment, position, quaternion) {
        this.sample(this.data.camera, this.forTrack(this.data.camera, moment), position, quaternion);
    }
}
