import Navbar from "@/components/navbar"
import UrlInput from "@/components/url-input"

const page = () => {
  return (
    <div className="w-full min-h-dvh bg-[#FAFAFA] overflow-x-hidden sm:px-6">
      <div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col border-neutral-900/15 sm:border-x">
        <Navbar />
        <main className="flex flex-1 items-center justify-center px-4 py-8 sm:px-6">
          <UrlInput />
        </main>
      </div>
    </div>
  )
}

export default page
