import type { ComponentType } from "react"
import {
  SiAndroid,
  SiApple,
  SiBluesky,
  SiBrave,
  SiDevdotto,
  SiDiscord,
  SiDuckduckgo,
  SiFacebook,
  SiFirefoxbrowser,
  SiGithub,
  SiGmail,
  SiGoogle,
  SiGooglechrome,
  SiInstagram,
  SiIos,
  SiLinux,
  SiMastodon,
  SiMedium,
  SiOpera,
  SiProducthunt,
  SiReddit,
  SiSafari,
  SiSubstack,
  SiTelegram,
  SiThreads,
  SiUbuntu,
  SiVivaldi,
  SiWhatsapp,
  SiX,
  SiYcombinator,
  SiYoutube,
} from "@icons-pack/react-simple-icons"
import {
  DesktopIcon,
  DeviceMobileIcon,
  DeviceTabletIcon,
  EnvelopeSimpleIcon,
  GlobeIcon,
  LinkIcon,
  MagnifyingGlassIcon,
  QuestionIcon,
  RobotIcon,
  ShareNetworkIcon,
  UsersThreeIcon,
  WindowsLogoIcon,
} from "@phosphor-icons/react/dist/ssr"

export type MetricKind = "referrer" | "channel" | "country" | "browser" | "os" | "device" | "link"

const regionNames = typeof Intl.DisplayNames === "function" ? new Intl.DisplayNames(undefined, { type: "region" }) : null

const DEVICE_LABELS: Record<string, string> = { desktop: "Desktop", mobile: "Mobile", tablet: "Tablet", bot: "Bot", other: "Other" }

export const metricLabel = (kind: MetricKind, label: string) => {
  if (kind === "country" && /^[A-Z]{2}$/.test(label)) {
    try {
      return regionNames?.of(label) ?? label
    } catch {
      return label
    }
  }
  if (kind === "device") return DEVICE_LABELS[label] ?? label
  return label
}

type Icon = ComponentType<{ className?: string; color?: string; "aria-hidden"?: boolean }>

// mono draws in the text color, so black logos (Apple, X, GitHub) survive dark mode.
type Entry = { icon: Icon; tone: "brand" | "mono" }

const brand = (icon: Icon): Entry => ({ icon, tone: "brand" })
const mono = (icon: Icon): Entry => ({ icon, tone: "mono" })

// Simple Icons has no Microsoft or Samsung browser marks; those fall back to the globe.
const BROWSERS: Record<string, Entry> = {
  Chrome: brand(SiGooglechrome),
  "Headless Chrome": brand(SiGooglechrome),
  Safari: brand(SiSafari),
  "Mobile Safari": brand(SiSafari),
  Firefox: brand(SiFirefoxbrowser),
  Opera: brand(SiOpera),
  "Opera Mini": brand(SiOpera),
  "Opera Touch": brand(SiOpera),
  Brave: brand(SiBrave),
  Vivaldi: brand(SiVivaldi),
  DuckDuckGo: brand(SiDuckduckgo),
}

const OPERATING_SYSTEMS: Record<string, Entry> = {
  macOS: mono(SiApple),
  iOS: mono(SiIos),
  Android: brand(SiAndroid),
  Linux: brand(SiLinux),
  Ubuntu: brand(SiUbuntu),
  ChromeOS: brand(SiGooglechrome),
  CrOS: brand(SiGooglechrome),
  Windows: mono(WindowsLogoIcon),
  "Windows Phone": mono(WindowsLogoIcon),
}

const DEVICES: Record<string, Entry> = {
  desktop: mono(DesktopIcon),
  mobile: mono(DeviceMobileIcon),
  tablet: mono(DeviceTabletIcon),
  bot: mono(RobotIcon),
}

const REFERRERS: Record<string, Entry> = {
  "twitter.com": mono(SiX),
  "x.com": mono(SiX),
  "t.co": mono(SiX),
  "news.ycombinator.com": brand(SiYcombinator),
  "reddit.com": brand(SiReddit),
  "github.com": mono(SiGithub),
  "google.com": brand(SiGoogle),
  "mail.google.com": brand(SiGmail),
  "youtube.com": brand(SiYoutube),
  "producthunt.com": brand(SiProducthunt),
  "discord.com": brand(SiDiscord),
  "substack.com": brand(SiSubstack),
  "bsky.app": brand(SiBluesky),
  "threads.net": mono(SiThreads),
  "facebook.com": brand(SiFacebook),
  "instagram.com": brand(SiInstagram),
  "mastodon.social": brand(SiMastodon),
  "medium.com": mono(SiMedium),
  "dev.to": mono(SiDevdotto),
  "t.me": brand(SiTelegram),
  "web.whatsapp.com": brand(SiWhatsapp),
  "duckduckgo.com": brand(SiDuckduckgo),
}

const CHANNELS: Record<string, Entry> = {
  Direct: mono(LinkIcon),
  Search: mono(MagnifyingGlassIcon),
  Social: mono(ShareNetworkIcon),
  Email: mono(EnvelopeSimpleIcon),
  Community: mono(UsersThreeIcon),
  Referral: mono(GlobeIcon),
}

const referrerEntry = (host: string): Entry => {
  if (host === "(direct)") return mono(LinkIcon)
  for (let h = host; h.includes("."); h = h.slice(h.indexOf(".") + 1)) {
    if (REFERRERS[h]) return REFERRERS[h]
  }
  return mono(GlobeIcon)
}

const pick = (kind: MetricKind, label: string): Entry => {
  switch (kind) {
    case "browser":
      return BROWSERS[label] ?? mono(GlobeIcon)
    case "os":
      return OPERATING_SYSTEMS[label] ?? mono(QuestionIcon)
    case "device":
      return DEVICES[label] ?? mono(QuestionIcon)
    case "channel":
      return CHANNELS[label] ?? mono(GlobeIcon)
    case "link":
      return mono(LinkIcon)
    default:
      return referrerEntry(label)
  }
}

export default function MetricIcon({ kind, label }: { kind: MetricKind; label: string }) {
  if (kind === "country") {
    if (!/^[A-Z]{2}$/.test(label)) return <GlobeIcon aria-hidden className="size-4 shrink-0 text-kumo-subtle" />
    return (
      // eslint-disable-next-line @next/next/no-img-element -- static SVG from public/flags
      <img src={`/flags/${label}.svg`} alt="" width={18} height={12} loading="lazy" className="h-3 w-[18px] shrink-0 rounded-[2px] object-cover ring-1 ring-kumo-line" />
    )
  }

  const { icon: Icon, tone } = pick(kind, label)
  return tone === "brand"
    ? <Icon aria-hidden color="default" className="size-4 shrink-0" />
    : <Icon aria-hidden color="currentColor" className="size-4 shrink-0 text-kumo-default" />
}
