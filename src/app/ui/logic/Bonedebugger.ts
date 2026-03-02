import * as THREE from 'three'

/**
 * BoneDebugger - Utility for debugging bone hierarchy and transformations
 */
export class BoneDebugger {
    private scene: THREE.Scene
    private model: THREE.Group
    private boneHelpers: Map<string, THREE.Object3D> = new Map()
    private skeletonHelper?: THREE.SkeletonHelper

    constructor(scene: THREE.Scene, model: THREE.Group) {
        this.scene = scene
        this.model = model
    }

    /**
     * Log all bones in the model
     */
    logAllBones(): void {
        console.group('🦴 Model Bones')
        
        const bones: { name: string; position: THREE.Vector3; parent: string }[] = []
        
        this.model.traverse((child) => {
            if (child instanceof THREE.Bone) {
                bones.push({
                    name: child.name,
                    position: child.position.clone(),
                    parent: child.parent?.name || 'root'
                })
            }
        })

        console.table(bones)
        console.log(`Total bones: ${bones.length}`)
        console.groupEnd()
    }

    /**
     * Log bone hierarchy as a tree
     */
    logBoneHierarchy(): void {
        console.group('🌲 Bone Hierarchy')
        
        const printBone = (bone: THREE.Bone, indent: number = 0) => {
            const prefix = '  '.repeat(indent) + '└─ '
            console.log(`${prefix}${bone.name}`)
            
            bone.children.forEach((child) => {
                if (child instanceof THREE.Bone) {
                    printBone(child, indent + 1)
                }
            })
        }

        this.model.traverse((child) => {
            if (child instanceof THREE.Bone && !child.parent?.isBone) {
                printBone(child)
            }
        })
        
        console.groupEnd()
    }

    /**
     * Check if model has Mixamo bone naming convention
     */
    verifyMixamoBones(): boolean {
        const requiredBones = [
            'mixamorigHips',
            'mixamorigSpine',
            'mixamorigLeftArm',
            'mixamorigRightArm',
        ]

        const foundBones: string[] = []
        const missingBones: string[] = []

        requiredBones.forEach(boneName => {
            let found = false
            this.model.traverse((child) => {
                if (child instanceof THREE.Bone && child.name === boneName) {
                    foundBones.push(boneName)
                    found = true
                }
            })
            if (!found) {
                missingBones.push(boneName)
            }
        })

        console.group('✅ Mixamo Bone Verification')
        console.log('Found:', foundBones)
        console.log('Missing:', missingBones)
        console.log('Is Mixamo model:', missingBones.length === 0)
        console.groupEnd()

        return missingBones.length === 0
    }

    /**
     * Create visual helpers for all bones
     */
    showBoneHelpers(size: number = 0.05): void {
        this.model.traverse((child) => {
            if (child instanceof THREE.Bone) {
                const geometry = new THREE.SphereGeometry(size, 8, 8)
                const material = new THREE.MeshBasicMaterial({ 
                    color: 0xff0000,
                    transparent: true,
                    opacity: 0.7
                })
                const sphere = new THREE.Mesh(geometry, material)
                
                // Position relative to bone
                child.add(sphere)
                this.boneHelpers.set(child.name, sphere)
            }
        })
        
        console.log(`Created ${this.boneHelpers.size} bone helpers`)
    }

    /**
     * Hide bone helpers
     */
    hideBoneHelpers(): void {
        this.boneHelpers.forEach((helper, boneName) => {
            helper.parent?.remove(helper)
        })
        this.boneHelpers.clear()
    }

    /**
     * Show skeleton helper
     */
    showSkeletonHelper(): void {
        this.model.traverse((child) => {
            if (child instanceof THREE.SkinnedMesh) {
                this.skeletonHelper = new THREE.SkeletonHelper(child)
                this.skeletonHelper.material.linewidth = 2
                this.scene.add(this.skeletonHelper)
            }
        })
    }

    /**
     * Hide skeleton helper
     */
    hideSkeletonHelper(): void {
        if (this.skeletonHelper) {
            this.scene.remove(this.skeletonHelper)
            this.skeletonHelper = undefined
        }
    }

    /**
     * Log bone transformation
     */
    logBoneTransform(boneName: string): void {
        let bone: THREE.Bone | null = null
        
        this.model.traverse((child) => {
            if (child instanceof THREE.Bone && child.name === boneName) {
                bone = child
            }
        })

        if (!bone) {
            console.error(`Bone "${boneName}" not found`)
            return
        }

        console.group(`🎯 Bone: ${boneName}`)
        console.log('Position:', bone.position.toArray())
        console.log('Rotation (Euler):', new THREE.Euler().setFromQuaternion(bone.quaternion).toArray())
        console.log('Rotation (Quaternion):', bone.quaternion.toArray())
        console.log('Scale:', bone.scale.toArray())
        console.log('World Position:', bone.getWorldPosition(new THREE.Vector3()).toArray())
        console.log('World Rotation:', new THREE.Euler().setFromQuaternion(
            bone.getWorldQuaternion(new THREE.Quaternion())
        ).toArray())
        console.groupEnd()
    }

    /**
     * Monitor bone rotations in real-time
     */
    monitorBone(boneName: string, interval: number = 1000): () => void {
        let bone: THREE.Bone | null = null
        
        this.model.traverse((child) => {
            if (child instanceof THREE.Bone && child.name === boneName) {
                bone = child
            }
        })

        if (!bone) {
            console.error(`Bone "${boneName}" not found`)
            return () => {}
        }

        console.log(`📊 Monitoring ${boneName}...`)
        
        const intervalId = setInterval(() => {
            if (!bone) return
            
            const euler = new THREE.Euler().setFromQuaternion(bone.quaternion)
            console.log(`${boneName}: [${
                euler.x.toFixed(2)}, ${
                euler.y.toFixed(2)}, ${
                euler.z.toFixed(2)
            }] rad`)
        }, interval)

        return () => {
            clearInterval(intervalId)
            console.log(`Stopped monitoring ${boneName}`)
        }
    }

    /**
     * Find bones by pattern
     */
    findBones(pattern: string): string[] {
        const matches: string[] = []
        const regex = new RegExp(pattern, 'i')
        
        this.model.traverse((child) => {
            if (child instanceof THREE.Bone && regex.test(child.name)) {
                matches.push(child.name)
            }
        })

        console.log(`Found ${matches.length} bones matching "${pattern}":`)
        matches.forEach(name => console.log(`  - ${name}`))
        
        return matches
    }

    /**
     * Export bone hierarchy as JSON
     */
    exportBoneHierarchy(): string {
        const hierarchy: any = {}
        
        const buildHierarchy = (bone: THREE.Bone, parent: any) => {
            const node = {
                name: bone.name,
                position: bone.position.toArray(),
                rotation: bone.quaternion.toArray(),
                children: [] as any[]
            }
            
            parent.children = parent.children || []
            parent.children.push(node)
            
            bone.children.forEach((child) => {
                if (child instanceof THREE.Bone) {
                    buildHierarchy(child, node)
                }
            })
        }

        this.model.traverse((child) => {
            if (child instanceof THREE.Bone && !child.parent?.isBone) {
                buildHierarchy(child, hierarchy)
            }
        })

        return JSON.stringify(hierarchy, null, 2)
    }

    /**
     * Create labels for bones (requires CSS2DRenderer)
     */
    createBoneLabels(): void {
        // Note: This requires CSS2DRenderer to be added to your scene
        console.warn('createBoneLabels requires CSS2DRenderer. See Three.js examples.')
        
        this.model.traverse((child) => {
            if (child instanceof THREE.Bone) {
                // Create a simple div label
                const label = document.createElement('div')
                label.textContent = child.name
                label.style.position = 'absolute'
                label.style.background = 'rgba(0,0,0,0.7)'
                label.style.color = 'white'
                label.style.padding = '2px 5px'
                label.style.borderRadius = '3px'
                label.style.fontSize = '10px'
                label.style.pointerEvents = 'none'
                
                // You would need to position this based on bone world position
                // This is just a placeholder
                console.log(`Label for ${child.name} would go here`)
            }
        })
    }

    /**
     * Compare two bone states
     */
    compareBoneStates(boneName: string, state1: THREE.Quaternion, state2: THREE.Quaternion): void {
        const angleDiff = state1.angleTo(state2) * (180 / Math.PI)
        
        console.group(`🔄 Bone State Comparison: ${boneName}`)
        console.log('State 1:', state1.toArray())
        console.log('State 2:', state2.toArray())
        console.log(`Angle difference: ${angleDiff.toFixed(2)}°`)
        console.groupEnd()
    }

    /**
     * Reset all bone transformations to default
     */
    resetAllBones(): void {
        this.model.traverse((child) => {
            if (child instanceof THREE.Bone) {
                child.rotation.set(0, 0, 0)
                child.quaternion.set(0, 0, 0, 1)
            }
        })
        console.log('Reset all bone transformations')
    }

    /**
     * Check for missing expected Mixamo bones
     */
    checkMixamoCompleteness(): void {
        const expectedBones = {
            core: ['mixamorigHips', 'mixamorigSpine', 'mixamorigSpine1', 'mixamorigSpine2', 'mixamorigNeck', 'mixamorigHead'],
            leftArm: ['mixamorigLeftShoulder', 'mixamorigLeftArm', 'mixamorigLeftForeArm', 'mixamorigLeftHand'],
            rightArm: ['mixamorigRightShoulder', 'mixamorigRightArm', 'mixamorigRightForeArm', 'mixamorigRightHand'],
            leftLeg: ['mixamorigLeftUpLeg', 'mixamorigLeftLeg', 'mixamorigLeftFoot'],
            rightLeg: ['mixamorigRightUpLeg', 'mixamorigRightLeg', 'mixamorigRightFoot'],
            leftFingers: ['LeftHandThumb1', 'LeftHandIndex1', 'LeftHandMiddle1', 'LeftHandRing1', 'LeftHandPinky1'],
            rightFingers: ['RightHandThumb1', 'RightHandIndex1', 'RightHandMiddle1', 'RightHandRing1', 'RightHandPinky1'],
        }

        const results: Record<string, { found: string[], missing: string[] }> = {}

        Object.entries(expectedBones).forEach(([category, bones]) => {
            const found: string[] = []
            const missing: string[] = []

            bones.forEach(boneName => {
                let exists = false
                this.model.traverse((child) => {
                    if (child instanceof THREE.Bone && child.name.includes(boneName)) {
                        found.push(boneName)
                        exists = true
                    }
                })
                if (!exists) {
                    missing.push(boneName)
                }
            })

            results[category] = { found, missing }
        })

        console.group('📋 Mixamo Bone Completeness Check')
        Object.entries(results).forEach(([category, { found, missing }]) => {
            console.group(`${category}: ${found.length}/${found.length + missing.length}`)
            if (missing.length > 0) {
                console.warn('Missing:', missing)
            }
            console.groupEnd()
        })
        console.groupEnd()
    }
}

/**
 * Quick debug function to add to global scope
 */
export function setupBoneDebugger(scene: THREE.Scene, model: THREE.Group): BoneDebugger {
    const debugger = new BoneDebugger(scene, model)
    
    // Add to window for easy console access
    if (typeof window !== 'undefined') {
        (window as any).boneDebugger = debugger
        console.log('💡 Bone debugger available as window.boneDebugger')
        console.log('Try: boneDebugger.logAllBones()')
    }
    
    return debugger
}