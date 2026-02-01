"use client"
import { ConfigProvider, Switch, SwitchProps } from "antd";

export default function BISLRadioButton(data: SwitchProps) {
    return (<ConfigProvider
        theme={{
            token: {
                colorPrimary: "" 
            }
        }}
    >
        <Switch {...data} />
    </ConfigProvider>)
}