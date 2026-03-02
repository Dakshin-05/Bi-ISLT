import * as THREE from 'three'
import { HolisticLandmarkerResult, NormalizedLandmark } from "@mediapipe/tasks-vision"
import { faceKeypoints, handKeypoints, poseKeypoints } from "./MotionTypes"

// Mixamo finger bone structure
export const LEFT_HAND_BONES = {
    thumb: [
        "mixamorigLeftHandThumb1",
        "mixamorigLeftHandThumb2",
        "mixamorigLeftHandThumb3",
        "mixamorigLeftHandThumb4",
    ],
    index: [
        "mixamorigLeftHandIndex1",
        "mixamorigLeftHandIndex2",
        "mixamorigLeftHandIndex3",
        "mixamorigLeftHandIndex4",
    ],
    middle: [
        "mixamorigLeftHandMiddle1",
        "mixamorigLeftHandMiddle2",
        "mixamorigLeftHandMiddle3",
        "mixamorigLeftHandMiddle4",
    ],
    ring: [
        "mixamorigLeftHandRing1",
        "mixamorigLeftHandRing2",
        "mixamorigLeftHandRing3",
        "mixamorigLeftHandRing4",
    ],
    pinky: [
        "mixamorigLeftHandPinky1",
        "mixamorigLeftHandPinky2",
        "mixamorigLeftHandPinky3",
        "mixamorigLeftHandPinky4",
    ],
}

export const RIGHT_HAND_BONES = {
    thumb: [
        "mixamorigRightHandThumb1",
        "mixamorigRightHandThumb2",
        "mixamorigRightHandThumb3",
        "mixamorigRightHandThumb4",
    ],
    index: [
        "mixamorigRightHandIndex1",
        "mixamorigRightHandIndex2",
        "mixamorigRightHandIndex3",
        "mixamorigRightHandIndex4",
    ],
    middle: [
        "mixamorigRightHandMiddle1",
        "mixamorigRightHandMiddle2",
        "mixamorigRightHandMiddle3",
        "mixamorigRightHandMiddle4",
    ],
    ring: [
        "mixamorigRightHandRing1",
        "mixamorigRightHandRing2",
        "mixamorigRightHandRing3",
        "mixamorigRightHandRing4",
    ],
    pinky: [
        "mixamorigRightHandPinky1",
        "mixamorigRightHandPinky2",
        "mixamorigRightHandPinky3",
        "mixamorigRightHandPinky4",
    ],
}

// MediaPipe hand landmark indices
const HAND_CONNECTIONS = {
    thumb: [1, 2, 3, 4],      // CMC, MCP, IP, TIP
    index: [5, 6, 7, 8],      // MCP, PIP, DIP, TIP
    middle: [9, 10, 11, 12],  // MCP, PIP, DIP, TIP
    ring: [13, 14, 15, 16],   // MCP, PIP, DIP, TIP
    pinky: [17, 18, 19, 20],  // MCP, PIP, DIP, TIP
}

export class FingerTracker {
    private boneMap: Map<string, THREE.Bone>

    constructor(boneMap: Map<string, THREE.Bone>) {
        this.boneMap = boneMap
    }

    /**
     * Calculate rotation for a finger bone based on two landmarks
     */
    private calculateBoneRotation(
        start: NormalizedLandmark,
        end: NormalizedLandmark,
        isRight: boolean
    ): THREE.Quaternion {
        const direction = new THREE.Vector3(
            end.x - start.x,
            end.y - start.y,
            end.z - start.z
        ).normalize()

        // Create rotation from direction vector
        const up = new THREE.Vector3(0, 1, 0)
        const right = new THREE.Vector3().crossVectors(up, direction).normalize()
        const correctedUp = new THREE.Vector3().crossVectors(direction, right).normalize()

        const matrix = new THREE.Matrix4()
        if (isRight) {
            matrix.makeBasis(right, correctedUp, direction)
        } else {
            matrix.makeBasis(right.negate(), correctedUp, direction)
        }

        return new THREE.Quaternion().setFromRotationMatrix(matrix)
    }

    /**
     * Apply finger rotations for one hand
     */
    applyFingerRotations(
        handLandmarks: NormalizedLandmark[],
        fingerBones: typeof LEFT_HAND_BONES,
        isRight: boolean,
        lerpFactor: number = 0.3
    ) {
        if (!handLandmarks || handLandmarks.length < 21) return

        // Process each finger
        Object.entries(HAND_CONNECTIONS).forEach(([fingerName, indices]) => {
            const boneChain = fingerBones[fingerName as keyof typeof fingerBones]
            
            // For each bone in the finger (excluding tip)
            for (let i = 0; i < indices.length - 1; i++) {
                const startIdx = i === 0 ? 0 : indices[i - 1]  // Wrist or previous joint
                const currentIdx = indices[i]
                const nextIdx = indices[i + 1]

                const start = handLandmarks[currentIdx]
                const end = handLandmarks[nextIdx]

                if (!start || !end) continue

                const rotation = this.calculateBoneRotation(start, end, isRight)
                const boneName = boneChain[i]
                const bone = this.boneMap.get(boneName)

                if (bone) {
                    bone.quaternion.slerp(rotation, lerpFactor)
                }
            }
        })
    }

    /**
     * Calculate curl amount for a finger (0 = straight, 1 = fully curled)
     */
    calculateFingerCurl(
        handLandmarks: NormalizedLandmark[],
        fingerIndices: number[]
    ): number {
        if (!handLandmarks || handLandmarks.length < 21) return 0

        const wrist = handLandmarks[0]
        const mcp = handLandmarks[fingerIndices[0]]
        const tip = handLandmarks[fingerIndices[3]]

        if (!wrist || !mcp || !tip) return 0

        // Distance from wrist to tip when straight
        const maxDist = new THREE.Vector3(
            mcp.x - wrist.x,
            mcp.y - wrist.y,
            mcp.z - wrist.z
        ).length() * 2

        // Actual distance
        const actualDist = new THREE.Vector3(
            tip.x - wrist.x,
            tip.y - wrist.y,
            tip.z - wrist.z
        ).length()

        // Curl is inverse of extension
        return Math.max(0, Math.min(1, 1 - (actualDist / maxDist)))
    }

    /**
     * Detect hand gestures
     */
    detectGesture(handLandmarks: NormalizedLandmark[]): string {
        if (!handLandmarks || handLandmarks.length < 21) return "none"

        const thumbCurl = this.calculateFingerCurl(handLandmarks, HAND_CONNECTIONS.thumb)
        const indexCurl = this.calculateFingerCurl(handLandmarks, HAND_CONNECTIONS.index)
        const middleCurl = this.calculateFingerCurl(handLandmarks, HAND_CONNECTIONS.middle)
        const ringCurl = this.calculateFingerCurl(handLandmarks, HAND_CONNECTIONS.ring)
        const pinkyCurl = this.calculateFingerCurl(handLandmarks, HAND_CONNECTIONS.pinky)

        // Fist: all fingers curled
        if (indexCurl > 0.7 && middleCurl > 0.7 && ringCurl > 0.7 && pinkyCurl > 0.7) {
            return "fist"
        }

        // Open hand: all fingers extended
        if (indexCurl < 0.3 && middleCurl < 0.3 && ringCurl < 0.3 && pinkyCurl < 0.3) {
            return "open"
        }

        // Pointing: index extended, others curled
        if (indexCurl < 0.3 && middleCurl > 0.6 && ringCurl > 0.6 && pinkyCurl > 0.6) {
            return "pointing"
        }

        // Peace sign: index and middle extended
        if (indexCurl < 0.3 && middleCurl < 0.3 && ringCurl > 0.6 && pinkyCurl > 0.6) {
            return "peace"
        }

        // Thumbs up: thumb extended, others curled
        if (thumbCurl < 0.3 && indexCurl > 0.6 && middleCurl > 0.6) {
            return "thumbsUp"
        }

        return "none"
    }
}

/**
 * Enhanced MotionModel with finger tracking
 */
export class EnhancedMotionModel {
    private boneMap: Map<string, THREE.Bone> = new Map()
    private fingerTracker?: FingerTracker
    private model?: THREE.Group
    private skeleton?: THREE.Skeleton

    public CONFIG = {
        LERP_FACTOR: 0.3,
        FINGER_LERP_FACTOR: 0.5,  // Fingers can be more responsive
        ENABLE_FINGER_TRACKING: true,
    }

    init(model: THREE.Group) {
        this.model = model
        
        // Find skeleton and map bones
        model.traverse((child) => {
            if (child instanceof THREE.SkinnedMesh) {
                this.skeleton = child.skeleton
                
                this.skeleton.bones.forEach((bone) => {
                    this.boneMap.set(bone.name, bone)
                })
                
                console.log('Mapped bones:', Array.from(this.boneMap.keys()))
            }
        })

        // Initialize finger tracker
        this.fingerTracker = new FingerTracker(this.boneMap)
    }

    /**
     * Process hand tracking data
     */
    processHandTracking(
        leftHandLandmarks: NormalizedLandmark[],
        rightHandLandmarks: NormalizedLandmark[]
    ) {
        if (!this.fingerTracker || !this.CONFIG.ENABLE_FINGER_TRACKING) return

        // Left hand
        if (leftHandLandmarks && leftHandLandmarks.length >= 21) {
            this.fingerTracker.applyFingerRotations(
                leftHandLandmarks,
                LEFT_HAND_BONES,
                false,
                this.CONFIG.FINGER_LERP_FACTOR
            )

            const leftGesture = this.fingerTracker.detectGesture(leftHandLandmarks)
            if (leftGesture !== "none") {
                console.log('Left hand gesture:', leftGesture)
            }
        }

        // Right hand
        if (rightHandLandmarks && rightHandLandmarks.length >= 21) {
            this.fingerTracker.applyFingerRotations(
                rightHandLandmarks,
                RIGHT_HAND_BONES,
                true,
                this.CONFIG.FINGER_LERP_FACTOR
            )

            const rightGesture = this.fingerTracker.detectGesture(rightHandLandmarks)
            if (rightGesture !== "none") {
                console.log('Right hand gesture:', rightGesture)
            }
        }
    }

    /**
     * Main motion calculation function
     */
    motionCalculate(holisticResult: HolisticLandmarkerResult) {
        if (!this.model) return

        const leftHandLandmarks = holisticResult.leftHandLandmarks?.[0] || []
        const rightHandLandmarks = holisticResult.rightHandLandmarks?.[0] || []

        // Process finger tracking
        this.processHandTracking(leftHandLandmarks, rightHandLandmarks)

        // ... rest of body tracking code ...
    }

    /**
     * Get bone by name
     */
    getBone(boneName: string): THREE.Bone | undefined {
        return this.boneMap.get(boneName)
    }

    /**
     * Helper to visualize hand landmarks (for debugging)
     */
    createHandDebugVisual(handLandmarks: NormalizedLandmark[], isRight: boolean): THREE.Group {
        const group = new THREE.Group()
        
        // Create spheres for each landmark
        handLandmarks.forEach((landmark, i) => {
            const geometry = new THREE.SphereGeometry(0.01, 8, 8)
            const material = new THREE.MeshBasicMaterial({ 
                color: isRight ? 0xff0000 : 0x0000ff 
            })
            const sphere = new THREE.Mesh(geometry, material)
            sphere.position.set(landmark.x, landmark.y, landmark.z)
            group.add(sphere)
        })

        // Create lines for connections
        const lineGeometry = new THREE.BufferGeometry()
        const positions: number[] = []

        Object.values(HAND_CONNECTIONS).forEach(indices => {
            for (let i = 0; i < indices.length - 1; i++) {
                const start = handLandmarks[indices[i]]
                const end = handLandmarks[indices[i + 1]]
                positions.push(start.x, start.y, start.z)
                positions.push(end.x, end.y, end.z)
            }
        })

        lineGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
        const lineMaterial = new THREE.LineBasicMaterial({ color: 0xffffff })
        const lines = new THREE.LineSegments(lineGeometry, lineMaterial)
        group.add(lines)

        return group
    }
}