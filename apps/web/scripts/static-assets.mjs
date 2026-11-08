// Writes flags and the world map to public/ so they load as cached static files
// instead of growing the JS bundle.
import { cpSync, mkdirSync, writeFileSync } from "node:fs"
import { createRequire } from "node:module"
import { dirname, join } from "node:path"

const require = createRequire(import.meta.url)
const publicDir = join(import.meta.dirname, "..", "public")

const flags = dirname(require.resolve("country-flag-icons/package.json"))
mkdirSync(join(publicDir, "flags"), { recursive: true })
cpSync(join(flags, "3x2"), join(publicDir, "flags"), { recursive: true })

const { default: world } = await import("@svg-maps/world")
const bounds = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity }

// Paths use only relative "m" moves and "z". Rounding each relative step would drift,
// so positions are rounded in absolute terms and re-emitted as deltas.
const simplify = (path) => {
  const tokens = path.match(/[mz]|-?\d*\.?\d+(?:e-?\d+)?/gi)
  let x = 0, y = 0, startX = 0, startY = 0, rx = 0, ry = 0, out = "", newSubpath = false
  const q = (n) => Math.round(n * 2) / 2
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i]
    if (t === "z" || t === "Z") {
      out += "z"
      x = startX
      y = startY
      rx = q(x)
      ry = q(y)
      continue
    }
    if (t === "m" || t === "M") {
      newSubpath = true
      continue
    }
    x += Number(t)
    y += Number(tokens[++i])
    const nx = q(x), ny = q(y)
    bounds.minX = Math.min(bounds.minX, nx)
    bounds.minY = Math.min(bounds.minY, ny)
    bounds.maxX = Math.max(bounds.maxX, nx)
    bounds.maxY = Math.max(bounds.maxY, ny)
    if (newSubpath) {
      out += `m${nx - rx},${ny - ry}`
      startX = x
      startY = y
      newSubpath = false
    } else if (nx !== rx || ny !== ry) {
      out += ` ${nx - rx},${ny - ry}`
    } else {
      continue
    }
    rx = nx
    ry = ny
  }
  return out
}
const countries = world.locations.map(({ id, path }) => ({ id: id.toUpperCase(), d: simplify(path) }))
// cropped to the drawn countries; the source viewBox leaves room for Antarctica
const pad = 4
const map = {
  viewBox: [bounds.minX - pad, bounds.minY - pad, bounds.maxX - bounds.minX + 2 * pad, bounds.maxY - bounds.minY + 2 * pad].join(" "),
  countries,
}
mkdirSync(join(publicDir, "maps"), { recursive: true })
writeFileSync(join(publicDir, "maps", "world.json"), JSON.stringify(map))
