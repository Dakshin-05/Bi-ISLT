import * as THREE from 'three'
import { HolisticLandmarkerResult, NormalizedLandmark } from "@mediapipe/tasks-vision"
import { faceKeypoints, handKeypoints, poseKeypoints } from "./MotionTypes"
import { KalmanVectorFilter, OneEuroVectorFilter } from "./Filters_ThreeJS"
import { clamp } from "kalidokit/dist/utils/helpers"

export type BoneType = "hand" | "pose" | "face"

// ─── Mixamo bone name constants ───────────────────────────────────────────────
export enum MixamoBones {
    Hips          = "mixamorigHips",
    Spine         = "mixamorigSpine",
    Spine1        = "mixamorigSpine1",
    Spine2        = "mixamorigSpine2",
    Neck          = "mixamorigNeck",
    Head          = "mixamorigHead",

    LeftShoulder  = "mixamorigLeftShoulder",
    LeftArm       = "mixamorigLeftArm",
    LeftForeArm   = "mixamorigLeftForeArm",
    LeftHand      = "mixamorigLeftHand",

    RightShoulder = "mixamorigRightShoulder",
    RightArm      = "mixamorigRightArm",
    RightForeArm  = "mixamorigRightForeArm",
    RightHand     = "mixamorigRightHand",

    LeftUpLeg     = "mixamorigLeftUpLeg",
    LeftLeg       = "mixamorigLeftLeg",
    LeftFoot      = "mixamorigLeftFoot",

    RightUpLeg    = "mixamorigRightUpLeg",
    RightLeg      = "mixamorigRightLeg",
    RightFoot     = "mixamorigRightFoot",
}

export type KeyFrameType = {
    keyNum: number
    keyData: {
        boneName: string
        position: number[]
        quaternion: number[]
    }[]
    morphData: {
        name: string
        weight: number
    }[]
}

export type MotionSettingsType = {
    BodyCalculate: boolean
    LegsCalculate: boolean
    ArmsCalculate: boolean
    HeadCalculate: boolean
    FacialAndEyesCalculate: boolean
}

export type SETTINGS_CONFIGType = {
    POSE_Y_SCALE: number
}

const HUMAN_LIMITS = {
    HIP_X:  [-0.5,  0.5] as [number, number],
    HIP_Y:  [-0.3,  0.3] as [number, number],
    HIP_Z:  [-0.4,  0.4] as [number, number],
    KNEE_Y: [ 0,    2.0] as [number, number],
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Convert a NormalizedLandmark to THREE.Vector3.
 * MediaPipe Y points DOWN in image space; we flip it here so every
 * direction vector lives in a right-handed Y-up world — matching exactly
 * what the original code did with `dir.y *= -1` before each calculation.
 */
function lmToVec3(lm: NormalizedLandmark, flipY = true): THREE.Vector3 {
    return new THREE.Vector3(lm.x, flipY ? -lm.y : lm.y, lm.z)
}

/**
 * THREE equivalent of Babylon's Quaternion.FromUnitVectorsToRef –
 * returns the shortest-arc rotation from `from` to `to`.
 */
function quatFromUnitVectors(from: THREE.Vector3, to: THREE.Vector3): THREE.Quaternion {
    return new THREE.Quaternion().setFromUnitVectors(from, to)
}

/**
 * Transform a direction vector into the local space of a given quaternion
 * (equivalent to Vector3.TransformNormal(dir, rotationMatrix.invert())).
 */
function toLocalSpace(dir: THREE.Vector3, rotation: THREE.Quaternion): THREE.Vector3 {
    return dir.clone().applyQuaternion(rotation.clone().invert())
}

// ─── Main class ───────────────────────────────────────────────────────────────

export class MotionModel {
    public _Model?:  THREE.Group
    public boneMap:  Map<string, THREE.Bone> = new Map()
    public keyframes: KeyFrameType[] = []

    public CONFIG = {
        POSE_SCALE:         15,
        LERP_FACTOR:        0.3,
        EYE_MOVEMENT_SCALE: 0.05,
        POSE_SETTINGS_SCALE: 1.5,
    }

    public SETTINGS_CONFIG: SETTINGS_CONFIGType = {
        POSE_Y_SCALE: 0,
    }

    public MotionSettings: MotionSettingsType = {
        BodyCalculate:          true,
        LegsCalculate:          true,
        ArmsCalculate:          true,
        HeadCalculate:          true,
        FacialAndEyesCalculate: true,
    }

    private skeleton?: THREE.Skeleton

    public setSettings(setting: MotionSettingsType) {
        this.MotionSettings = setting
    }

    constructor(private lerpFactor: number = 0.3) {}

    searchBone(name: string | MixamoBones): THREE.Bone | undefined {
        return this.boneMap.get(name)
    }

    init(model: THREE.Group) {
        this._Model = model

        model.traverse((child) => {
            if (child instanceof THREE.SkinnedMesh) {
                this.skeleton = child.skeleton
                this.skeleton.bones.forEach((bone) => {
                    this.boneMap.set(bone.name, bone)
                })
                console.log('Found skeleton with bones:', Array.from(this.boneMap.keys()))
            }
        })
    }

    // ── Bone setters ────────────────────────────────────────────────────────

    setRotation(boneName: MixamoBones, rotation: THREE.Quaternion, lerp = true): void {
        const bone = this.boneMap.get(boneName)
        if (!bone) return
        if (lerp) {
            bone.quaternion.slerp(rotation, this.lerpFactor)
        } else {
            bone.quaternion.copy(rotation)
        }
    }

    setPosition(boneName: MixamoBones, position: THREE.Vector3, lerp = true): void {
        const bone = this.boneMap.get(boneName)
        if (!bone) return
        if (lerp) {
            bone.position.lerp(position, this.lerpFactor)
        } else {
            bone.position.copy(position)
        }
    }

    // ── Main entry point ────────────────────────────────────────────────────

    motionCalculate(holisticResult: HolisticLandmarkerResult) {
        if (!this._Model) return

        const {
            mainBody,
            poseLandmarks,
            leftWorldFingers,
            rightWorldFingers,
            faceLandmarks,
        } = new HolisticParser(holisticResult)

        const upperBodyRot = this.calculateUpperBodyRotation(mainBody)
        const lowerBodyRot = this.calculateLowerBodyRotation(mainBody)
        const headRot      = this.calculateHeadRotation(mainBody, upperBodyRot)

        const [leftShoulderRot,  leftElbowRot,  leftWristRot]  = this.calculateArmRotation(
            mainBody, leftWorldFingers,
            { upperBodyRot, lowerBodyRot },
            "left_shoulder", "left_elbow", "left_wrist", false,
        )
        const [rightShoulderRot, rightElbowRot, rightWristRot] = this.calculateArmRotation(
            mainBody, rightWorldFingers,
            { upperBodyRot, lowerBodyRot },
            "right_shoulder", "right_elbow", "right_wrist", true,
        )

        const [leftHipRot,  leftFootRot]  = this.calculateLegRotation(
            mainBody, "left_hip",  "left_knee",  "left_ankle",  lowerBodyRot,
        )
        const [rightHipRot, rightFootRot] = this.calculateLegRotation(
            mainBody, "right_hip", "right_knee", "right_ankle", lowerBodyRot,
        )

        if (this.MotionSettings.BodyCalculate) {
            this.moveBody(poseLandmarks)
            this.setRotation(MixamoBones.Spine,  lowerBodyRot)
            this.setRotation(MixamoBones.Spine1, upperBodyRot)
        }

        if (this.MotionSettings.ArmsCalculate) {
            this.setRotation(MixamoBones.LeftArm,     leftShoulderRot)
            this.setRotation(MixamoBones.RightArm,    rightShoulderRot)
            this.setRotation(MixamoBones.LeftForeArm, leftElbowRot)
            this.setRotation(MixamoBones.RightForeArm,rightElbowRot)
            this.setRotation(MixamoBones.LeftHand,    leftWristRot)
            this.setRotation(MixamoBones.RightHand,   rightWristRot)
        }

        // if (this.MotionSettings.LegsCalculate) {
        //     this.setRotation(MixamoBones.LeftUpLeg,  leftHipRot)
        //     this.setRotation(MixamoBones.RightUpLeg, rightHipRot)
        //     this.setRotation(MixamoBones.LeftFoot,   leftFootRot)
        //     this.setRotation(MixamoBones.RightFoot,  rightFootRot)
        // }

        // if (this.MotionSettings.HeadCalculate) {
        //     this.setRotation(MixamoBones.Neck, headRot)
        //     this.setRotation(MixamoBones.Head, headRot)
        // }

        this.storeKeyframe()
    }

    // ── Body position ────────────────────────────────────────────────────────

    moveBody(poseLandmarks: NormalizedLandmark[]) {
        if (poseLandmarks.length === 0) return

        const leftHip  = poseLandmarks[poseKeypoints.left_hip]
        const rightHip = poseLandmarks[poseKeypoints.right_hip]
        if (!leftHip || !rightHip) return

        // Use Y-flipped vectors so "up" is positive in world space
        const hipLeft3D  = lmToVec3(leftHip)
        const hipRight3D = lmToVec3(rightHip)
        const hipCenter  = hipLeft3D.clone().add(hipRight3D).multiplyScalar(0.5)

        const leftShoulder  = poseLandmarks[poseKeypoints.left_shoulder]
        const rightShoulder = poseLandmarks[poseKeypoints.right_shoulder]
        if (!leftShoulder || !rightShoulder) return

        const shoulderLeft3D  = lmToVec3(leftShoulder)
        const shoulderRight3D = lmToVec3(rightShoulder)
        const shoulderCenter  = shoulderLeft3D.clone().add(shoulderRight3D).multiplyScalar(0.5)

        const spineLength = hipCenter.distanceTo(shoulderCenter)
        // Same squash formula as original: clamp to [−2, 0] then drive Z
        const spineLengthNormalized = clamp(spineLength - 1, -2, 0)
        const dampingFactor = 0.7

        const hipsX = clamp(hipCenter.x - 0.4, -1, 1) * dampingFactor
        const hipsZ = spineLengthNormalized * Math.pow(spineLengthNormalized * -2, 2)

        const hipsBone = this.searchBone(MixamoBones.Hips)
        if (!hipsBone) return

        const stableY = hipCenter.y + this.SETTINGS_CONFIG.POSE_Y_SCALE
        const target = new THREE.Vector3(
            -hipsX * hipsZ * 25,
            stableY,
            hipsZ * 0.8,
        )
        hipsBone.position.lerp(target, Math.min(this.CONFIG.LERP_FACTOR, 0.2))
    }

    // ── Upper body rotation ──────────────────────────────────────────────────

    calculateUpperBodyRotation(landmarks: NormalizedLandmark[]): THREE.Quaternion {
        const leftShoulder  = landmarks[poseKeypoints.left_shoulder]
        const rightShoulder = landmarks[poseKeypoints.right_shoulder]
        if (!leftShoulder || !rightShoulder) return new THREE.Quaternion()

        // Flip Y so the shoulder line lives in Y-up space
        const filteredLeft  = lmToVec3(leftShoulder)
        const filteredRight = lmToVec3(rightShoulder)

        // Spine direction = left - right (same as original: leftVec.subtract(rightVec))
        const spineDir = filteredLeft.clone().sub(filteredRight).normalize()
        const defaultDir = new THREE.Vector3(1, 0, 0)
        const spineRotation = quatFromUnitVectors(defaultDir, spineDir)

        // Bend: shoulder centre relative to world origin
        const shoulderCenter = filteredLeft.clone().add(filteredRight).multiplyScalar(0.5)
        const bendDir = shoulderCenter.normalize()
        const bendAngle = Math.acos(THREE.MathUtils.clamp(bendDir.dot(new THREE.Vector3(0, 1, 0)), -1, 1))
        const bendAxis  = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), bendDir).normalize()
        const bendRotation = new THREE.Quaternion().setFromAxisAngle(bendAxis, bendAngle)

        return spineRotation.multiply(bendRotation)
    }

    // ── Lower body rotation ──────────────────────────────────────────────────

    calculateLowerBodyRotation(landmarks: NormalizedLandmark[]): THREE.Quaternion {
        const leftHip  = landmarks[poseKeypoints.left_hip]
        const rightHip = landmarks[poseKeypoints.right_hip]
        if (!leftHip || !rightHip) return new THREE.Quaternion()

        // Flip Y — same as original's `hipDir.y *= -1`
        const hipLeft  = lmToVec3(leftHip)
        const hipRight = lmToVec3(rightHip)

        // hipDir = left − right  (matches original: leftHip.subtract(rightHip))
        const hipDir    = hipLeft.clone().sub(hipRight).normalize()
        const defaultDir = new THREE.Vector3(1, 0, 0)

        return quatFromUnitVectors(defaultDir, hipDir)
    }

    // ── Head rotation ────────────────────────────────────────────────────────

    calculateHeadRotation(
        landmarks: NormalizedLandmark[],
        upperBodyRot: THREE.Quaternion,
    ): THREE.Quaternion {
        const nose       = landmarks[poseKeypoints.nose]
        const leftShoulder  = landmarks[poseKeypoints.left_shoulder]
        const rightShoulder = landmarks[poseKeypoints.right_shoulder]
        if (!nose || !leftShoulder || !rightShoulder) return new THREE.Quaternion()

        // Neck = midpoint of shoulders (same origin as original)
        const neckPos = lmToVec3(leftShoulder).add(lmToVec3(rightShoulder)).multiplyScalar(0.5)
        // Head direction in world space (Y already flipped by lmToVec3)
        const headDir = lmToVec3(nose).sub(neckPos).normalize()

        // Convert to upper-body local space
        const localHeadDir = toLocalSpace(headDir, upperBodyRot)

        // Horizontal component for yaw
        const forwardDir = new THREE.Vector3(localHeadDir.x, 0, localHeadDir.z).normalize()

        // Tilt (pitch) — with the same −π/9 offset the original used
        const tiltAngle = Math.atan2(-localHeadDir.y, forwardDir.length())
        const tiltOffset = -Math.PI / 9
        const adjustedTilt = tiltAngle + tiltOffset

        // Build the same two-quaternion combination as the original:
        // yaw from forwardDir, pitch around Right
        const yawQuat  = new THREE.Quaternion().setFromUnitVectors(
            new THREE.Vector3(0, 0, 1),
            forwardDir.lengthSq() > 0.001 ? forwardDir : new THREE.Vector3(0, 0, 1),
        )
        const tiltQuat = new THREE.Quaternion().setFromAxisAngle(
            new THREE.Vector3(1, 0, 0),
            adjustedTilt,
        )

        return yawQuat.multiply(tiltQuat)
    }

    // ── Arm rotation ─────────────────────────────────────────────────────────

    private calculateArmRotation(
        landmarks: NormalizedLandmark[],
        handLandmarks: NormalizedLandmark[],
        bodyRot: { upperBodyRot: THREE.Quaternion; lowerBodyRot: THREE.Quaternion },
        shoulderKey: string,
        elbowKey: string,
        wristKey: string,
        isRight: boolean,
    ): [THREE.Quaternion, THREE.Quaternion, THREE.Quaternion] {
        const shoulder = landmarks[poseKeypoints[shoulderKey as keyof typeof poseKeypoints]]
        const elbow    = landmarks[poseKeypoints[elbowKey    as keyof typeof poseKeypoints]]
        const wrist    = landmarks[poseKeypoints[wristKey    as keyof typeof poseKeypoints]]

        if (!shoulder || !elbow || !wrist) {
            return [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()]
        }

        const shoulderVec = lmToVec3(shoulder)
        const elbowVec    = lmToVec3(elbow)
        const wristVec    = lmToVec3(wrist)

        const shoulderRot = this.calculateShoulderRotation(shoulderVec, elbowVec, bodyRot.upperBodyRot, isRight)
        const elbowRot    = this.calculateElbowRotation(bodyRot.upperBodyRot, elbowVec, wristVec, isRight)

        // Wrist rotation — needs a hand landmark (thumb_mcp = index 2 in MediaPipe hand)
        let wristRot = new THREE.Quaternion()
        const thumbMcp = handLandmarks?.[handKeypoints.thumb_mcp]
        if (thumbMcp) {
            wristRot = this.calculateWristRotation(
                wristVec,
                lmToVec3(thumbMcp),
                bodyRot.lowerBodyRot,
                isRight,
            )
        }

        return [shoulderRot, elbowRot, wristRot]
    }

    /**
     * Direct port of the original calculateShoulderRotation.
     * armDir = elbow − shoulder, Y flipped, then transformed to upper-body local space,
     * then rotated from the T-pose default direction to that local direction.
     */
    private calculateShoulderRotation(
        shoulder: THREE.Vector3,
        elbow: THREE.Vector3,
        upperBodyRot: THREE.Quaternion,
        isRight: boolean,
    ): THREE.Quaternion {
        // Y already flipped by lmToVec3 — no extra flip needed here
        const armDir = elbow.clone().sub(shoulder).normalize()
        const localArmDir = toLocalSpace(armDir, upperBodyRot)

        // T-pose default: arms point outward along ±X, slightly down
        const defaultDir = new THREE.Vector3(isRight ? -1 : 1, -1, 0).normalize()

        return quatFromUnitVectors(defaultDir, localArmDir)
    }

    /**
     * Direct port of the original calculateElbowRotation.
     */
    private calculateElbowRotation(
        upperBodyRot: THREE.Quaternion,
        elbow: THREE.Vector3,
        wrist: THREE.Vector3,
        isRight: boolean,
    ): THREE.Quaternion {
        const lowerArmDir = wrist.clone().sub(elbow).normalize()
        const localLowerArmDir = toLocalSpace(lowerArmDir, upperBodyRot)

        const defaultDir = new THREE.Vector3(isRight ? -1 : 1, -1, 0).normalize()

        return quatFromUnitVectors(defaultDir, localLowerArmDir)
    }

    /**
     * Direct port of the original calculateWristRotation.
     */
    private calculateWristRotation(
        wrist: THREE.Vector3,
        pinkyOrThumbMcp: THREE.Vector3,
        lowerArmRot: THREE.Quaternion,
        isRight: boolean,
    ): THREE.Quaternion {
        const wristDir = pinkyOrThumbMcp.clone().sub(wrist).normalize()
        const localWristDir = toLocalSpace(wristDir, lowerArmRot)

        const defaultDir = new THREE.Vector3(isRight ? -1 : 1, -1, 0).normalize()

        return quatFromUnitVectors(defaultDir, localWristDir)
    }

    // ── Leg rotation ─────────────────────────────────────────────────────────

    /**
     * Returns [hipRotation, footRotation] — same two-value tuple as the original.
     * (Knee is not a separate output in the original either.)
     */
    private calculateLegRotation(
        landmarks: NormalizedLandmark[],
        hipKey: string,
        kneeKey: string,
        ankleKey: string,
        lowerBodyRot: THREE.Quaternion,
    ): [THREE.Quaternion, THREE.Quaternion] {
        const hip   = landmarks[poseKeypoints[hipKey   as keyof typeof poseKeypoints]]
        const knee  = landmarks[poseKeypoints[kneeKey  as keyof typeof poseKeypoints]]
        const ankle = landmarks[poseKeypoints[ankleKey as keyof typeof poseKeypoints]]

        if (!hip || !knee || !ankle) {
            return [new THREE.Quaternion(), new THREE.Quaternion()]
        }

        const hipVec   = lmToVec3(hip)
        const kneeVec  = lmToVec3(knee)
        const ankleVec = lmToVec3(ankle)

        const hipRot  = this.calculateHipRotation(lowerBodyRot, hipVec, kneeVec)
        const footRot = this.calculateFootRotation(hipVec, ankleVec, hipRot)

        return [hipRot, footRot]
    }

    /**
     * Direct port of the original calculateHipRotation.
     * legDir = knee − hip, Y already flipped by lmToVec3, then into lower-body local space.
     * Euler angles are clamped to human limits, then converted to a YawPitchRoll quaternion.
     */
    private calculateHipRotation(
        lowerBodyRot: THREE.Quaternion,
        hip: THREE.Vector3,
        knee: THREE.Vector3,
    ): THREE.Quaternion {
        const legDir = knee.clone().sub(hip).normalize()
        // Bring into lower-body local space
        const local = toLocalSpace(legDir, lowerBodyRot)

        const angleX = clamp(
            Math.atan2(local.z, Math.sqrt(local.x * local.x + local.y * local.y)),
            HUMAN_LIMITS.HIP_X[0], HUMAN_LIMITS.HIP_X[1],
        )
        const angleY = clamp(
            Math.atan2(local.x, local.z),
            HUMAN_LIMITS.HIP_Y[0], HUMAN_LIMITS.HIP_Y[1],
        )
        const angleZ = clamp(
            Math.atan2(local.y, Math.sqrt(local.x * local.x + local.z * local.z)),
            HUMAN_LIMITS.HIP_Z[0], HUMAN_LIMITS.HIP_Z[1],
        )

        // Matches Quaternion.RotationYawPitchRoll(angleY, angleX, angleZ)
        return new THREE.Quaternion().setFromEuler(
            new THREE.Euler(angleX, angleY, angleZ, 'YXZ'),
        )
    }

    /**
     * Direct port of the original calculateFootRotation.
     */
    private calculateFootRotation(
        hip: THREE.Vector3,
        ankle: THREE.Vector3,
        hipRot: THREE.Quaternion,
    ): THREE.Quaternion {
        const footDir = ankle.clone().sub(hip).normalize()
        const local   = toLocalSpace(footDir, hipRot)
        const defaultDir = new THREE.Vector3(0, 0, 1)

        const angleY = clamp(
            Math.atan2(local.x, local.z),
            HUMAN_LIMITS.KNEE_Y[0], HUMAN_LIMITS.KNEE_Y[1],
        )

        // Matches Quaternion.RotationYawPitchRoll(0, angleY, 0)
        return new THREE.Quaternion().setFromEuler(new THREE.Euler(angleY, 0, 0, 'YXZ'))
    }

    // ── Keyframe storage ────────────────────────────────────────────────────

    private storeKeyframe() {
        const keyData: KeyFrameType['keyData'] = []
        this.boneMap.forEach((bone, name) => {
            keyData.push({
                boneName: name,
                position:   [bone.position.x,   bone.position.y,   bone.position.z],
                quaternion: [bone.quaternion.x,  bone.quaternion.y, bone.quaternion.z, bone.quaternion.w],
            })
        })
        this.keyframes.push({
            keyNum:    this.keyframes.length,
            keyData,
            morphData: [],
        })
    }

    exportToJSON(): string {
        return JSON.stringify(this.keyframes, null, 2)
    }

    clearKeyframes() {
        this.keyframes = []
    }
}

// ─── HolisticParser ───────────────────────────────────────────────────────────

class HolisticParser {
    mainBody:          NormalizedLandmark[]
    leftWorldFingers:  NormalizedLandmark[]
    rightWorldFingers: NormalizedLandmark[]
    poseLandmarks:     NormalizedLandmark[]
    faceLandmarks:     NormalizedLandmark[]

    constructor(holisticResult: HolisticLandmarkerResult) {
        this.mainBody          = holisticResult.poseWorldLandmarks?.[0]  || []
        this.leftWorldFingers  = holisticResult.leftHandLandmarks?.[0]   || []
        this.rightWorldFingers = holisticResult.rightHandLandmarks?.[0]  || []
        this.poseLandmarks     = holisticResult.poseLandmarks?.[0]       || []
        this.faceLandmarks     = holisticResult.faceLandmarks?.[0]       || []
    }

    static ParseHolistic(r: HolisticLandmarkerResult): HolisticParser {
        return new HolisticParser(r)
    }
}