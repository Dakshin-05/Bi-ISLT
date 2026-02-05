"use client"
import { HomeFilled, MoonFilled, SettingFilled, SunFilled, ThunderboltFilled, TranslationOutlined } from "@ant-design/icons";
import { ConfigProvider, Menu } from "antd";
import Sider from "antd/es/layout/Sider";
import { useTheme } from "next-themes";
import { useState } from "react";
import { AnimatePresence, motion } from 'framer-motion'
import { useNextJSToAntdTheme } from "./hookes/useCustomTheme";
import SettingsModal from "./components/SettingsModal";
import { useRouter } from "next/navigation";


export default function HeaderLayout() {
    const router = useRouter();
    const { theme, setTheme } = useTheme()
    const { Layout, MenuTheme } = useNextJSToAntdTheme(theme);
    const [SettingsOpened, SetSettingsOpened] = useState(false)
    const [collapsed, setCollapsed] = useState(false);
    
    const getThemeGradient = () => {
        switch(theme) {
            case 'dark':
                return 'from-slate-900 to-indigo-950';
            case 'purple':
                return 'from-purple-950 to-indigo-950';
            case 'light':
                return 'from-slate-100 to-indigo-100';
            default:
                return 'from-slate-900 to-indigo-950';
        }
    };
    
    return <ConfigProvider
        theme={{
            components: {
                Layout: {
                    siderBg: 'transparent',
                    triggerBg: 'rgba(99, 102, 241, 0.2)'
                },
                Menu: {
                    colorBgContainer: 'transparent',
                    colorText: theme === 'light' ? '#1e293b' : '#e2e8f0',
                    itemSelectedBg: 'rgba(99, 102, 241, 0.2)',
                    itemSelectedColor: theme === 'light' ? '#4f46e5' : '#a5b4fc',
                    colorBgElevated: theme === 'light' ? 'rgba(255, 255, 255, 0.9)' : 'rgba(15, 23, 42, 0.9)',
                    itemHoverBg: 'rgba(99, 102, 241, 0.1)',
                    itemHoverColor: theme === 'light' ? '#4f46e5' : '#c7d2fe',
                },
            }
        }}
    >
        <Sider 
            collapsible 
            collapsed={collapsed} 
            className="z-[100] overflow-y-hidden relative"
            onCollapse={(value) => {
                setCollapsed(value);
            }}
            style={{
                background: 'transparent'
            }}
        >
            {/* Animated background with gradient */}
            <div className={`absolute inset-0 bg-gradient-to-b ${getThemeGradient()} opacity-95`} />
            
            {/* Subtle grid pattern */}
            <div className="absolute inset-0 opacity-5" style={{
                backgroundImage: `
                    linear-gradient(to right, rgb(99, 102, 241) 1px, transparent 1px),
                    linear-gradient(to bottom, rgb(99, 102, 241) 1px, transparent 1px)
                `,
                backgroundSize: '30px 30px'
            }} />

            {/* Glow effect at top */}
            <div className="absolute top-0 left-0 right-0 h-32 bg-gradient-to-b from-indigo-500/10 to-transparent pointer-events-none" />

            {/* Content */}
            <div className="relative z-10">
                {/* Header Section */}
                <div className={!collapsed ? "flex items-center px-4 h-16 w-full border-b border-white/10" : "flex justify-center items-center my-4 h-16 w-full border-b border-white/10"}>
                    <div className="flex items-center gap-2">
                        {/* Logo/Icon */}
                        <div className={`${collapsed ? 'w-8 h-8' : 'w-10 h-10'} rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg transition-all duration-300`}>
                            <span className="text-white font-black text-sm">ISL</span>
                        </div>
                        
                        {!collapsed && (
                            <motion.div
                                initial={{ opacity: 0, x: -10 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: -10 }}
                                className="flex flex-col"
                            >
                                <p className={`font-black text-base leading-tight ${theme === 'light' ? 'text-slate-900' : 'text-white'}`}>
                                    Bi-ISL
                                </p>
                                <p className={`text-xs font-medium ${theme === 'light' ? 'text-indigo-600' : 'text-indigo-400'}`}>
                                    Translation
                                </p>
                            </motion.div>
                        )}
                    </div>

                    {!collapsed && (
                        <motion.button 
                            initial={{ opacity: 0, scale: 0.8 }}
                            animate={{ opacity: 1, scale: 1 }}
                            whileHover={{ scale: 1.1, rotate: 15 }}
                            whileTap={{ scale: 0.95 }}
                            className={`ml-auto p-2 rounded-lg ${
                                theme === 'light' 
                                    ? 'bg-white/80 text-slate-900 hover:bg-white' 
                                    : 'bg-white/10 text-white hover:bg-white/20'
                            } backdrop-blur-sm transition-all duration-300 border ${
                                theme === 'light' ? 'border-indigo-200' : 'border-white/10'
                            }`}
                            onClick={() => { 
                                setTheme(theme == "dark" ? "purple" : theme == "purple" ? "light" : "dark") 
                            }}
                        >
                            <AnimatePresence mode="wait">
                                <motion.div
                                    key={theme}
                                    initial={{ rotate: -180, opacity: 0 }}
                                    animate={{ rotate: 0, opacity: 1 }}
                                    exit={{ rotate: 180, opacity: 0 }}
                                    transition={{ duration: 0.3 }}
                                >
                                    {theme == "light" ? (
                                        <SunFilled className="text-xl text-amber-500" />
                                    ) : theme == "dark" ? (
                                        <MoonFilled className="text-xl text-blue-400" />
                                    ) : (
                                        <ThunderboltFilled className="text-xl text-purple-400" />
                                    )}
                                </motion.div>
                            </AnimatePresence>
                        </motion.button>
                    )}
                </div>

                {/* Menu Section */}
                <div className="mt-4">
                    <Menu
                        onClick={(el) => {
                            if (el.key === "home") {
                                router.push("/")
                            } else if (el.key === "translate") {
                                router.push("/translate")
                            } else if (el.key === "settings") {
                                SetSettingsOpened(!SettingsOpened);
                            }
                        }}
                        style={{ 
                            height: "100%", 
                            borderRight: 0,
                            background: 'transparent'
                        }}
                        mode="inline"
                        className="border-0"
                        items={[
                            {
                                key: "home",
                                label: (
                                    <span className="flex items-center gap-3 px-2 py-1">
                                        <span className="text-lg">Home</span>
                                    </span>
                                ),
                                icon: (
                                    <div className={`p-2 rounded-lg ${
                                        theme === 'light' 
                                            ? 'bg-indigo-100 text-indigo-600' 
                                            : 'bg-indigo-500/20 text-indigo-400'
                                    }`}>
                                        <HomeFilled />
                                    </div>
                                ),
                            },
                            {
                                key: "translate",
                                label: (
                                    <span className="flex items-center gap-3 px-2 py-1">
                                        <span className="text-lg">Translate</span>
                                    </span>
                                ),
                                icon: (
                                    <div className={`p-2 rounded-lg ${
                                        theme === 'light' 
                                            ? 'bg-purple-100 text-purple-600' 
                                            : 'bg-purple-500/20 text-purple-400'
                                    }`}>
                                        <TranslationOutlined />
                                    </div>
                                ),
                            },
                            // {
                            //     key: "settings",
                            //     label: (
                            //         <span className="flex items-center gap-3 px-2 py-1">
                            //             <span className="text-lg">Settings</span>
                            //         </span>
                            //     ),
                            //     icon: (
                            //         <div className={`p-2 rounded-lg ${
                            //             theme === 'light' 
                            //                 ? 'bg-pink-100 text-pink-600' 
                            //                 : 'bg-pink-500/20 text-pink-400'
                            //         }`}>
                            //             <SettingFilled />
                            //         </div>
                            //     ),
                            // },
                        ]}
                    />
                </div>

                {/* Bottom decorative element */}
                {/* {!collapsed && (
                    <motion.div 
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="absolute bottom-8 left-0 right-0 px-4"
                    >
                        <div className={`p-4 rounded-xl ${
                            theme === 'light'
                                ? 'bg-gradient-to-br from-indigo-50 to-purple-50 border border-indigo-200'
                                : 'bg-gradient-to-br from-indigo-900/30 to-purple-900/30 border border-indigo-500/30'
                        } backdrop-blur-sm`}>
                            <div className="flex items-center gap-2 mb-2">
                                <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                                <span className={`text-xs font-semibold ${
                                    theme === 'light' ? 'text-slate-700' : 'text-gray-300'
                                }`}>
                                    System Active
                                </span>
                            </div>
                            <p className={`text-xs ${
                                theme === 'light' ? 'text-slate-600' : 'text-gray-400'
                            }`}>
                                AI Translation Ready
                            </p>
                        </div>
                    </motion.div>
                )} */}
            </div>
        </Sider>
        <SettingsModal opened={SettingsOpened} SetOpened={() => SetSettingsOpened(!SettingsOpened)} />
    </ConfigProvider>
}