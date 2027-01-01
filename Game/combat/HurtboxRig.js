/** AIGEN
 * Bone-attached per-body-part cylindrical hurtbox system separated from Rapier movement physics:
 * - Tracks 11 R15 body bones directly via bone.matrixWorld
 * - Supports swept blade cylinder-vs-cylinder intersection with exact hitPoint & priority deduplication
 * - Renders green/orange wireframe debug cylinders when game.Debug.enabled is true
 */
import * as THREE from "three";
import { game } from "../scripts/Game.js";

export const ORIN_HURTBOX_PARTS = Object.freeze([
    { bone: "Head", part: "Head", region: "head", offset: [0, 0.20, 0], radius: 0.19, length: 0.40, multiplier: 1.0, priority: 3 },
    { bone: "UpperTorso", part: "UpperTorso", region: "upperTorso", offset: [0, 0.26, 0], radius: 0.22, length: 0.50, multiplier: 1.0, priority: 2 },
    { bone: "LowerTorso", part: "LowerTorso", region: "lowerTorso", offset: [0, 0.04, 0], radius: 0.20, length: 0.28, multiplier: 1.0, priority: 2 },
    { bone: "LeftUpperArm", part: "LeftUpperArm", region: "leftArm", offset: [0, 0.11, 0], radius: 0.09, length: 0.24, multiplier: 1.0, priority: 1 },
    { bone: "LeftLowerArm", part: "LeftLowerArm", region: "leftArm", offset: [0, 0.11, 0], radius: 0.08, length: 0.26, multiplier: 1.0, priority: 1 },
    { bone: "RightUpperArm", part: "RightUpperArm", region: "rightArm", offset: [0, 0.11, 0], radius: 0.09, length: 0.24, multiplier: 1.0, priority: 1 },
    { bone: "RightLowerArm", part: "RightLowerArm", region: "rightArm", offset: [0, 0.11, 0], radius: 0.08, length: 0.26, multiplier: 1.0, priority: 1 },
    { bone: "LeftUpperLeg", part: "LeftUpperLeg", region: "leftLeg", offset: [0, 0.16, 0], radius: 0.11, length: 0.34, multiplier: 1.0, priority: 1 },
    { bone: "LeftLowerLeg", part: "LeftLowerLeg", region: "leftLeg", offset: [0, 0.14, 0], radius: 0.09, length: 0.32, multiplier: 1.0, priority: 1 },
    { bone: "RightUpperLeg", part: "RightUpperLeg", region: "rightLeg", offset: [0, 0.16, 0], radius: 0.11, length: 0.34, multiplier: 1.0, priority: 1 },
    { bone: "RightLowerLeg", part: "RightLowerLeg", region: "rightLeg", offset: [0, 0.14, 0], radius: 0.09, length: 0.32, multiplier: 1.0, priority: 1 },
]);

const _invMat = new THREE.Matrix4();
const _worldMat = new THREE.Matrix4();
const _localMat = new THREE.Matrix4();
const _lp0 = new THREE.Vector3();
const _lp1 = new THREE.Vector3();
const _segDir = new THREE.Vector3();
const _bestLocalPt = new THREE.Vector3();
const _worldHitPt = new THREE.Vector3();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();

/**
 * Closest squared distance between local segment (p0 -> p1) and an axis-aligned Y cylinder
 * centered at origin with radius `cylRadius` and height `cylLength` (Y in [-halfLen, +halfLen]).
 */
function closestPointSegmentCylinder(p0, p1, cylRadius, cylLength, outPt) {
    let bestDistSq = Infinity;
    const halfLen = cylLength * 0.5;
    const steps = 4;
    _segDir.subVectors(p1, p0);

    for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const sx = p0.x + _segDir.x * t;
        const sy = p0.y + _segDir.y * t;
        const sz = p0.z + _segDir.z * t;

        const cy = Math.max(-halfLen, Math.min(halfLen, sy));
        const radialSq = sx * sx + sz * sz;
        let cx = sx;
        let cz = sz;
        if (radialSq > cylRadius * cylRadius) {
            const invR = cylRadius / Math.sqrt(radialSq);
            cx = sx * invR;
            cz = sz * invR;
        }

        const dx = sx - cx;
        const dy = sy - cy;
        const dz = sz - cz;
        const dSq = dx * dx + dy * dy + dz * dz;
        if (dSq < bestDistSq) {
            bestDistSq = dSq;
            outPt.set(cx, cy, cz);
        }
    }
    return bestDistSq;
}

/** AIGEN
 * prompt: a bolt hits the part it touches first on its way, so a shot at the upper chest isn't a headshot
 * How far along p0 -> p1 (0 to 1) the segment first comes within `radius` of the cylinder, or -1. The point on the cylinder goes to outPt.
 */
function firstTouchSegmentCylinder(p0, p1, cylRadius, cylLength, radius, outPt) {
    _segDir.subVectors(p1, p0);
    const lengthSq = _segDir.lengthSq();
    if (lengthSq < 1e-10) return -1;
    // only the stretch near the cylinder is looked at closely
    const middle = -p0.dot(_segDir) / lengthSq;
    const reach = Math.hypot(cylRadius, cylLength * 0.5) + radius;
    const missSq = p0.lengthSq() - middle * middle * lengthSq;
    if (missSq > reach * reach) return -1;
    const half = Math.sqrt((reach * reach - missSq) / lengthSq);
    const from = Math.max(0, middle - half);
    const to = Math.min(1, middle + half);
    if (from > to) return -1;
    const steps = 48;
    for (let i = 0; i <= steps; i++) {
        const t = from + ((to - from) * i) / steps;
        const x = p0.x + _segDir.x * t;
        const y = p0.y + _segDir.y * t;
        const z = p0.z + _segDir.z * t;
        const flat = Math.hypot(x, z);
        const cy = Math.max(-cylLength * 0.5, Math.min(cylLength * 0.5, y));
        if (Math.hypot(Math.max(0, flat - cylRadius), y - cy) > radius) continue;
        const k = flat > cylRadius ? cylRadius / flat : 1;
        outPt.set(x * k, cy, z * k);
        return t;
    }
    return -1;
}

export class HurtboxRig {
    constructor(owner, model, parts = ORIN_HURTBOX_PARTS) {
        this.owner = owner;
        this.model = model;
        this.enabled = true;
        this.parts = [];

        if (!model?.root) return;

        for (const def of parts) {
            const bone = model.getBone?.(def.bone) ?? model.root.getObjectByName(def.bone);
            if (!bone) continue;
            this.parts.push({
                ...def,
                boneObj: bone,
                offsetVec: new THREE.Vector3(...def.offset),
                flashTimer: 0,
                debugMesh: null,
            });
        }
    }

    flashPart(partName, duration = 0.25) {
        for (const p of this.parts) {
            if (p.part === partName) {
                p.flashTimer = duration;
            }
        }
    }

    intersectSegment(p0, p1, radius = 0.1) {
        if (!this.enabled || !this.model?.root) return null;
        this.model.root.updateMatrixWorld(true);

        let bestHit = null;

        for (const p of this.parts) {
            _localMat.makeTranslation(p.offsetVec.x, p.offsetVec.y, p.offsetVec.z);
            _worldMat.multiplyMatrices(p.boneObj.matrixWorld, _localMat);
            _worldMat.decompose(_pos, _quat, _scale);

            const avgScale = (Math.abs(_scale.x) + Math.abs(_scale.y) + Math.abs(_scale.z)) / 3 || 1;
            const localRadius = radius / avgScale;

            _invMat.copy(_worldMat).invert();
            _lp0.copy(p0).applyMatrix4(_invMat);
            _lp1.copy(p1).applyMatrix4(_invMat);

            const distSq = closestPointSegmentCylinder(_lp0, _lp1, p.radius, p.length, _bestLocalPt);
            if (distSq <= localRadius * localRadius) {
                _worldHitPt.copy(_bestLocalPt).applyMatrix4(_worldMat);
                const hit = {
                    owner: this.owner,
                    rig: this,
                    part: p.part,
                    region: p.region,
                    boneName: p.bone,
                    damageMultiplier: p.multiplier,
                    priority: p.priority,
                    hitPoint: _worldHitPt.clone(),
                    distanceSq: distSq * avgScale * avgScale,
                };
                if (!bestHit || hit.priority > bestHit.priority || (hit.priority === bestHit.priority && hit.distanceSq < bestHit.distanceSq)) {
                    bestHit = hit;
                }
            }
        }

        return bestHit;
    }

    /** AIGEN
     * prompt: a bolt hits the part it touches first on its way, so a shot at the upper chest isn't a headshot
     * For bolts and the crosshair. Blades use intersectSegment(), which prefers the head.
     * @returns the hit as from intersectSegment(), with `along` in metres from p0, or null
     */
    intersectFirst(p0, p1, radius = 0) {
        if (!this.enabled || !this.model?.root) return null;
        this.model.root.updateMatrixWorld(true);
        const length = p0.distanceTo(p1);
        let first = null;
        for (const p of this.parts) {
            _localMat.makeTranslation(p.offsetVec.x, p.offsetVec.y, p.offsetVec.z);
            _worldMat.multiplyMatrices(p.boneObj.matrixWorld, _localMat);
            _worldMat.decompose(_pos, _quat, _scale);
            const avgScale = (Math.abs(_scale.x) + Math.abs(_scale.y) + Math.abs(_scale.z)) / 3 || 1;
            _invMat.copy(_worldMat).invert();
            _lp0.copy(p0).applyMatrix4(_invMat);
            _lp1.copy(p1).applyMatrix4(_invMat);
            const t = firstTouchSegmentCylinder(_lp0, _lp1, p.radius, p.length, radius / avgScale, _bestLocalPt);
            if (t < 0 || (first && t * length >= first.along)) continue;
            first = {
                owner: this.owner,
                rig: this,
                part: p.part,
                region: p.region,
                boneName: p.bone,
                damageMultiplier: p.multiplier,
                hitPoint: _bestLocalPt.clone().applyMatrix4(_worldMat),
                along: t * length,
            };
        }
        return first;
    }

    updateDebug(dt = 0) {
        const debugEnabled = Boolean(game?.Debug?.enabled && game?.Debug?.showWireframe !== false) && this.enabled;
        const sceneRoot = game?.Scene?.currentScene?.root;

        if (debugEnabled && this.model?.root) {
            this.model.root.updateMatrixWorld(true);
        }

        for (const p of this.parts) {
            if (p.flashTimer > 0) {
                p.flashTimer = Math.max(0, p.flashTimer - dt);
            }

            if (!debugEnabled) {
                if (p.debugMesh) p.debugMesh.visible = false;
                continue;
            }

            if (!p.debugMesh) {
                const geom = new THREE.CylinderGeometry(1, 1, 1, 10, 1, false);
                const mat = new THREE.MeshBasicMaterial({
                    color: 0x22ff88,
                    wireframe: true,
                    depthTest: false,
                    transparent: true,
                    opacity: 0.75,
                });
                p.debugMesh = new THREE.Mesh(geom, mat);
                p.debugMesh.renderOrder = 998;
            }

            if (sceneRoot && p.debugMesh.parent !== sceneRoot) {
                sceneRoot.add(p.debugMesh);
            }

            _localMat.makeTranslation(p.offsetVec.x, p.offsetVec.y, p.offsetVec.z);
            _worldMat.multiplyMatrices(p.boneObj.matrixWorld, _localMat);
            _worldMat.decompose(_pos, _quat, _scale);

            p.debugMesh.visible = true;
            p.debugMesh.position.copy(_pos);
            p.debugMesh.quaternion.copy(_quat);
            p.debugMesh.scale.set(
                p.radius * _scale.x,
                p.length * _scale.y,
                p.radius * _scale.z
            );
            const color = p.flashTimer > 0
                ? 0xff9900
                : (this.owner?.invulnerable ? 0x38bdf8 : 0x22ff88);
            p.debugMesh.material.color.setHex(color);
        }
    }

    destroy() {
        for (const p of this.parts) {
            if (p.debugMesh) {
                p.debugMesh.removeFromParent();
                p.debugMesh.geometry.dispose();
                p.debugMesh.material.dispose();
                p.debugMesh = null;
            }
        }
    }
}

class HurtboxRegistryImpl {
    constructor() {
        this.rigs = new Set();
        this._s0 = new THREE.Vector3();
        this._s1 = new THREE.Vector3();
    }

    register(rig) {
        if (rig) this.rigs.add(rig);
        return rig;
    }

    unregister(rig) {
        if (rig) this.rigs.delete(rig);
    }

    updateDebug(dt) {
        for (const rig of this.rigs) {
            rig.updateDebug(dt);
        }
    }

    querySweptBlade(prevBase, prevTip, currBase, currTip, radius = 0.11, excludeOwner = null, substeps = 4) {
        const bestByOwner = new Map();

        for (let i = 0; i <= substeps; i++) {
            const t = substeps > 0 ? i / substeps : 1;
            this._s0.lerpVectors(prevBase, currBase, t);
            this._s1.lerpVectors(prevTip, currTip, t);

            for (const rig of this.rigs) {
                if (!rig.enabled || rig.owner === excludeOwner) continue;
                const hit = rig.intersectSegment(this._s0, this._s1, radius);
                if (!hit) continue;

                const prev = bestByOwner.get(rig.owner);
                if (!prev || hit.priority > prev.priority || (hit.priority === prev.priority && hit.distanceSq < prev.distanceSq)) {
                    bestByOwner.set(rig.owner, hit);
                }
            }
        }

        return [...bestByOwner.values()];
    }
}

export const HurtboxRegistry = new HurtboxRegistryImpl();
export default HurtboxRig;
