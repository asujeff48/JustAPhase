import { useEffect, useRef } from 'react'
import { isWaxing, terminator } from '../moonShape'

type Props = {
  phaseAngle: number
  elongation: number
  southern: boolean
  label: string
}

type Mare = { x: number; y: number; rx: number; ry: number; rot?: number }
type Crater = { x: number; y: number; r: number }

/** Seas, x to the right and y up, north at the top — overlapping so they read as maria, not bubbles. */
const MARIA: Mare[] = [
  { x: -0.38, y: 0.02, rx: 0.34, ry: 0.4, rot: 0.12 },
  { x: -0.06, y: 0.34, rx: 0.2, ry: 0.16, rot: -0.25 },
  { x: 0.16, y: 0.26, rx: 0.13, ry: 0.12, rot: 0.2 },
  { x: 0.26, y: 0.0, rx: 0.15, ry: 0.11, rot: -0.15 },
  { x: 0.52, y: 0.16, rx: 0.09, ry: 0.075, rot: -0.35 },
  { x: 0.38, y: -0.2, rx: 0.11, ry: 0.13, rot: 0.25 },
  { x: -0.1, y: -0.3, rx: 0.16, ry: 0.13, rot: 0.05 },
  { x: -0.36, y: -0.26, rx: 0.09, ry: 0.08 },
]

const CRATERS: Crater[] = [
  { x: -0.1, y: -0.58, r: 0.028 },
  { x: -0.2, y: 0.08, r: 0.026 },
  { x: -0.38, y: 0.06, r: 0.016 },
  { x: -0.04, y: 0.5, r: 0.02 },
  { x: 0.5, y: -0.04, r: 0.016 },
  { x: 0.08, y: -0.42, r: 0.012 },
  { x: -0.28, y: -0.46, r: 0.014 },
  { x: 0.22, y: 0.16, r: 0.012 },
]

function paintSurface(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  lit: boolean,
  elongation: number,
) {
  const waxing = isWaxing(elongation)
  const relief = Math.abs(Math.sin((elongation * Math.PI) / 180))
  const shadowDir = waxing ? -1 : 1

  for (const mare of MARIA) {
    const mx = cx + mare.x * radius
    const my = cy - mare.y * radius
    const reach = Math.max(mare.rx, mare.ry) * radius
    const shade = ctx.createRadialGradient(mx, my, reach * 0.55, mx, my, reach)
    const body = lit ? 'rgba(86, 76, 62, 0.62)' : 'rgba(8, 12, 20, 0.55)'
    const edge = lit ? 'rgba(86, 76, 62, 0)' : 'rgba(8, 12, 20, 0)'
    shade.addColorStop(0, body)
    shade.addColorStop(0.72, body)
    shade.addColorStop(1, edge)
    ctx.beginPath()
    ctx.ellipse(mx, my, mare.rx * radius, mare.ry * radius, mare.rot ?? 0, 0, Math.PI * 2)
    ctx.fillStyle = shade
    ctx.fill()
  }

  for (const crater of CRATERS) {
    const x = cx + crater.x * radius
    const y = cy - crater.y * radius
    const r = crater.r * radius
    ctx.beginPath()
    ctx.arc(x + shadowDir * r * 0.22 * relief, y + r * 0.08 * relief, r * 0.86, 0, Math.PI * 2)
    ctx.fillStyle = lit ? 'rgba(48, 42, 34, 0.72)' : 'rgba(6, 8, 14, 0.55)'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(x - shadowDir * r * 0.08 * relief, y - r * 0.1, r, 0, Math.PI * 2)
    ctx.strokeStyle = lit
      ? `rgba(255, 252, 244, ${0.55 + 0.35 * relief})`
      : 'rgba(210, 218, 230, 0.28)'
    ctx.lineWidth = Math.max(1, r * 0.14)
    ctx.stroke()
  }
}

function traceLit(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  phaseAngle: number,
  elongation: number,
) {
  const k = terminator(phaseAngle)
  const waxing = isWaxing(elongation)
  const rx = Math.max(0.4, Math.abs(k) * radius)
  ctx.beginPath()
  if (waxing) {
    ctx.arc(cx, cy, radius, -Math.PI / 2, Math.PI / 2, false)
    ctx.ellipse(cx, cy, rx, radius, 0, Math.PI / 2, -Math.PI / 2, k > 0)
  } else {
    ctx.arc(cx, cy, radius, -Math.PI / 2, Math.PI / 2, true)
    ctx.ellipse(cx, cy, rx, radius, 0, Math.PI / 2, -Math.PI / 2, k < 0)
  }
  ctx.closePath()
}

function drawMoon(
  ctx: CanvasRenderingContext2D,
  size: number,
  phaseAngle: number,
  elongation: number,
  southern: boolean,
) {
  const cx = size / 2
  const cy = size / 2
  const radius = size * 0.34
  ctx.clearRect(0, 0, size, size)

  ctx.save()
  if (southern) {
    ctx.translate(cx, cy)
    ctx.rotate(Math.PI)
    ctx.translate(-cx, -cy)
  }

  const illum = (1 + Math.cos((phaseAngle * Math.PI) / 180)) / 2
  const glow = ctx.createRadialGradient(cx, cy, radius * 0.75, cx, cy, radius * 1.85)
  glow.addColorStop(0, `rgba(244, 234, 208, ${0.06 + illum * 0.3})`)
  glow.addColorStop(0.5, `rgba(232, 201, 155, ${0.03 + illum * 0.08})`)
  glow.addColorStop(1, 'rgba(232, 201, 155, 0)')
  ctx.fillStyle = glow
  ctx.beginPath()
  ctx.arc(cx, cy, radius * 1.85, 0, Math.PI * 2)
  ctx.fill()

  ctx.save()
  ctx.beginPath()
  ctx.arc(cx, cy, radius, 0, Math.PI * 2)
  ctx.clip()

  const earth = ctx.createRadialGradient(cx - radius * 0.28, cy - radius * 0.34, radius * 0.08, cx, cy, radius)
  earth.addColorStop(0, '#465068')
  earth.addColorStop(0.65, '#262e3e')
  earth.addColorStop(1, '#161c28')
  ctx.fillStyle = earth
  ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2)
  ctx.save()
  ctx.globalAlpha = 0.28
  paintSurface(ctx, cx, cy, radius, false, elongation)
  ctx.restore()

  const waxing = isWaxing(elongation)
  const sunX = waxing ? cx + radius * 0.55 : cx - radius * 0.55
  const lit = ctx.createRadialGradient(sunX, cy - radius * 0.22, radius * 0.2, cx, cy, radius * 1.15)
  lit.addColorStop(0, '#fffdf8')
  lit.addColorStop(0.55, '#f3e7d0')
  lit.addColorStop(1, '#e6d5b4')
  ctx.save()
  traceLit(ctx, cx, cy, radius, phaseAngle, elongation)
  ctx.clip()
  ctx.fillStyle = lit
  ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2)
  paintSurface(ctx, cx, cy, radius, true, elongation)

  const limb = ctx.createRadialGradient(cx, cy, radius * 0.82, cx, cy, radius)
  limb.addColorStop(0, 'rgba(255,255,255,0)')
  limb.addColorStop(1, 'rgba(255, 250, 236, 0.16)')
  ctx.fillStyle = limb
  ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2)
  ctx.restore()

  ctx.restore()

  ctx.beginPath()
  ctx.arc(cx, cy, radius, 0, Math.PI * 2)
  ctx.strokeStyle = `rgba(255, 250, 240, ${0.22 + illum * 0.28})`
  ctx.lineWidth = Math.max(1, size * 0.0016)
  ctx.stroke()

  ctx.restore()
}

export function MoonCanvas({ phaseAngle, elongation, southern, label }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const wrap = wrapRef.current
    const canvas = canvasRef.current
    if (!wrap || !canvas) return

    const paint = () => {
      const css = Math.max(1, Math.round(Math.min(wrap.clientWidth, 560)))
      const dpr = Math.min(window.devicePixelRatio || 1, 3)
      const px = Math.max(1, Math.round(css * dpr))
      canvas.width = px
      canvas.height = px
      canvas.style.width = `${css}px`
      canvas.style.height = `${css}px`
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      drawMoon(ctx, px, phaseAngle, elongation, southern)
    }

    paint()
    const observer = new ResizeObserver(paint)
    observer.observe(wrap)
    return () => observer.disconnect()
  }, [phaseAngle, elongation, southern])

  return (
    <div className="moon-canvas-wrap" ref={wrapRef}>
      <canvas ref={canvasRef} role="img" aria-label={label} />
    </div>
  )
}
