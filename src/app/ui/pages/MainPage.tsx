"use client"

import LandingPage from "./LandingPage"

const BISLTitle = ({children}:{children: React.ReactNode}) => {
    return (<p className="text-2xl font-bold">{children}</p>)
}
export default function MainPage() {

    return (<div className="min-h-dvh text-center">
        <LandingPage />
    </div>)
}
