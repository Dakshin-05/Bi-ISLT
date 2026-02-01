"use client"
import { HomeFilled, MoonFilled, SettingFilled, SunFilled, ThunderboltFilled } from "@ant-design/icons";
import { ConfigProvider, Menu } from "antd";
import Sider from "antd/es/layout/Sider";
import { useTheme } from "next-themes";
import { useState } from "react";
import { AnimatePresence } from 'framer-motion'
import { useNextJSToAntdTheme } from "./hookes/useCustomTheme";
import SettingsModal from "./components/SettingsModal";
import { useRouter } from "next/navigation";


export default function HeaderLayout() {
    const router = useRouter();
    const { theme, setTheme } = useTheme()
    const { Layout, MenuTheme } = useNextJSToAntdTheme(theme);
    const [SettingsOpened, SetSettingsOpened] = useState(false)
    const [collapsed, setCollapsed] = useState(false);
    
    return <ConfigProvider
        theme={{
            components: {
                Layout: {
                    siderBg: Layout.bg,
                    triggerBg: MenuTheme.itemSelectedBg
                },
                Menu: {
                    colorBgContainer: MenuTheme.bg,
                    colorText: MenuTheme.fg,
                    itemSelectedBg: MenuTheme.itemSelectedBg,
                    itemSelectedColor: MenuTheme.fg,
                    colorBgElevated: MenuTheme.bg,

                },
            }
        }}
    >
        <Sider collapsible collapsed={collapsed} className="z-[100] overflow-y-hidden" onCollapse={(value) => {
            setCollapsed(value);
        }}>
            <div className={!collapsed ? "flex items-center px-1 h-10 w-full" : "flex justify-center items-center  my-2 h-10 w-full"}>
                <p className={`text-center font-bold text-lg text-ForegroundColor`}>
                    {collapsed && "Bi-ISLT"}
                    {!collapsed && "Bi-ISL Translation"}
                </p>

                {!collapsed && <button className="ml-auto text-2xl text-ForegroundColor" onClick={() => { setTheme(theme == "dark" ? "purple" : theme == "purple" ? "light" : "dark") }}>
                    <AnimatePresence >
                        {theme == "light" ? <SunFilled /> : theme == "dark" ? <MoonFilled /> : <ThunderboltFilled />}
                    </AnimatePresence>
                </button>}

            </div>

            <Menu
                onClick={(el) => {
                    if (el.key === "home") {
                        router.push("/")
                    } else if (el.key === "settings") {
                        SetSettingsOpened(!SettingsOpened);
                    }
                }}
                style={{ height: "100%", borderRight: 0 }}
                mode="inline"
                items={[
                    {
                        key: "home",
                        label: "Home",
                        icon: <HomeFilled />,
                    },
                    {
                        key: "settings",
                        label: "Settings",
                        icon: <SettingFilled />,
                    },
                ]}
            />


        </Sider>
        <SettingsModal opened={SettingsOpened} SetOpened={() => SetSettingsOpened(!SettingsOpened)} />
    </ConfigProvider>
}