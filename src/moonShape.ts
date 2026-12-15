/**
 * Signed terminator used by both the big moon and the small glyphs.
 * +1 is new (disk dark), 0 is quarter, −1 is full.
 * `phaseAngleDeg` is astronomy-engine's phase angle: 0 = full, 180 = new.
 */
export function terminator(phaseAngleDeg: number): number {
  return -Math.cos((phaseAngleDeg * Math.PI) / 180)
}

/** Waxing moons are lit on the right when north is up. */
export function isWaxing(elongationDeg: number): boolean {
  const e = ((elongationDeg % 360) + 360) % 360
  return e <= 180
}

/**
 * SVG path of the sunlit region in a circle centered at (cx, cy).
 * Y grows downward, matching both SVG and canvas.
 */
export function litPath(
  phaseAngleDeg: number,
  elongationDeg: number,
  cx: number,
  cy: number,
  r: number,
): string {
  const k = terminator(phaseAngleDeg)
  const waxing = isWaxing(elongationDeg)
  const rx = Math.max(r * 0.002, Math.abs(k) * r)
  const top = `${cx} ${cy - r}`
  const bottom = `${cx} ${cy + r}`
  if (waxing) {
    const sweepBack = k > 0 ? 0 : 1
    return `M ${top} A ${r} ${r} 0 0 1 ${bottom} A ${rx} ${r} 0 0 ${sweepBack} ${top} Z`
  }
  const sweepBack = k < 0 ? 0 : 1
  return `M ${top} A ${r} ${r} 0 0 0 ${bottom} A ${rx} ${r} 0 0 ${sweepBack} ${top} Z`
}

export function coarsePhaseName(elongationDeg: number): string {
  const e = ((elongationDeg % 360) + 360) % 360
  if (e < 90) return 'Waxing Crescent'
  if (e < 180) return 'Waxing Gibbous'
  if (e < 270) return 'Waning Gibbous'
  return 'Waning Crescent'
}

export function phaseBlurb(name: string, southern: boolean): string {
  const waxingSide = southern ? 'left' : 'right'
  const waningSide = southern ? 'right' : 'left'
  switch (name) {
    case 'New Moon':
      return 'The Moon sits between Earth and the Sun, so the face toward us is in shadow.'
    case 'Waxing Crescent':
      return `The bright part is growing on the ${waxingSide}, not yet half full.`
    case 'First Quarter':
      return `Half lit and still growing — the first quarter, lit on the ${waxingSide}.`
    case 'Waxing Gibbous':
      return `More than half lit, on the way to full. The bright side is the ${waxingSide}.`
    case 'Full Moon':
      return 'The whole face is in sunlight.'
    case 'Waning Gibbous':
      return `Just past full, the light easing off the ${waningSide} side.`
    case 'Last Quarter':
      return `Half lit again, and shrinking. The bright side is the ${waningSide}.`
    case 'Waning Crescent':
      return `The bright part is shrinking on the ${waningSide}, headed for new.`
    default:
      return ''
  }
}
