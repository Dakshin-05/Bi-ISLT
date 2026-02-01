import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface ModelSettings {
    modelPathOrLink: string;
    modelName: string;
}

interface ModelSettingsState {
    modelSettings: ModelSettings;
    setModelSettings: (modelPathOrLink: string, modelName?: string) => void;
}

const useModelSettings = create<ModelSettingsState>()(
    persist(
        (set) => ({
            modelSettings: {
                modelPathOrLink: "Black.bpmx",
                modelName: "Black.bpmx"
            },
            setModelSettings: (modelPathOrLink: string, modelName?: string) => 
                set(() => ({
                    modelSettings: {
                        modelPathOrLink,
                        modelName: modelName || modelPathOrLink
                    }
                }))
        }),
        {
            name: "model-settings",
            version: 1
        }
    )
)

export { useModelSettings }
export type { ModelSettings, ModelSettingsState }