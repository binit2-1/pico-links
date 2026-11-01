"use client"

import { authService } from "@/services/auth.service"
import { useEffect, useState } from "react"

const page = () => {

  const [user, setUser] = useState<string>("")
  const [loading, setLoading] = useState<boolean>(false)
  const [error, setError] = useState<string>("")

  const handleMe = async() => {
    setLoading(true)
    try {
      const res = await authService.me()
      setUser(res.username)
    } catch (error) {
      setError(error instanceof Error ? error.message : "Failed to get user")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    handleMe()
  }, [])

  return (

    
    <div className="w-screen h-screen flex justify-center items-center font-black">
      {user}
    </div>
  )
}

export default page