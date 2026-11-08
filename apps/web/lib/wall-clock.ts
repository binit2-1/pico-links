// The stats API sends local wall-clock times ("2026-11-08T14:00:00") without an offset;
// parsing them as ISO strings would shift them by the browser's offset again.
export const parseWallClock = (s: string) => {
  const [date, time = "00:00:00"] = s.split("T")
  const [y, m, d] = date.split("-").map(Number)
  const [h, min] = time.split(":").map(Number)
  return new Date(y, m - 1, d, h, min)
}
