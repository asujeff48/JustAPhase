import { useMemo } from 'react'
import type { PrincipalEvent } from '../moon'
import { phaseAt } from '../moon'
import { MoonGlyph } from './MoonGlyph'
import {
  addLocalMonths,
  buildMonthGrid,
  formatDateTime,
  formatMonthYear,
  formatTime,
  formatUntil,
  formatWeekdayDate,
  localDateKey,
  zonedParts,
  zonedTimeToUtc,
} from '../time'

type Props = {
  when: Date
  now: Date
  timeZone: string
  southern: boolean
  events: PrincipalEvent[]
  monthsAhead: number
  onShowMore: () => void
  onPickWhen: (date: Date) => void
}

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

function headline(event: PrincipalEvent): string {
  if (event.kind === 'full' && event.displayName) return event.displayName
  return event.title
}

function subline(event: PrincipalEvent): string | null {
  if (event.kind !== 'full') return null
  if (event.displayName && event.traditionalName && event.displayName !== event.traditionalName) {
    return `${event.title} · ${event.traditionalName}`
  }
  return event.title
}

function visibleBadges(event: PrincipalEvent): string[] {
  const lead = headline(event)
  return event.badges.filter((badge) => badge !== lead)
}

export function PhaseBoard({
  when,
  now,
  timeZone,
  southern,
  events,
  monthsAhead,
  onShowMore,
  onPickWhen,
}: Props) {
  const cells = useMemo(() => buildMonthGrid(when, timeZone), [when, timeZone])
  const todayKey = localDateKey(now, timeZone)
  const selectedKey = localDateKey(when, timeZone)
  const monthLabel = formatMonthYear(when, timeZone)

  const phaseByDay = useMemo(() => {
    const map = new Map<string, PrincipalEvent>()
    for (const event of events) {
      map.set(localDateKey(event.time, timeZone), event)
    }
    return map
  }, [events, timeZone])

  const glyphs = useMemo(() => {
    const map = new Map<string, { elongation: number; phaseAngle: number }>()
    for (const cell of cells) {
      if (!cell.inMonth) continue
      map.set(cell.key, phaseAt(cell.date))
    }
    return map
  }, [cells])

  const shiftMonth = (delta: number) => {
    const next = addLocalMonths(when, delta, timeZone)
    onPickWhen(next)
  }

  const pickDay = (key: string) => {
    const [year, month, day] = key.split('-').map(Number)
    const clock = zonedParts(when, timeZone)
    onPickWhen(zonedTimeToUtc(year, month, day, clock.hour, clock.minute, timeZone))
  }

  const upcoming = events.filter((event) => event.time.getTime() > when.getTime() - 60_000)
  const nextEvent = upcoming[0]

  return (
    <div className="board">
      <section className="calendar" aria-labelledby="calendar-heading">
        <div className="board-head">
          <h2 id="calendar-heading">Pick a date</h2>
          <div className="month-nav">
            <button type="button" className="btn ghost" onClick={() => shiftMonth(-1)} aria-label="Previous month">
              ‹
            </button>
            <p className="month-name">{monthLabel}</p>
            <button type="button" className="btn ghost" onClick={() => shiftMonth(1)} aria-label="Next month">
              ›
            </button>
          </div>
        </div>
        <div className="cal-weekdays" aria-hidden="true">
          {WEEKDAYS.map((day, index) => (
            <span key={`${day}-${index}`}>{day}</span>
          ))}
        </div>
        <div className="cal-grid" role="grid" aria-label={monthLabel}>
          {cells.map((cell) => {
            const phase = phaseByDay.get(cell.key)
            const glyph = glyphs.get(cell.key)
            const selected = cell.key === selectedKey
            const label = [
              formatWeekdayDate(cell.date, timeZone),
              phase ? headline(phase) : 'Show the moon',
            ].join(', ')
            return (
              <button
                key={cell.key}
                type="button"
                role="gridcell"
                className={[
                  'cal-day',
                  cell.inMonth ? '' : 'is-out',
                  selected ? 'is-selected' : '',
                  cell.key === todayKey ? 'is-today' : '',
                  phase ? 'is-phase' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                aria-pressed={selected}
                aria-label={label}
                onClick={() => pickDay(cell.key)}
              >
                <span className="cal-num">{cell.day}</span>
                {cell.inMonth && glyph && (
                  <MoonGlyph
                    phaseAngle={glyph.phaseAngle}
                    elongation={glyph.elongation}
                    southern={southern}
                    size={18}
                  />
                )}
              </button>
            )
          })}
        </div>
      </section>

      <section className="timeline" aria-labelledby="timeline-heading">
        <div className="board-head">
          <h2 id="timeline-heading">Phases ahead</h2>
          <p className="board-note">New, quarters, and full moons · times in this place</p>
        </div>
        <ol className="phase-list">
          {events.map((event) => {
            const past = event.time.getTime() < when.getTime() - 60_000
            const isNext = nextEvent?.time.getTime() === event.time.getTime()
            const ideal = idealAngles(event.kind)
            return (
              <li key={`${event.kind}-${event.time.toISOString()}`}>
                <button
                  type="button"
                  className={`phase-row${past ? ' is-past' : ''}${isNext ? ' is-next' : ''}`}
                  onClick={() => onPickWhen(event.time)}
                >
                  <MoonGlyph
                    phaseAngle={ideal.phaseAngle}
                    elongation={ideal.elongation}
                    southern={southern}
                    size={36}
                  />
                  <span className="phase-copy">
                    <span className="phase-name">{headline(event)}</span>
                    {subline(event) && <span className="phase-sub">{subline(event)}</span>}
                    {visibleBadges(event).length > 0 && (
                      <span className="badge-row">
                        {visibleBadges(event).map((badge) => (
                          <span key={badge} className={`badge${badge === 'Blue Moon' ? ' is-blue' : ''}`}>
                            {badge}
                          </span>
                        ))}
                      </span>
                    )}
                  </span>
                  <span className="phase-when">
                    <span>{formatWeekdayDate(event.time, timeZone)}</span>
                    <strong>{formatTime(event.time, timeZone)}</strong>
                    <span className="phase-until">{formatUntil(event.time, when)}</span>
                  </span>
                </button>
              </li>
            )
          })}
        </ol>
        {monthsAhead < 14 && (
          <button type="button" className="btn ghost show-more" onClick={onShowMore}>
            Show more months
          </button>
        )}
        <p className="legend">
          Full moons use the traditional monthly names. Harvest Moon is the full moon closest to the
          September equinox, and Hunter&apos;s Moon is the one after it. A Blue Moon is the second full
          moon in the same calendar month here. A Supermoon is a full moon closer than 360,000 km.
          The clock time on a phase is the exact instant, shown in this place&apos;s time zone —{' '}
          {formatDateTime(when, timeZone)} is the moment on the moon above.
        </p>
      </section>
    </div>
  )
}

function idealAngles(kind: PrincipalEvent['kind']): { phaseAngle: number; elongation: number } {
  switch (kind) {
    case 'new':
      return { phaseAngle: 180, elongation: 0 }
    case 'first':
      return { phaseAngle: 90, elongation: 90 }
    case 'full':
      return { phaseAngle: 0, elongation: 180 }
    case 'last':
      return { phaseAngle: 90, elongation: 270 }
  }
}
