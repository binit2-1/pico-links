"use client"

import DashboardShell from "@/components/dashboard-shell";
import ShellSkeleton from "@/components/dashboard/shell-skeleton";
import { ThemeScope } from "@/components/theme-toggle";
import { authService } from "@/services/auth.service";
import type { UserMe } from "@/types/user";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function Layout({children}: {children: React.ReactNode}) {
    const router = useRouter()
    const [user, setUser] = useState<UserMe | null>(null)

    useEffect(() => {
        const checkUser = async() => {
            try {
                setUser(await authService.me())
            } catch {
                router.replace('/login')
            }
        }

        checkUser()
    }, [router])

    return (
        <>
            <ThemeScope />
            {user === null ? (
                <ShellSkeleton />
            ) : (
                <DashboardShell user={user}>{children}</DashboardShell>
            )}
        </>
    )
}
