"use client"

import DashboardShell from "@/components/dashboard-shell";
import Loader from "@/components/ui/loader";
import { authService } from "@/services/auth.service";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function Layout({children}: {children: React.ReactNode}) {
    const router = useRouter()
    const [username, setUsername] = useState<string | null>(null)

    useEffect(() => {
        const checkUser = async() => {
            try {
                const user = await authService.me()
                setUsername(user.username)
            } catch {
                router.replace('/login')
            }
        }

        checkUser()
    }, [router])

    if (username === null) return(
        <div className="flex w-screen h-screen justify-center items-center">
            <Loader/>
        </div>
    )

    return <DashboardShell username={username}>{children}</DashboardShell>
}
