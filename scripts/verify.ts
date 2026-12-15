/**
 * Checks Just a Phase against published moon data.
 *
 * Phase instants: US Naval Observatory, "Dates of Primary Phases of the Moon"
 *   https://aa.usno.navy.mil/data/MoonPhases
 *   December 2026 – January 2027, Universal Time, rounded to the minute.
 * Illumination, name, and Tampa rise/set: timeanddate.com for 15 Dec 2026.
 *   Tampa moonrise 11:39 a.m., moonset 11:30 p.m. Eastern.
 *   Illumination about 36.8% at 4:10 p.m. Eastern, waxing crescent.
 *   December full moon is the Cold Moon; center distance about 356,700 km (supermoon).
 */
import { buildMoonView, listPrincipalPhases, SUPERMOON_KM } from '../src/moon.ts'
import { terminator } from '../src/moonShape.ts'
import { formatDateTime, formatTime, zonedTimeToUtc } from '../src/time.ts'

const TZ = 'America/New_York'
let failed = 0

function check(cond: boolean, message: string) {
  if (cond) {
    console.log(`ok  ${message}`)
  } else {
    failed += 1
    console.error(`FAIL ${message}`)
  }
}

function near(actual: Date, expectedIso: string, minutes: number, label: string) {
  const expected = Date.parse(expectedIso)
  const deltaMin = (actual.getTime() - expected) / 60_000
  const pass = Math.abs(deltaMin) <= minutes
  check(
    pass,
    `${label}: ${actual.toISOString()} vs ${expectedIso} (Δ ${deltaMin.toFixed(2)} min)`,
  )
}

const december = listPrincipalPhases(new Date('2026-12-02T00:00:00Z'), TZ, 3)

function phaseAt(kind: 'new' | 'first' | 'full' | 'last', iso: string) {
  const target = Date.parse(iso)
  const hit = december.find(
    (event) => event.kind === kind && Math.abs(event.time.getTime() - target) < 3 * 86_400_000,
  )
  if (!hit) {
    check(false, `missing ${kind} near ${iso}`)
    return
  }
  near(hit.time, iso, 2, `${kind} ${iso}`)
}

// USNO universal times.
phaseAt('new', '2026-12-09T00:52:00Z')
phaseAt('first', '2026-12-17T05:42:00Z')
phaseAt('full', '2026-12-24T01:28:00Z')
phaseAt('last', '2026-12-30T18:59:00Z')

const january = listPrincipalPhases(new Date('2027-01-01T00:00:00Z'), TZ, 2)
function phaseIn(
  events: ReturnType<typeof listPrincipalPhases>,
  kind: 'new' | 'full',
  iso: string,
) {
  const target = Date.parse(iso)
  const hit = events.find(
    (event) => event.kind === kind && Math.abs(event.time.getTime() - target) < 3 * 86_400_000,
  )
  if (!hit) {
    check(false, `missing ${kind} near ${iso}`)
    return null
  }
  near(hit.time, iso, 2, `${kind} ${iso}`)
  return hit
}

phaseIn(january, 'new', '2027-01-07T20:24:00Z')
const wolf = phaseIn(january, 'full', '2027-01-22T12:17:00Z')

const cold = december.find(
  (event) => event.kind === 'full' && event.time.getUTCFullYear() === 2026 && event.time.getUTCMonth() === 11,
)
check(Boolean(cold), 'December 2026 full moon is in the list')
if (cold) {
  const local = formatDateTime(cold.time, TZ)
  check(local.includes('Dec 23') && local.includes('8:28'), `Palm Harbor full moon reads Dec 23, 8:28 PM (got “${local}”)`)
  check(cold.displayName === 'Cold Moon', `full moon name is Cold Moon (got ${cold.displayName})`)
  check(cold.badges.includes('Supermoon'), `Cold Moon flagged supermoon at ${Math.round(cold.distanceKm)} km`)
  check(!cold.badges.includes('Blue Moon'), 'December full moon is not a blue moon')
  check(
    cold.distanceKm > 350_000 && cold.distanceKm < 360_000,
    `full-moon distance ${Math.round(cold.distanceKm)} km is near timeanddate’s 356,729 km and under ${SUPERMOON_KM}`,
  )
}

if (wolf) {
  check(wolf.displayName === 'Wolf Moon', `January full moon is Wolf Moon (got ${wolf.displayName})`)
  console.log(`    Wolf Moon distance ${Math.round(wolf.distanceKm)} km`)
}

const instant = new Date('2026-12-15T21:10:41Z')
const palm = buildMoonView(instant, 28.07807, -82.76371, TZ, 4)
check(palm.name === 'Waxing Crescent', `phase name is Waxing Crescent (got ${palm.name})`)
check(
  palm.illumination > 0.34 && palm.illumination < 0.4,
  `illumination ${(palm.illumination * 100).toFixed(2)}% is near timeanddate’s 36.8%`,
)
check(palm.ageDays > 6.5 && palm.ageDays < 7.2, `moon age ${palm.ageDays.toFixed(2)} days since Dec 9 new moon`)
check(palm.position.up, 'moon is above the horizon in Palm Harbor at 4:10 p.m.')
check(palm.position.compass === 'southeast', `compass is southeast (got ${palm.position.compass})`)
console.log(
  `    Palm Harbor altitude ${palm.position.altitude.toFixed(1)}°, illumination ${(palm.illumination * 100).toFixed(2)}%, age ${palm.ageDays.toFixed(2)} d, zodiac ${palm.zodiac}`,
)

const tampa = buildMoonView(instant, 27.9506, -82.4572, TZ, 2)
const rise = tampa.rises[0]
const set = tampa.sets[0]
check(Boolean(rise && set), 'Tampa has one moonrise and one moonset on Dec 15')
if (rise) {
  near(rise, '2026-12-15T16:39:00Z', 3, 'Tampa moonrise 11:39 a.m. ET')
  console.log(`    formatted rise ${formatTime(rise, TZ)}`)
}
if (set) {
  near(set, '2026-12-16T04:30:00Z', 3, 'Tampa moonset 11:30 p.m. ET')
  console.log(`    formatted set ${formatTime(set, TZ)}`)
}
if (palm.rises[0] && palm.sets[0]) {
  console.log(
    `    Palm Harbor rise ${formatTime(palm.rises[0], TZ)}, set ${formatTime(palm.sets[0], TZ)}`,
  )
}

const noon = zonedTimeToUtc(2026, 12, 15, 12, 0, TZ)
check(noon.toISOString() === '2026-12-15T17:00:00.000Z', `noon Eastern is 17:00 UTC (got ${noon.toISOString()})`)

const may = listPrincipalPhases(new Date('2026-04-20T00:00:00Z'), TZ, 2)
const mayFulls = may.filter((event) => {
  const local = formatDateTime(event.time, TZ)
  return event.kind === 'full' && local.includes('May') && local.includes('2026')
})
const blues = mayFulls.filter((event) => event.badges.includes('Blue Moon'))
check(mayFulls.length >= 2, `May 2026 has two full moons (found ${mayFulls.length})`)
check(blues.length === 1, `exactly one May full moon is blue (found ${blues.length})`)
if (blues[0] && mayFulls.length >= 2) {
  check(
    blues[0].time.getTime() === mayFulls[mayFulls.length - 1].time.getTime(),
    'the later May full moon is the blue moon',
  )
  console.log(`    blue moon ${formatDateTime(blues[0].time, TZ)}`)
}

const autumn = listPrincipalPhases(new Date('2026-08-01T00:00:00Z'), TZ, 4)
const harvest = autumn.filter((event) => event.badges.includes('Harvest Moon'))
check(harvest.length === 1, `one Harvest Moon in late 2026 (found ${harvest.length})`)
if (harvest[0]) {
  const local = formatDateTime(harvest[0].time, TZ)
  check(local.includes('Sep') && local.includes('2026'), `Harvest Moon falls in September 2026 (got ${local})`)
  console.log(`    harvest ${local} · ${harvest[0].displayName}`)
}

check(Math.abs(terminator(0) - -1) < 1e-9, 'full moon terminator is fully lit')
check(Math.abs(terminator(180) - 1) < 1e-9, 'new moon terminator is dark')
check(Math.abs(terminator(90)) < 1e-9, 'quarter terminator is a straight line')

if (failed > 0) {
  console.error(`\n${failed} check(s) failed`)
  process.exit(1)
}
console.log('\nAll checks passed.')
