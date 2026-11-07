import type { Metadata } from "next"
import PublicShell from "@/components/public-shell"
import AuthForm from "@/components/auth-form"

export const metadata: Metadata = { title: "Register" }

const page = () => {
  return (
    <PublicShell width="max-w-sm" themed>
      <AuthForm mode="register" />
    </PublicShell>
  )
}

export default page
