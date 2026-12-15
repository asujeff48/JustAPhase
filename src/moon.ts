import {
  Body,
  EclipticGeoMoon,
  Equator,
  Horizon,
  Illumination,
  Libration,
  MoonPhase,
  NextMoonQuarter,
  Observer,
  SearchMoonPhase,
  SearchMoonQuarter,
  SearchRiseSet,
  Seasons,
} from 'astronomy-engine'
import { coarsePhaseName } from './moonShape'
import { addLocalDays, startOfLocalDay, zonedParts } from './time'

/** Center-to-center distance under which a full moon is flagged a supermoon. */
export const SUPERMOON_KM = 360_000

/** A principal phase keeps its name for this long on either side of the instant. */
export const PHASE_WINDOW_MS = 12 * 60 * 60 * 1000

export type PhaseKind = 'new' | 'first' | 'full' | 'last'

export type PhaseBadge = 'Supermoon' | 'Blue Moon' | 'Harvest Moon' | "Hunter's Moon"

const KIND_BY_QUARTER: PhaseKind[] = ['new', 'first', 'full', 'last']

const PHASE_TITLE: Record<PhaseKind, string> = {
  new: 'New Moon',
  first: 'First Quarter',
  full: 'Full Moon',
  last: 'Last Quarter',
}

const TARGET_LON: Record<PhaseKind, number> = {
  new: 0,
  first: 90,
  full: 180,
  last: 270,
}

/** Traditional names of the full moon by the local month (1 = January). */
const MONTHLY_FULL_NAMES = [
  'Wolf Moon',
  'Snow Moon',
  'Worm Moon',
  'Pink Moon',
  'Flower Moon',
  'Strawberry Moon',
  'Buck Moon',
  'Sturgeon Moon',
  'Corn Moon',
  "Hunter's Moon",
  'Beaver Moon',
  'Cold Moon',
]

const ZODIAC = [
  'Aries',
  'Taurus',
  'Gemini',
  'Cancer',
  'Leo',
  'Virgo',
  'Libra',
  'Scorpio',
  'Sagittarius',
  'Capricorn',
  'Aquarius',
  'Pisces',
]

const COMPASS = [
  'north',
  'northeast',
  'east',
  'southeast',
  'south',
  'southwest',
  'west',
  'northwest',
]

export type PrincipalEvent = {
  kind: PhaseKind
  time: Date
  title: string
  /** Monthly full-moon name (Wolf Moon, Cold Moon, …). */
  traditionalName?: string
  /** Name to lead with. Harvest and Hunter's moons replace the monthly name. */
  displayName?: string
  badges: PhaseBadge[]
  distanceKm: number
}

export type SkyPosition = {
  altitude: number
  azimuth: number
  compass: string
  up: boolean
}

export type MoonViewModel = {
  elongation: number
  /** Illuminated fraction, 0–1. */
  illumination: number
  /** astronomy-engine phase angle: 0 = full, 180 = new. */
  phaseAngle: number
  ageDays: number
  name: string
  /** Principal phase within the naming window, if any. */
  active: PrincipalEvent | null
  distanceKm: number
  /** Geocentric apparent diameter. */
  diameterArcmin: number
  zodiac: string
  position: SkyPosition
  rises: Date[]
  sets: Date[]
  /** One recent phase, then the phases ahead. */
  events: PrincipalEvent[]
  nextNew: PrincipalEvent
  nextFull: PrincipalEvent
}

function sameInstant(a: Date, b: Date): boolean {
  return Math.abs(a.getTime() - b.getTime()) < 120_000
}

function phaseInstant(kind: PhaseKind, from: Date, limitDays: number): Date | null {
  const hit = SearchMoonPhase(TARGET_LON[kind], from, limitDays)
  return hit ? hit.date : null
}

function annotateFullMoon(
  time: Date,
  timeZone: string,
  distanceKm: number,
  harvest: Date[],
  hunter: Date[],
): Pick<PrincipalEvent, 'traditionalName' | 'displayName' | 'badges'> {
  const month = zonedParts(time, timeZone).month
  const traditionalName = MONTHLY_FULL_NAMES[month - 1]
  const badges: PhaseBadge[] = []
  let displayName = traditionalName

  if (harvest.some((d) => sameInstant(d, time))) {
    badges.push('Harvest Moon')
    displayName = 'Harvest Moon'
  } else if (hunter.some((d) => sameInstant(d, time))) {
    badges.push("Hunter's Moon")
    displayName = "Hunter's Moon"
  }

  if (isBlueMoon(time, timeZone)) badges.push('Blue Moon')
  if (distanceKm < SUPERMOON_KM) badges.push('Supermoon')

  return { traditionalName, displayName, badges }
}

/** Second full moon whose local calendar date falls in the same month. */
function isBlueMoon(fullTime: Date, timeZone: string): boolean {
  const prev = phaseInstant('full', new Date(fullTime.getTime() - 60_000), -40)
  if (!prev) return false
  // A real previous full moon is about a month earlier. Reject a hit on this same instant.
  if (fullTime.getTime() - prev.getTime() < 20 * 86_400_000) return false
  const here = zonedParts(fullTime, timeZone)
  const before = zonedParts(prev, timeZone)
  return here.year === before.year && here.month === before.month
}

function harvestPair(year: number): { harvest: Date; hunter: Date } | null {
  const equinox = Seasons(year).sep_equinox.date
  // A lunation is ~29.5 days, so the full moons on either side of the equinox
  // can sit almost that far away. 25 days is not always enough.
  const prev = phaseInstant('full', equinox, -32)
  const next = phaseInstant('full', new Date(equinox.getTime() + 60_000), 32)
  const candidates = [prev, next].filter((date): date is Date => date != null)
  if (candidates.length === 0) return null
  const harvest = candidates.reduce((best, date) =>
    Math.abs(date.getTime() - equinox.getTime()) < Math.abs(best.getTime() - equinox.getTime())
      ? date
      : best,
  )
  const hunter = phaseInstant('full', new Date(harvest.getTime() + 86_400_000), 40)
  if (!hunter) return null
  return { harvest, hunter }
}

export function listPrincipalPhases(
  from: Date,
  timeZone: string,
  monthsAhead: number,
): PrincipalEvent[] {
  const origin = new Date(from.getTime() - 40 * 86_400_000)
  const until = new Date(from.getTime() + (monthsAhead * 31 + 8) * 86_400_000)
  let quarter = SearchMoonQuarter(origin)
  const raw: { kind: PhaseKind; time: Date }[] = []
  for (let i = 0; i < 80 && quarter.time.date < until; i++) {
    raw.push({
      kind: KIND_BY_QUARTER[quarter.quarter] ?? 'new',
      time: quarter.time.date,
    })
    quarter = NextMoonQuarter(quarter)
  }

  const years = new Set<number>()
  for (const event of raw) {
    if (event.kind === 'full') years.add(event.time.getUTCFullYear())
  }
  const harvest: Date[] = []
  const hunter: Date[] = []
  for (const year of years) {
    const pair = harvestPair(year)
    if (!pair) continue
    harvest.push(pair.harvest)
    hunter.push(pair.hunter)
  }

  const events = raw.map((event): PrincipalEvent => {
    const distanceKm = Libration(event.time).dist_km
    const naming =
      event.kind === 'full'
        ? annotateFullMoon(event.time, timeZone, distanceKm, harvest, hunter)
        : { badges: [] as PhaseBadge[] }
    return {
      kind: event.kind,
      time: event.time,
      title: PHASE_TITLE[event.kind],
      distanceKm,
      ...naming,
    }
  })

  const past = events.filter((event) => event.time.getTime() <= from.getTime())
  const future = events.filter((event) => event.time.getTime() > from.getTime())
  const horizon = from.getTime() + monthsAhead * 30.5 * 86_400_000
  const upcoming = future.filter((event) => event.time.getTime() <= horizon)
  const previous = past.length > 0 ? [past[past.length - 1]] : []
  return [...previous, ...upcoming]
}

export function moonPosition(when: Date, latitude: number, longitude: number): SkyPosition {
  const observer = new Observer(latitude, longitude, 0)
  const equ = Equator(Body.Moon, when, observer, true, true)
  const hor = Horizon(when, observer, equ.ra, equ.dec, 'normal')
  const index = ((Math.round(hor.azimuth / 45) % 8) + 8) % 8
  return {
    altitude: hor.altitude,
    azimuth: hor.azimuth,
    compass: COMPASS[index] ?? 'north',
    up: hor.altitude >= -0.4,
  }
}

function eventsOnLocalDay(
  direction: 1 | -1,
  dayStart: Date,
  dayEnd: Date,
  observer: Observer,
): Date[] {
  const found: Date[] = []
  let cursor = dayStart
  for (let i = 0; i < 3; i++) {
    const hit = SearchRiseSet(Body.Moon, observer, direction, cursor, 1.25)
    if (!hit) break
    if (hit.date.getTime() >= dayEnd.getTime()) break
    if (hit.date.getTime() >= dayStart.getTime()) found.push(hit.date)
    cursor = new Date(hit.date.getTime() + 60_000)
  }
  return found
}

export function moonRiseSet(
  when: Date,
  latitude: number,
  longitude: number,
  timeZone: string,
): { rises: Date[]; sets: Date[] } {
  const observer = new Observer(latitude, longitude, 0)
  const dayStart = startOfLocalDay(when, timeZone)
  const dayEnd = addLocalDays(dayStart, 1, timeZone)
  return {
    rises: eventsOnLocalDay(1, dayStart, dayEnd, observer),
    sets: eventsOnLocalDay(-1, dayStart, dayEnd, observer),
  }
}

export function moonZodiac(when: Date): string {
  const lon = ((EclipticGeoMoon(when).lon % 360) + 360) % 360
  return ZODIAC[Math.floor(lon / 30) % 12] ?? 'Aries'
}

function closestWithin(
  when: Date,
  events: PrincipalEvent[],
): PrincipalEvent | null {
  let best: PrincipalEvent | null = null
  let bestAbs = Infinity
  for (const event of events) {
    const abs = Math.abs(event.time.getTime() - when.getTime())
    if (abs < bestAbs) {
      bestAbs = abs
      best = event
    }
  }
  if (!best || bestAbs > PHASE_WINDOW_MS) return null
  return best
}

function requireKind(events: PrincipalEvent[], kind: PhaseKind): PrincipalEvent {
  const found = events.find((event) => event.kind === kind && event.time.getTime() > 0)
  if (!found) {
    throw new Error(`No ${kind} moon in range`)
  }
  return found
}

export function buildMoonView(
  when: Date,
  latitude: number,
  longitude: number,
  timeZone: string,
  monthsAhead = 8,
): MoonViewModel {
  const elongation = ((MoonPhase(when) % 360) + 360) % 360
  const illum = Illumination(Body.Moon, when)
  const lib = Libration(when)
  const prevNew = phaseInstant('new', new Date(when.getTime() - 1_000), -40)
  const ageDays = prevNew ? Math.max(0, (when.getTime() - prevNew.getTime()) / 86_400_000) : 0
  const events = listPrincipalPhases(when, timeZone, monthsAhead)
  const active = closestWithin(when, events)
  const nextNew = requireKind(
    events.filter((event) => event.kind === 'new' && event.time.getTime() > when.getTime()),
    'new',
  )
  const nextFull = requireKind(
    events.filter((event) => event.kind === 'full' && event.time.getTime() > when.getTime()),
    'full',
  )
  const riseSet = moonRiseSet(when, latitude, longitude, timeZone)

  return {
    elongation,
    illumination: illum.phase_fraction,
    phaseAngle: illum.phase_angle,
    ageDays,
    name: active?.title ?? coarsePhaseName(elongation),
    active,
    distanceKm: lib.dist_km,
    diameterArcmin: lib.diam_deg * 60,
    zodiac: moonZodiac(when),
    position: moonPosition(when, latitude, longitude),
    rises: riseSet.rises,
    sets: riseSet.sets,
    events,
    nextNew,
    nextFull,
  }
}

export function formatIllumination(fraction: number): string {
  return `${(fraction * 100).toFixed(1)}%`
}

export function formatAge(days: number): string {
  if (days < 1) {
    const hours = Math.max(0, Math.round(days * 24))
    return hours === 1 ? '1 hour old' : `${hours} hours old`
  }
  return `${days.toFixed(1)} days old`
}

export function formatDistance(km: number): string {
  const miles = km / 1.609344
  return `${Math.round(km).toLocaleString('en-US')} km · ${Math.round(miles).toLocaleString('en-US')} mi`
}

export function formatArcmin(arcmin: number): string {
  return `${arcmin.toFixed(1)}′`
}

export function formatCoords(latitude: number, longitude: number): string {
  const ns = latitude >= 0 ? 'N' : 'S'
  const ew = longitude >= 0 ? 'E' : 'W'
  return `${Math.abs(latitude).toFixed(2)}°${ns} · ${Math.abs(longitude).toFixed(2)}°${ew}`
}

export function skyLine(position: SkyPosition): string {
  const compass = position.compass
  if (position.up) {
    return `${Math.round(position.altitude)}° up · ${compass}`
  }
  return `Below the horizon · ${Math.abs(Math.round(position.altitude))}°`
}

/** Illumination and phase angle at local noon, for calendar glyphs. */
export function phaseAt(when: Date): { elongation: number; phaseAngle: number } {
  const elongation = ((MoonPhase(when) % 360) + 360) % 360
  const phaseAngle = Illumination(Body.Moon, when).phase_angle
  return { elongation, phaseAngle }
}
