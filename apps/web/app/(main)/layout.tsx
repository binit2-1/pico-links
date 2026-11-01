"use client"

import Loader from "@/components/ui/loader";
import { authService } from "@/services/auth.service";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function Layout({children}: {children: React.ReactNode}) {
    const router = useRouter()
    const [ready, setReady] = useState<boolean>(false)

    const checkUser = async() => {
        try {
            await authService.me()
            setReady(true)
        } catch (error) {
            router.replace('login')
        }
    }

    useEffect(() => {
        checkUser()
    })

    if (!ready) return( 
        <div className="flex w-screen h-screen justify-center items-center">
            <Loader/>
        </div>
    )

    return(
        <>
            {children}
        </>
    )

}