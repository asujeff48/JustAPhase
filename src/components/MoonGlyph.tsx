import { litPath } from '../moonShape'

type Props = {
  phaseAngle: number
  elongation: number
  size?: number
  southern?: boolean
  className?: string
}

/** Small crisp moon for the calendar and the phase list. */
export function MoonGlyph({
  phaseAngle,
  elongation,
  size = 28,
  southern = false,
  className,
}: Props) {
  const d = litPath(phaseAngle, elongation, 12, 12, 10)
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      shapeRendering="geometricPrecision"
    >
      <g transform={southern ? 'rotate(180 12 12)' : undefined}>
        <circle cx="12" cy="12" r="10.45" fill="none" stroke="rgba(215,224,239,0.55)" strokeWidth="0.9" />
        <circle cx="12" cy="12" r="10" fill="#1b2434" />
        <path d={d} fill="#f6f1e6" />
      </g>
    </svg>
  )
}
