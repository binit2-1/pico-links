import PublicShell from "@/components/public-shell"
import UrlInput from "@/components/url-input"

const page = () => {
  return (
    <PublicShell dark>
      <h1 className="sr-only">PicoLinks: shorten every link</h1>
      <UrlInput />
    </PublicShell>
  )
}

export default page
