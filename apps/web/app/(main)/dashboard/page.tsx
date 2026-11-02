const MAX_TRACKED_LINKS = 10

// Clicks are for the link picked in the sidebar; tracked links is account-wide.
// The API has no endpoint for a user's links yet, so the values are placeholders.
const STATS = [
  { label: "Clicks", value: "—", tone: "#C8B6FF" },
  { label: "Tracked links", value: "—", suffix: `out of ${MAX_TRACKED_LINKS}`, tone: "#B9EBD8" },
]

const page = () => {
  return (
    <div className="grid gap-4 p-4 sm:grid-cols-2 sm:gap-6 sm:p-6">
      {STATS.map(({ label, value, suffix, tone }) => (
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

export default page
