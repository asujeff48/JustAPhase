export type ZonedParts = {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  second: number
}

function part(
  parts: Intl.DateTimeFormatPart[],
  type: Intl.DateTimeFormatPartTypes,
): number {
  return Number(parts.find((p) => p.type === type)?.value ?? '0')
}

/** Wall-clock fields of `date` in an IANA time zone. */
export function zonedParts(date: Date, timeZone: string): ZonedParts {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date)

  let hour = part(parts, 'hour')
  let day = part(parts, 'day')
  let month = part(parts, 'month')
  let year = part(parts, 'year')
  // Some engines report midnight as 24:00 on the previous date.
  if (hour === 24) {
    hour = 0
    const next = new Date(Date.UTC(year, month - 1, day + 1))
    year = next.getUTCFullYear()
    month = next.getUTCMonth() + 1
    day = next.getUTCDate()
  }

  return {
    year,
    month,
    day,
    hour,
    minute: part(parts, 'minute'),
    second: part(parts, 'second'),
  }
}

/**
 * UTC instant for a wall-clock time in `timeZone`.
 * Month is 1–12. A spring-forward gap lands on the corrected offset.
 */
export function zonedTimeToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  timeZone: string,
): Date {
  let utc = Date.UTC(year, month - 1, day, hour, minute, 0)
  for (let i = 0; i < 4; i++) {
    const p = zonedParts(new Date(utc), timeZone)
    const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second)
    const offset = asUtc - utc
    utc = Date.UTC(year, month - 1, day, hour, minute, 0) - offset
  }
  return new Date(utc)
}

export function startOfLocalDay(when: Date, timeZone: string): Date {
  const p = zonedParts(when, timeZone)
  return zonedTimeToUtc(p.year, p.month, p.day, 0, 0, timeZone)
}

/** Shift the calendar date, keeping the wall-clock hour and minute. */
export function addLocalDays(date: Date, days: number, timeZone: string): Date {
  const p = zonedParts(date, timeZone)
  const shifted = new Date(Date.UTC(p.year, p.month - 1, p.day + days))
  return zonedTimeToUtc(
    shifted.getUTCFullYear(),
    shifted.getUTCMonth() + 1,
    shifted.getUTCDate(),
    p.hour,
    p.minute,
    timeZone,
  )
}

export function addLocalMonths(date: Date, months: number, timeZone: string): Date {
  const p = zonedParts(date, timeZone)
  const shifted = new Date(Date.UTC(p.year, p.month - 1 + months, 1))
  return zonedTimeToUtc(
    shifted.getUTCFullYear(),
    shifted.getUTCMonth() + 1,
    1,
    p.hour,
    p.minute,
    timeZone,
  )
}

export function localDateKey(date: Date, timeZone: string): string {
  const p = zonedParts(date, timeZone)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`
}

export function toDateTimeLocalValue(date: Date, timeZone: string): string {
  const p = zonedParts(date, timeZone)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}`
}

export function fromDateTimeLocalValue(value: string, timeZone: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value)
  if (!match) return null
  const date = zonedTimeToUtc(
    Number(match[1]),
    Number(match[2]),
    Number(match[3]),
    Number(match[4]),
    Number(match[5]),
    timeZone,
  )
  return Number.isNaN(date.getTime()) ? null : date
}

export function formatDateTime(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone,
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)
}

export function formatTime(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)
}

export function formatWeekdayDate(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(date)
}

export function formatMonthYear(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone,
    month: 'long',
    year: 'numeric',
  }).format(date)
}

export function formatZoneName(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    timeZoneName: 'short',
    hour: 'numeric',
  }).formatToParts(date)
  return parts.find((p) => p.type === 'timeZoneName')?.value ?? timeZone
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export function weekdayIndex(date: Date, timeZone: string): number {
  const name = new Intl.DateTimeFormat('en-US', { timeZone, weekday: 'short' }).format(date)
  const index = WEEKDAYS.indexOf(name)
  return index < 0 ? 0 : index
}

export type CalendarCell = {
  date: Date
  day: number
  inMonth: boolean
  key: string
}

export function buildMonthGrid(anchor: Date, timeZone: string): CalendarCell[] {
  const p = zonedParts(anchor, timeZone)
  const first = zonedTimeToUtc(p.year, p.month, 1, 12, 0, timeZone)
  const lead = weekdayIndex(first, timeZone)
  const start = addLocalDays(first, -lead, timeZone)
  const cells: CalendarCell[] = []
  for (let i = 0; i < 42; i++) {
    const date = addLocalDays(start, i, timeZone)
    const parts = zonedParts(date, timeZone)
    cells.push({
      date,
      day: parts.day,
      inMonth: parts.year === p.year && parts.month === p.month,
      key: localDateKey(date, timeZone),
    })
  }
  while (cells.length > 28 && cells.slice(-7).every((cell) => !cell.inMonth)) {
    cells.splice(-7, 7)
  }
  return cells
}

export function formatUntil(target: Date, from: Date): string {
  const ms = target.getTime() - from.getTime()
  const future = ms >= 0
  const abs = Math.abs(ms)
  const minutes = Math.round(abs / 60_000)
  if (minutes < 90) {
    const n = Math.max(1, minutes)
    const unit = n === 1 ? 'minute' : 'minutes'
    return future ? `in ${n} ${unit}` : `${n} ${unit} ago`
  }
  const hours = Math.round(abs / 3_600_000)
  if (hours < 36) {
    const unit = hours === 1 ? 'hour' : 'hours'
    return future ? `in ${hours} ${unit}` : `${hours} ${unit} ago`
  }
  const days = Math.round(abs / 86_400_000)
  const unit = days === 1 ? 'day' : 'days'
  return future ? `in ${days} ${unit}` : `${days} ${unit} ago`
}

export function sameLocalDay(a: Date, b: Date, timeZone: string): boolean {
  return localDateKey(a, timeZone) === localDateKey(b, timeZone)
}
