"use client"
import { useEffect, useRef, useState, useCallback } from 'react'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { BISLButton } from '../components/BISLButton'
import { 
    ArrowsAltOutlined, 
    EyeInvisibleOutlined, 
    EyeOutlined, 
    PauseOutlined, 
    PlayCircleOutlined, 
    SettingFilled, 
    VideoCameraFilled 
} from '@ant-design/icons'
import { BISLDrawer } from "../components/BISLDrawer"
import { FilesetResolver, HolisticLandmarker, Landmark } from "@mediapipe/tasks-vision"
import { SkeletonShow } from "../logic/Skeleton"
import { KeyFrameType, MotionModel, MotionSettingsType, SETTINGS_CONFIGType } from '../logic/MotionModel'
import BISLRadioButton from '../components/BISLRadioButton'
import { useModelSettings } from '../hookes/useModelSettings'
import { InputNumber } from 'antd'
import { HolisticLandmarkerResult, NormalizedLandmark } from "@mediapipe/tasks-vision"

// Type for JSON keypoints data
type JsonKeypoints = {
    pose: number[][][]      // T x 33 x 3
    lhand: number[][][]     // T x 21 x 3
    rhand: number[][][]     // T x 21 x 3
    face: number[][][]      // T x 53 x 3
    poseWorld: number[][][]
}

const FACE_IDXS = [
    // eyebrows
    70,63,105,66,107,336,296,334,293,300,
    // eyes
    33,133,159,145,153,144,
    362,263,386,374,380,373,
    // mouth
    78,95,88,178,87,14,317,402,318,324,
    308,415,310,311,312,13,82,81,80,191,
    // nose
    1,2,98,327,168,
    // jaw
    152,148,176,149,150,136
]

function convertPoseToWorld(
    poseLandmarks: NormalizedLandmark[],
    targetShoulderWidthMeters = 0.4
): Landmark[] {
    if (poseLandmarks.length !== 33) {
        throw new Error("Expected 33 pose landmarks")
    }

    // Choose origin → mid-hip
    const leftHip = poseLandmarks[23]
    const rightHip = poseLandmarks[24]

    const origin = {
        x: (leftHip.x + rightHip.x) / 2,
        y: (leftHip.y + rightHip.y) / 2,
        z: (leftHip.z + rightHip.z) / 2,
    }

    // Compute current shoulder width (normalized)
    const leftShoulder = poseLandmarks[11]
    const rightShoulder = poseLandmarks[12]

    const shoulderWidthNorm = Math.sqrt(
        Math.pow(leftShoulder.x - rightShoulder.x, 2) +
        Math.pow(leftShoulder.y - rightShoulder.y, 2)
    )

    // Avoid divide-by-zero
    const scale = shoulderWidthNorm > 1e-6 
        ? targetShoulderWidthMeters / shoulderWidthNorm 
        : 1.0

    // Convert all landmarks
    const worldLandmarks: Landmark[] = poseLandmarks.map(lm => {
        const cx = lm.x - origin.x
        const cy = lm.y - origin.y
        const cz = lm.z - origin.z

        return {
            x: cx * scale,
            y: cy * scale,
            z: cz * scale,
            visibility: 1
        }
    })

    return worldLandmarks
}

// Helper: Create fake MediaPipe result from JSON frame
function createFakeHolisticResult(frameIndex: number, jsonData: JsonKeypoints): HolisticLandmarkerResult {
    if (!jsonData || frameIndex >= jsonData.pose.length) {
        return { 
            poseWorldLandmarks: [[]], 
            leftHandWorldLandmarks: [[]], 
            rightHandWorldLandmarks: [[]], 
            faceWorldLandmarks: [[]] 
        } as any
    }

    const createLandmark = (xyz: number[]): NormalizedLandmark => ({
        x: xyz[0],
        y: xyz[1],
        z: xyz[2],
        visibility: 1.0,
    })

    // Pose: 33 landmarks
    const pose = jsonData.pose[frameIndex].map(createLandmark)
    const poseWorld = (jsonData.poseWorld === undefined || jsonData.poseWorld.length === 0) 
        ? convertPoseToWorld(pose) 
        : jsonData.poseWorld[frameIndex].map(createLandmark)

    // Hands: 21 each
    const leftHand = jsonData.lhand[frameIndex].map(createLandmark)
    const rightHand = jsonData.rhand[frameIndex].map(createLandmark)

    // Face: Pad 53 to 468
    const face: NormalizedLandmark[] = Array.from(
        { length: 468 },
        () => ({
            x: 0.5,
            y: 0.5,
            z: 0,
            visibility: 0,
        })
    )

    // Map 53 points to correct MediaPipe indices
    for (let i = 0; i < FACE_IDXS.length; i++) {
        const mpIdx = FACE_IDXS[i]
        const jsonIdx = i
        const lm = jsonData.face[frameIndex][jsonIdx]

        if (lm && !isNaN(lm[0]) && !isNaN(lm[1]) && !isNaN(lm[2])) {
            face[mpIdx] = {
                x: lm[0],
                y: lm[1],
                z: lm[2],
                visibility: 1.0
            }
        }
    }

    return {
        poseWorldLandmarks: [poseWorld],
        leftHandWorldLandmarks: [[]],
        rightHandWorldLandmarks: [[]],
        faceWorldLandmarks: [[]],
        poseLandmarks: [pose],
        leftHandLandmarks: [leftHand],
        rightHandLandmarks: [rightHand],
        faceLandmarks: [face],
        faceBlendshapes: [{
            categories: [],
            headIndex: 0,
            headName: "",
        }],
        poseSegmentationMasks: [],
    } as HolisticLandmarkerResult
}

export default function ScenePage() {
    const { modelSettings } = useModelSettings((state) => state)
    const canvasRef = useRef<HTMLCanvasElement>(null)
    
    // Three.js references
    const sceneRef = useRef<THREE.Scene | null>(null)
    const cameraRef = useRef<THREE.PerspectiveCamera | null>(null)
    const rendererRef = useRef<THREE.WebGLRenderer | null>(null)
    const controlsRef = useRef<OrbitControls | null>(null)
    const modelRef = useRef<THREE.Group | null>(null)
    const animationFrameRef = useRef<number | null>(null)

    // Motion capture
    const MotionCap = useRef(new MotionModel()).current

    // State
    const [DrawerStates, setOpen] = useState<{
        VideoDrawerOpened: boolean,
        SettingsDrawerOpened: boolean,
        SkeletonModelOpened: boolean,
    }>({
        VideoDrawerOpened: false,
        SettingsDrawerOpened: false,
        SkeletonModelOpened: false
    })

    const [MotionCaptureSettings, SetMotionCaptureSettings] = useState<MotionSettingsType>({
        BodyCalculate: true,
        LegsCalculate: true,
        ArmsCalculate: true,
        HeadCalculate: true,
        FacialAndEyesCalculate: true
    })

    const [SETTINGS_CONFIG, SetSETTINGS_CONFIG] = useState<SETTINGS_CONFIGType>({
        POSE_Y_SCALE: 0
    })

    const [keypointsJson, setKeypointsJson] = useState<JsonKeypoints | null>(null)
    const [currentFrameIndex, setCurrentFrameIndex] = useState(0)
    const [playbackState, setPlaybackState] = useState({
        isPlaying: false,
        fps: 30
    })
    const [KeyFrames, SetKeyFrames] = useState<KeyFrameType[]>([])

    function OpenDrawer(selected: keyof typeof DrawerStates, value: boolean) {
        const newState: typeof DrawerStates = {
            ...DrawerStates,
        }
        newState[selected] = value
        setOpen(newState)
    }

    const onPlayPause = () => {
        setPlaybackState(s => ({ ...s, isPlaying: !s.isPlaying }))
    }

    // Initialize Three.js scene
    useEffect(() => {
        if (!canvasRef.current) return

        // Scene
        const scene = new THREE.Scene()
        scene.background = new THREE.Color(0x1a1a1a)
        sceneRef.current = scene

        // Camera
        const camera = new THREE.PerspectiveCamera(
            45,
            window.innerWidth / window.innerHeight,
            0.1,
            1000
        )
        camera.position.set(0, 1.5, 3)
        cameraRef.current = camera

        // Renderer
        const renderer = new THREE.WebGLRenderer({
            canvas: canvasRef.current,
            antialias: true,
            alpha: true
        })
        renderer.setSize(window.innerWidth, window.innerHeight)
        renderer.setPixelRatio(window.devicePixelRatio)
        renderer.shadowMap.enabled = true
        renderer.shadowMap.type = THREE.PCFSoftShadowMap
        rendererRef.current = renderer

        // Controls
        const controls = new OrbitControls(camera, renderer.domElement)
        controls.enableDamping = true
        controls.dampingFactor = 0.05
        controls.target.set(0, 1, 0)
        controls.update()
        controlsRef.current = controls

        // Lights
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.5)
        scene.add(ambientLight)

        const directionalLight = new THREE.DirectionalLight(0xffffff, 1)
        directionalLight.position.set(5, 10, 5)
        directionalLight.castShadow = true
        directionalLight.shadow.mapSize.width = 2048
        directionalLight.shadow.mapSize.height = 2048
        directionalLight.shadow.camera.near = 0.5
        directionalLight.shadow.camera.far = 50
        directionalLight.shadow.camera.left = -10
        directionalLight.shadow.camera.right = 10
        directionalLight.shadow.camera.top = 10
        directionalLight.shadow.camera.bottom = -10
        scene.add(directionalLight)

        const hemisphereLight = new THREE.HemisphereLight(0xffffff, 0x444444, 0.6)
        scene.add(hemisphereLight)

        // Ground
        const groundGeometry = new THREE.PlaneGeometry(20, 20)
        const groundMaterial = new THREE.ShadowMaterial({ opacity: 0.3 })
        const ground = new THREE.Mesh(groundGeometry, groundMaterial)
        ground.rotation.x = -Math.PI / 2
        ground.receiveShadow = true
        scene.add(ground)

        // Grid helper
        const gridHelper = new THREE.GridHelper(20, 20, 0x888888, 0x444444)
        scene.add(gridHelper)

        // Animation loop
        const animate = () => {
            animationFrameRef.current = requestAnimationFrame(animate)
            
            if (controlsRef.current) {
                controlsRef.current.update()
            }
            
            if (rendererRef.current && sceneRef.current && cameraRef.current) {
                rendererRef.current.render(sceneRef.current, cameraRef.current)
            }
        }
        animate()

        // Handle window resize
        const handleResize = () => {
            if (cameraRef.current && rendererRef.current) {
                cameraRef.current.aspect = window.innerWidth / window.innerHeight
                cameraRef.current.updateProjectionMatrix()
                rendererRef.current.setSize(window.innerWidth, window.innerHeight)
            }
        }
        window.addEventListener('resize', handleResize)

        // Cleanup
        return () => {
            window.removeEventListener('resize', handleResize)
            if (animationFrameRef.current) {
                cancelAnimationFrame(animationFrameRef.current)
            }
            if (rendererRef.current) {
                rendererRef.current.dispose()
            }
            if (controlsRef.current) {
                controlsRef.current.dispose()
            }
        }
    }, [])

    // Load model
    useEffect(() => {
        if (!sceneRef.current || !modelSettings?.modelPathOrLink) return

        const loader = new GLTFLoader()
        
        loader.load(
            "Remy.glb",
            (gltf) => {
                // Remove old model
                if (modelRef.current) {
                    sceneRef.current?.remove(modelRef.current)
                }

                const model = gltf.scene
                model.scale.set(1, 1, 1)
                model.position.set(0, 0, 0)

                // Enable shadows
                model.traverse((child) => {
                    if (child instanceof THREE.Mesh) {
                        child.castShadow = true
                        child.receiveShadow = true
                    }
                })

                sceneRef.current?.add(model)
                modelRef.current = model

                // Initialize motion capture with the loaded model
                MotionCap.init(model)
                
                console.log('Model loaded successfully', model)
            },
            (progress) => {
                console.log('Loading progress:', (progress.loaded / progress.total * 100).toFixed(2) + '%')
            },
            (error) => {
                console.error('Error loading model:', error)
            }
        )
    }, [modelSettings?.modelPathOrLink])

    // JSON playback loop
    useEffect(() => {
        if (!keypointsJson || keypointsJson.pose.length === 0) return

        let intervalId: NodeJS.Timeout | null = null
        const frameDurationMs = 1000 / playbackState.fps

        if (playbackState.isPlaying) {
            intervalId = setInterval(() => {
                const fakeResult = createFakeHolisticResult(currentFrameIndex, keypointsJson)
                
                // Feed to MotionModel
                if (modelRef.current) {
                    MotionCap.motionCalculate(fakeResult)
                    SetKeyFrames(MotionCap.keyframes)
                }

                // Next frame
                setCurrentFrameIndex(idx => {
                    const nextIdx = (idx + 1) % keypointsJson.pose.length
                    if (nextIdx === 0 && idx !== 0) {
                        setPlaybackState(s => ({ ...s, isPlaying: false }))
                    }
                    return nextIdx
                })
            }, frameDurationMs)
        }

        return () => {
            if (intervalId) clearInterval(intervalId)
        }
    }, [keypointsJson, playbackState.isPlaying, playbackState.fps, currentFrameIndex])

    // Update motion settings
    useEffect(() => {
        MotionCap.setSettings(MotionCaptureSettings)
    }, [MotionCaptureSettings])

    useEffect(() => {
        MotionCap.SETTINGS_CONFIG = SETTINGS_CONFIG
    }, [SETTINGS_CONFIG])

    // Auto-load JSON from localStorage
    useEffect(() => {
        try {
            const savedData = localStorage.getItem('islKeypointsData')
            if (savedData) {
                const parsedData = JSON.parse(savedData) as JsonKeypoints
                console.log('✅ Auto-loaded keypoints from localStorage:', parsedData)
                setKeypointsJson(parsedData)
                setCurrentFrameIndex(0)
                // localStorage.removeItem('islKeypointsData')
            }
        } catch (error) {
            console.error('Error loading keypoints from localStorage:', error)
        }
    }, [])

    return (
        <div className="relative overflow-y-hidden">
            <canvas 
                ref={canvasRef} 
                style={{ width: "100%", height: "100vh" }} 
                className="" 
            />
            
            {/* Controls */}
            <div className="absolute m-2 font-bold text-[20px] flex gap-x-2 right-0 top-0">
                <BISLButton 
                    className="size-[45px]" 
                    onClick={() => canvasRef.current?.requestFullscreen()}
                >
                    <ArrowsAltOutlined />
                </BISLButton>
                <BISLButton 
                    className="size-[45px]" 
                    onClick={() => OpenDrawer("VideoDrawerOpened", true)}
                >
                    <VideoCameraFilled />
                </BISLButton>
                <BISLButton 
                    className="size-[45px]" 
                    onClick={() => OpenDrawer("SettingsDrawerOpened", true)}
                >
                    <SettingFilled />
                </BISLButton>
                <BISLButton 
                    className="size-[45px]" 
                    onClick={onPlayPause}
                >
                    {playbackState.isPlaying ? <PauseOutlined /> : <PlayCircleOutlined />}
                </BISLButton>
            </div>

            {/* Settings Drawer */}
            <BISLDrawer 
                removeBlurButton 
                closable 
                title="Settings" 
                open={DrawerStates.SettingsDrawerOpened} 
                onClose={() => OpenDrawer("SettingsDrawerOpened", false)}
            >
                <p className='text-ForegroundColor text-lg text-center font-bold'>
                    Motion capture settings
                </p>
                <div className='flex justify-around mb-3'>
                    <div className='flex flex-col text-base gap-y-3 text-ForegroundColor'>
                        <p>Move body</p>
                        <p>Move legs</p>
                        <p>Move arms</p>
                        <p>Move head</p>
                        <p>Calculate facial and eyes</p>
                    </div>
                    <div className='flex gap-y-3 flex-col justify-center items-center'>
                        {Object.keys(MotionCaptureSettings).map((el, ind) => (
                            <BISLRadioButton
                                key={ind}
                                checked={MotionCaptureSettings[el as keyof MotionSettingsType]}
                                onChange={() => {
                                    SetMotionCaptureSettings((prevState) => {
                                        const newState = { ...prevState }
                                        const elem = el as keyof MotionSettingsType
                                        newState[elem] = !prevState[elem]
                                        return newState
                                    })
                                }}
                            />
                        ))}
                    </div>
                </div>
                <p className='text-ForegroundColor text-lg text-center font-bold'>Variables</p>
                <div className='flex justify-around mb-3'>
                    <div className='flex flex-col text-base gap-y-3 text-ForegroundColor'>
                        <p>Pose scale</p>
                    </div>
                    <div className='flex gap-y-3 flex-col justify-center items-center'>
                        <InputNumber 
                            type="number" 
                            controls 
                            onChange={(value) => {
                                if (value) {
                                    SetSETTINGS_CONFIG({
                                        ...SETTINGS_CONFIG,
                                        POSE_Y_SCALE: value
                                    })
                                }
                            }} 
                            value={SETTINGS_CONFIG.POSE_Y_SCALE} 
                        />
                    </div>
                </div>
            </BISLDrawer>

            {/* Video Controls Drawer */}
            <BISLDrawer 
                removeBlurButton 
                closable 
                title="Controls"
                open={DrawerStates.VideoDrawerOpened}
                onClose={() => OpenDrawer("VideoDrawerOpened", false)} 
                loading={false}
            >
                <div className='mt-2 flex flex-col gap-y-2'>
                    <InputNumber 
                        type="number" 
                        controls 
                        min={1} 
                        max={60} 
                        value={playbackState.fps} 
                        onChange={(value) => value && setPlaybackState(s => ({ ...s, fps: value }))} 
                        placeholder="FPS (default 30)" 
                    />
                    {keypointsJson && (
                        <p className="text-sm text-gray-400">
                            Loaded: {keypointsJson.pose.length} frames @ {playbackState.fps} FPS 
                            (~{Math.round(keypointsJson.pose.length / playbackState.fps)}s)
                        </p>
                    )}
                </div>
            </BISLDrawer>
        </div>
    )
}