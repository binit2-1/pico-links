import { SkeletonLine } from "@cloudflare/kumo/components/loader"
import { cn } from "@/lib/utils"

// Kumo's SkeletonLine picks a random width and timing during render. Pinning them keeps
// the static export's HTML and the hydrated page identical.
export default function Skeleton({ width = 100, className }: { width?: number; className?: string }) {
  return (
    <SkeletonLine
      minWidth={width}
      maxWidth={width}
      minDuration={1.5}
      maxDuration={1.5}
      minDelay={0}
      maxDelay={0}
      className={cn("rounded-md", className)}
    />
  )
}
