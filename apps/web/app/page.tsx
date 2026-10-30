import UrlInput from "@/components/url-input"

const page = () => {
  return (
    <div className="w-full min-h-dvh bg-[#FAFAFA] overflow-x-hidden sm:px-6">
      <main className="mx-auto flex min-h-dvh w-full max-w-5xl items-center justify-center border-neutral-900/15 px-4 py-8 sm:border-x sm:px-6">
        <UrlInput />
      </main>
    </div>
  )
}

export default page
