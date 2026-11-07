import type { Metadata } from "next"
import PublicShell from "@/components/public-shell"
import AuthForm from "@/components/auth-form"

export const metadata: Metadata = { title: "Login" }

const page = () => {
  return (
    <PublicShell width="max-w-sm" themed>
      <AuthForm mode="login" />
    </PublicShell>
  )
}

export default page
