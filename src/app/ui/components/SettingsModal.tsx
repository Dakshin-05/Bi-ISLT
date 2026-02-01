"use client"
import { Input, Modal } from "antd"
import { useState, useEffect, useRef } from "react";
import { useModelSettings } from "../hookes/useModelSettings";
//babylon-mmd
import { AssetContainer, Color3, Color4, DirectionalLight, Engine, HemisphericLight, loadAssetContainerAsync, Mesh, MeshBuilder, Scene, ShadowGenerator, Vector3 } from "@babylonjs/core";
import { MmdCamera, MmdMesh, MmdRuntime, VmdLoader } from "babylon-mmd";
import { useMMDModels } from '../hookes/useMMDModels';
import { BISLButton } from './BISLButton';
import { useSavedModel } from "../hookes/useSavedModel";
import { IsUUID } from "../logic/extentions";
import { DeleteFilled } from "@ant-design/icons";

const modalStyles = {
    mask: {
        backdropFilter: 'blur(10px)',
    },
    header: {
        backgroundColor: "var(--menu-layout-bg) !important"
    },
    content: {
        backgroundColor: "var(--menu-layout-bg) !important"
    }
}


export default function SettingsModal({ opened, SetOpened }: { opened: boolean, SetOpened: () => void }) {
    const [SubModalOpened, SetSubModalOpened] = useState(false)
    const { modelSettings, setModelSettings } = useModelSettings((state) => state);
    const { ModelPaths, AddModelPath, GetModelData, RemoveModelPath } = useSavedModel((state) => state);

    //babylon-mmd
    const conv = useRef<HTMLCanvasElement>(null);
    const models = useMMDModels()

    const [engine, setEng] = useState<Engine>();
    const [MMDScene, setMMDScene] = useState<Scene>();
    const [mmdRuntime, setmmdRuntime] = useState<MmdRuntime>();
    const [mmdShadowGenerator, setShadowGenerator] = useState<ShadowGenerator>();
    const [MMDAssetContainer, SetMMDAssetContainer] = useState<AssetContainer>()

    //load mmd model
    const loadMMDModel = async (path?: string, shadowGenerator?: ShadowGenerator) => {
        if (MMDAssetContainer) {

            MMDAssetContainer.removeAllFromScene();
            if (MMDAssetContainer.meshes[0]) {

                for (const mesh of MMDAssetContainer.meshes[0].metadata.meshes) mesh.receiveShadows = false;
                shadowGenerator?.removeShadowCaster(MMDAssetContainer.meshes[0]);
            }

        }
        if (MMDScene) {
            let modelUrl: string;
            if (path && IsUUID(path)) {
                const modelData = await GetModelData(path);
                if (!modelData) throw new Error("Model data not found");
                const blob = new Blob([modelData], { type: "application/octet-stream" });
                modelUrl = URL.createObjectURL(blob);
            } else {
                modelUrl = path ?? "Black.bpmx";
            }
            const mmdMesh = await loadAssetContainerAsync(modelUrl, MMDScene, {
                rootUrl: modelUrl.startsWith("blob:") ? undefined : `${window.location.origin}/model/`,
                pluginExtension: modelUrl.startsWith("blob:") ? ".bpmx" : undefined
            })
                .then((result) => {
                    SetMMDAssetContainer(result);
                    result.addAllToScene();
                    console.log("Load model");
                    return result.meshes[0] as MmdMesh;

                });
            for (const mesh of mmdMesh.metadata.meshes) mesh.receiveShadows = true;
            if (shadowGenerator) shadowGenerator.addShadowCaster(mmdMesh);
        }
    }
    //load animation
    //future function [load custom animation]
    const loadAnimation = async (vmdLoader: VmdLoader, container: AssetContainer, mmdRuntime: MmdRuntime) => {
        const modelMotion = await vmdLoader.loadAsync("model_motion_1", [
            "../animation/Way Back Home Motion.vmd"
        ]);
        var model = mmdRuntime.createMmdModel(container.meshes[0] as Mesh);
        model.addAnimation(modelMotion);
        model.setAnimation("model_motion_1");
        mmdRuntime.playAnimation()
    }

    useEffect(() => {
        if (mmdRuntime && MMDAssetContainer && MMDScene) {
            const vmdLoader = new VmdLoader(MMDScene);
            loadAnimation(vmdLoader, MMDAssetContainer, mmdRuntime);
        }
    }, [MMDAssetContainer])

    useEffect(() => {
        if (SubModalOpened) {
            const engine = new Engine(conv.current!, true);


            const scene = new Scene(engine);

            scene.ambientColor = new Color3(0.5, 0.5, 0.5);
            scene.clearColor = new Color4(0.95, 0.95, 0.95, 1.0);
            const camera = new MmdCamera("mmdCamera", new Vector3(0, 10, 0), scene);
            const mmdRuntime = new MmdRuntime(scene);
            mmdRuntime.register(scene)

            const hemisphericLight = new HemisphericLight("HemisphericLight", new Vector3(0, 1, 0), scene);
            hemisphericLight.intensity = 0.3;
            hemisphericLight.specular.set(0, 0, 0);
            hemisphericLight.groundColor.set(1, 1, 1);

            const directionalLight = new DirectionalLight("DirectionalLight", new Vector3(0.5, -1, 1), scene);
            directionalLight.intensity = 0.7;
            directionalLight.shadowMaxZ = 20;
            directionalLight.shadowMinZ = -15;

            const shadowGenerator = new ShadowGenerator(2048, directionalLight, true, camera);
            shadowGenerator.transparencyShadow = true;
            shadowGenerator.bias = 0.01;

            const ground = MeshBuilder.CreateGround("ground1", { width: 60, height: 60, subdivisions: 2, updatable: false }, scene);
            ground.receiveShadows = true;

            shadowGenerator.addShadowCaster(ground);

            mmdRuntime.setCamera(camera);
            setMMDScene(scene);
            setEng(engine);
            setmmdRuntime(mmdRuntime);
            setShadowGenerator(shadowGenerator);
            engine.runRenderLoop(() => {
                scene.render()
            });
        } else {
            engine?.dispose();
            MMDScene?.dispose()
            MMDAssetContainer?.dispose()
            if (mmdRuntime && MMDScene) mmdRuntime.dispose(MMDScene);
            setEng(undefined);
            setMMDScene(undefined);
            setmmdRuntime(undefined);
            console.log("Disposed all")
        }
    }, [SubModalOpened])
    
    useEffect(() => {
        loadMMDModel(modelSettings?.modelPathOrLink)
    }, [MMDScene])
    
    const SaveSettings = () => {
        SetOpened();
    }
    
    return (<>

        <Modal onCancel={SetOpened} title={<div className="bg-transparent">
            <p className="text-ForegroundColor">Settings</p>
        </div>} footer={
            <div className="flex gap-x-5">
                <BISLButton fillWidth onClick={() => SetOpened()}>Cancel</BISLButton>
                <BISLButton fillWidth onClick={() => SaveSettings()}>Submit</BISLButton>
            </div>
        } open={opened} styles={modalStyles}>
            <div className="flex flex-col gap-y-2">
                <div className="flex justify-center items-center gap-x-3">
                    <p className="text-ForegroundColor">Selected Model</p>
                    <Input value={modelSettings?.modelName} className="max-w-52" readOnly />
                    <BISLButton onClick={() => SetSubModalOpened(true)}>Select Model</BISLButton>
                </div>
            </div>
        </Modal>
        <Modal title={<div className="bg-transparent">
            <p className="text-ForegroundColor">Select Model</p>
        </div>} open={SubModalOpened} styles={modalStyles} onCancel={() => SetSubModalOpened(false)} footer={
            <div className="flex gap-x-5">

                <BISLButton fillWidth onClick={() => SetSubModalOpened(false)}>Cancel</BISLButton>
                <BISLButton disabled fillWidth onClick={() => {

                }}>Submit</BISLButton>
            </div>
        }>
            <div className="flex gap-x-4 h-[500px]">
                <div className="basis-1/2">
                    <input type="file" id="modelUpload" accept=".bpmx" className="hidden" onChange={async (event) => {
                        var file = event.target.files![0];
                        AddModelPath(file);
                    }} />
                    <label htmlFor="modelUpload" className={`block text-center cursor-pointer bg-BackgroundButton w-full my-2 hover:bg-BackgroundHoverButton text-ForegroundButton rounded-md duration-700 p-2 font-bold`}>
                        Add Model
                    </label>
                    <div className="overflow-y-auto max-h-[400px]">
                        {models.map((el, ind) => <div onClick={() => {
                            setModelSettings(el.ModelPath, el.ModelName)
                            loadMMDModel(el.ModelPath, mmdShadowGenerator)
                        }} key={ind} className="bg-BackgroundButton font-bold duration-700 hover:bg-BackgroundHoverButton cursor-pointer text-ForegroundButton p-3">
                            <p>{el.ModelName}</p>
                        </div>)}
                        {ModelPaths.map((el, ind) => <div onClick={async () => {
                            const data = await GetModelData(el.id);

                            if (data && MMDScene) {
                                const blob = new Blob([data]);
                                const url = URL.createObjectURL(blob);
                                setModelSettings(el.id, el.fileName)
                                loadMMDModel(url, mmdShadowGenerator)
                            }
                        }} key={ind} className="bg-BackgroundButton flex justify-between font-bold duration-700 hover:bg-BackgroundHoverButton cursor-pointer text-ForegroundButton p-3">
                            <p>{el.fileName}</p>
                            <DeleteFilled className="hover:text-red-400 duration-500 " onClick={(e) => {
                                e.stopPropagation();
                                setModelSettings("Black.bpmx", "Black.bpmx")
                                RemoveModelPath(el);
                            }} />
                        </div>)}
                    </div>
                </div>
                <div className="basis-1/2 relative">
                    <canvas ref={conv} className="shadow-md rounded-md m-1" style={{ width: '100%', height: '100%' }} />
                </div>
            </div>
        </Modal>
    </>)
}