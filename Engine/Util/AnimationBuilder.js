/** AIGEN
 * prompt: implement procedural pose clips (makePoseClip), bone-masked clip filtering (filterClipByBones), R15_MASKS, and listRigBones helper
 */
import {
    AnimationClip,
    AnimationUtils,
    Euler,
    MathUtils,
    PropertyBinding,
    Quaternion,
    QuaternionKeyframeTrack,
    Vector3,
    VectorKeyframeTrack,
} from "three";

const TRACK_PROP_REGEX = /\.(quaternion|position|scale)$/;

export const R15_MASKS = Object.freeze({
    UPPER_BODY: [
        "UpperTorso",
        "Head",
        "LeftUpperArm",
        "LeftLowerArm",
        "LeftHand",
        "RightUpperArm",
        "RightLowerArm",
        "RightHand",
    ],
    LOWER_BODY: [
        "HumanoidRootPart",
        "LowerTorso",
        "LeftUpperLeg",
        "LeftLowerLeg",
        "LeftFoot",
        "RightUpperLeg",
        "RightLowerLeg",
        "RightFoot",
    ],
    LEFT_ARM: ["LeftUpperArm", "LeftLowerArm", "LeftHand"],
    RIGHT_ARM: ["RightUpperArm", "RightLowerArm", "RightHand"],
    HEAD: ["Head"],
});

export const BONE_ALIASES = Object.freeze({
    rightHand: ["RightHand", "hand_r", "mixamorig:RightHand"],
    leftHand: ["LeftHand", "hand_l", "mixamorig:LeftHand"],
    head: ["Head", "head", "mixamorig:Head"],
    upperTorso: ["UpperTorso", "spine_03", "mixamorig:Spine2"],
    lowerTorso: ["LowerTorso", "pelvis", "mixamorig:Hips"],
});

function sanitizeBoneName(name) {
    return PropertyBinding.sanitizeNodeName(name);
}

function resolveBone(root, boneName) {
    if (!root) return null;
    return root.getObjectByName(boneName) ?? root.getObjectByName(sanitizeBoneName(boneName));
}

function collectBoneNames(root) {
    const names = [];
    if (!root) return names;
    root.traverse((child) => {
        if (child.isBone) names.push(child.name);
    });
    return names;
}

/**
 * Build a THREE.AnimationClip from declarative per-bone keyframe data.
 *
 * @param {string} name
 * @param {Record<string, Array<{ time: number, rot?: [number, number, number], pos?: [number, number, number] }>>} boneKeyframes
 * @param {object} [options]
 * @param {number} [options.duration]
 * @param {import("three").Object3D|null} [options.referenceRoot=null]
 * @param {boolean} [options.relative]
 * @param {boolean} [options.degrees=true]
 * @param {string} [options.order="XYZ"]
 * @param {boolean} [options.additive=false]
 * @returns {AnimationClip}
 */
export function makePoseClip(name, boneKeyframes, options = {}) {
    const {
        duration: explicitDuration,
        referenceRoot = null,
        relative = Boolean(referenceRoot),
        degrees = true,
        order = "XYZ",
        additive = false,
    } = options;

    let maxTime = 0;
    for (const keyframes of Object.values(boneKeyframes)) {
        for (const kf of keyframes) {
            if (kf.time > maxTime) maxTime = kf.time;
        }
    }
    const duration = explicitDuration ?? (maxTime > 0 ? maxTime : 0.1);

    const tracks = [];
    const tmpEuler = new Euler();
    const tmpDeltaQuat = new Quaternion();
    const tmpKeyQuat = new Quaternion();
    const tmpVec = new Vector3();

    for (const [boneName, rawKeyframes] of Object.entries(boneKeyframes)) {
        if (!rawKeyframes || rawKeyframes.length === 0) continue;

        let targetName = boneName;
        let restQuat = null;
        let restPos = null;

        if (referenceRoot) {
            const bone = resolveBone(referenceRoot, boneName);
            if (!bone) {
                const available = collectBoneNames(referenceRoot);
                console.warn(
                    `AnimationBuilder.makePoseClip("${name}"): bone "${boneName}" not found. Available: ${available.join(", ")}`
                );
                continue;
            }
            targetName = bone.name;
            if (relative) {
                restQuat = bone.quaternion;
                restPos = bone.position;
            }
        }

        // Sort keyframes by time and duplicate single-frame static poses to [0, duration]
        const keyframes = [...rawKeyframes].sort((a, b) => a.time - b.time);
        if (keyframes.length === 1) {
            keyframes.push({ ...keyframes[0], time: duration });
        }

        const rotTimes = [];
        const rotValues = [];
        const posTimes = [];
        const posValues = [];

        for (const kf of keyframes) {
            if (kf.rot) {
                const [rx, ry, rz] = kf.rot;
                tmpEuler.set(
                    degrees ? MathUtils.degToRad(rx) : rx,
                    degrees ? MathUtils.degToRad(ry) : ry,
                    degrees ? MathUtils.degToRad(rz) : rz,
                    order
                );
                tmpDeltaQuat.setFromEuler(tmpEuler);

                if (restQuat) {
                    tmpKeyQuat.copy(restQuat).multiply(tmpDeltaQuat);
                } else {
                    tmpKeyQuat.copy(tmpDeltaQuat);
                }

                rotTimes.push(kf.time);
                rotValues.push(tmpKeyQuat.x, tmpKeyQuat.y, tmpKeyQuat.z, tmpKeyQuat.w);
            }

            if (kf.pos) {
                const [px, py, pz] = kf.pos;
                if (restPos) {
                    tmpVec.set(restPos.x + px, restPos.y + py, restPos.z + pz);
                } else {
                    tmpVec.set(px, py, pz);
                }

                posTimes.push(kf.time);
                posValues.push(tmpVec.x, tmpVec.y, tmpVec.z);
            }
        }

        if (rotTimes.length > 0) {
            tracks.push(new QuaternionKeyframeTrack(`${targetName}.quaternion`, rotTimes, rotValues));
        }
        if (posTimes.length > 0) {
            tracks.push(new VectorKeyframeTrack(`${targetName}.position`, posTimes, posValues));
        }
    }

    const clip = new AnimationClip(name, duration, tracks);
    return additive ? AnimationUtils.makeClipAdditive(clip) : clip;
}

/**
 * Create a new AnimationClip containing only tracks whose target bone matches (or is excluded from) boneNames.
 *
 * @param {AnimationClip} clip
 * @param {string[]} boneNames
 * @param {string|null} [newName=null]
 * @param {{ exclude?: boolean }} [options]
 * @returns {AnimationClip}
 */
export function filterClipByBones(
    clip,
    boneNames,
    newName = null,
    { exclude = false, root = null, includeDescendants = false } = {}
) {
    const normalizedSet = new Set(boneNames.map(sanitizeBoneName));

    if (includeDescendants && root) {
        for (const name of boneNames) {
            const bone = resolveBone(root, name);
            if (!bone) continue;
            bone.traverse((child) => {
                if (child.isBone) normalizedSet.add(sanitizeBoneName(child.name));
            });
        }
    }

    const filteredTracks = clip.tracks.filter((track) => {
        const nodePath = track.name.replace(TRACK_PROP_REGEX, "");
        const leafName = nodePath.split("/").pop().split(".").pop();
        const matches = normalizedSet.has(sanitizeBoneName(leafName));
        return exclude ? !matches : matches;
    });

    return new AnimationClip(newName ?? `${clip.name}_filtered`, clip.duration, filteredTracks);
}

/**
 * Traverse a model root, log a table of all bones with their local rest Euler angles (deg) and positions,
 * and return the collected bone info array.
 *
 * @param {import("three").Object3D} root
 * @returns {Array<{ name: string, rotDeg: [number, number, number], pos: [number, number, number] }>}
 */
export function listRigBones(root) {
    const bones = [];
    const euler = new Euler();

    root.traverse((child) => {
        if (!child.isBone) return;
        euler.setFromQuaternion(child.quaternion, "XYZ");
        bones.push({
            name: child.name,
            rotDeg: [
                Number(MathUtils.radToDeg(euler.x).toFixed(2)),
                Number(MathUtils.radToDeg(euler.y).toFixed(2)),
                Number(MathUtils.radToDeg(euler.z).toFixed(2)),
            ],
            pos: [
                Number(child.position.x.toFixed(4)),
                Number(child.position.y.toFixed(4)),
                Number(child.position.z.toFixed(4)),
            ],
        });
    });

    console.table(bones);
    return bones;
}
