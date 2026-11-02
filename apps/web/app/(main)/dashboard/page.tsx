"use client"
import { STATS } from "@/lib/constants"
import { authService } from "@/services/auth.service"
import { statService } from "@/services/stats.service"
import { useEffect, useState } from "react"

export default function DashboardPage() {
  const [clickCount, setValue] = useState<number | null>(null)
  
  const fetchClickCount = async() => {
    try {
      const {id} = await authService.me()
      const {click_count} = await statService.stats(id)
      setValue(click_count)
    } catch (error) {
      console.error("failed to fetch click count", error)
    }
  }

  useEffect(() => {
    fetchClickCount()
  },[])

  // Start from the placeholder cards, then fill in the click count once it has loaded.
  const cards = STATS.map((card) =>
    card.label === "Clicks" && clickCount !== null
      ? { ...card, value: String(clickCount) }
      : card
  )

  return (
    <div className="grid gap-4 p-4 sm:grid-cols-2 sm:gap-6 sm:p-6">
      {cards.map(({ label, value, suffix, tone }) => (
        <section
          key={label}
          aria-label={label}
          className="border-b-2 border-dashed bg-white p-5 sm:p-6"
          style={{ borderColor: tone }}
        >
          <h2 className="text-xs tracking-widest text-neutral-600 uppercase">{label}</h2>
          <p className="mt-6 flex items-baseline gap-2 font-display text-neutral-900 sm:mt-10">
            <span className="text-5xl">{value}</span>
            {suffix && <span className="text-base text-neutral-600">{suffix}</span>}
          </p>
        </section>
      ))}
    </div>
  )
}
