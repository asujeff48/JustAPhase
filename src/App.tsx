import { useEffect, useMemo, useRef, useState } from 'react'
import { PhaseBoard } from './components/PhaseBoard'
import { MoonCanvas } from './components/MoonCanvas'
import { PlacePanel } from './components/PlacePanel'
import { reverseGeocodeLabel } from './geocode'
import {
  buildMoonView,
  formatAge,
  formatArcmin,
  formatCoords,
  formatDistance,
  formatIllumination,
  skyLine,
  type MoonViewModel,
  type PrincipalEvent,
} from './moon'
import { phaseBlurb } from './moonShape'
import {
  addLocalDays,
  formatDateTime,
  formatTime,
  formatUntil,
  formatZoneName,
  fromDateTimeLocalValue,
  sameLocalDay,
  toDateTimeLocalValue,
} from './time'
import { PALM_HARBOR, placeTimeZone, type GeoLocation } from './types'
import './App.css'

const STORAGE_KEY = 'justaphase:location'

function loadLocation(): GeoLocation {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return PALM_HARBOR
    const saved = JSON.parse(raw) as GeoLocation
    if (
      typeof saved.latitude === 'number' &&
      typeof saved.longitude === 'number' &&
      typeof saved.label === 'string' &&
      saved.label.length > 0
    ) {
      return saved
    }
  } catch {
    // ignore a bad cache
  }
  return PALM_HARBOR
}

function saveLocation(location: GeoLocation) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(location))
  } catch {
    // private mode
  }
}

function cardFor(kind: 'full' | 'new', view: MoonViewModel): { event: PrincipalEvent; kicker: string } {
  if (view.active?.kind === kind) {
    return {
      event: view.active,
      kicker: kind === 'full' ? 'Full moon' : 'New moon',
    }
  }
  if (kind === 'full') return { event: view.nextFull, kicker: 'Next full moon' }
  return { event: view.nextNew, kicker: 'Next new moon' }
}

function badgeList(event: PrincipalEvent): string[] {
  const lead = event.kind === 'full' && event.displayName ? event.displayName : event.title
  return event.badges.filter((badge) => badge !== lead)
}

export default function App() {
  const [location, setLocation] = useState<GeoLocation>(loadLocation)
  const [when, setWhen] = useState(() => new Date())
  const [now, setNow] = useState(() => new Date())
  const [live, setLive] = useState(true)
  const [monthsAhead, setMonthsAhead] = useState(8)
  const [locating, setLocating] = useState(false)
  const [geoError, setGeoError] = useState<string | null>(null)
  const editingTime = useRef(false)
  const choiceRef = useRef(0)
  const moonRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const id = window.setInterval(() => {
      const next = new Date()
      setNow(next)
      if (live && !editingTime.current) setWhen(next)
    }, 30_000)
    return () => window.clearInterval(id)
  }, [live])

  const timeZone = placeTimeZone(location)
  const southern = location.latitude < 0

  const view = useMemo(() => {
    try {
      return buildMoonView(when, location.latitude, location.longitude, timeZone, monthsAhead)
    } catch {
      return null
    }
  }, [when, location.latitude, location.longitude, timeZone, monthsAhead])

  useEffect(() => {
    document.title = view ? `Just a Phase · ${view.name}` : 'Just a Phase'
  }, [view])

  const revealMoon = () => {
    const node = moonRef.current
    if (!node) return
    const rect = node.getBoundingClientRect()
    if (rect.top >= 0 && rect.bottom <= window.innerHeight) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    node.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
  }

  const pickWhen = (date: Date, scroll = false) => {
    setLive(false)
    setWhen(date)
    if (scroll) requestAnimationFrame(revealMoon)
  }

  const chooseLocation = (next: GeoLocation) => {
    choiceRef.current += 1
    setLocating(false)
    setGeoError(null)
    const withZone = {
      ...next,
      timeZone: next.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    }
    setLocation(withZone)
    saveLocation(withZone)
  }

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setGeoError('Geolocation is not available in this browser.')
      return
    }
    const choice = ++choiceRef.current
    setLocating(true)
    setGeoError(null)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        void (async () => {
          const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
          const rough: GeoLocation = {
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            label: 'My location',
            timeZone: zone,
          }
          if (choice !== choiceRef.current) return
          setLocation(rough)
          try {
            const label = await reverseGeocodeLabel(rough.latitude, rough.longitude)
            if (choice !== choiceRef.current) return
            const next = { ...rough, label }
            setLocation(next)
            saveLocation(next)
          } catch {
            if (choice === choiceRef.current) {
              setGeoError('Located you, but could not look up the place name.')
            }
          } finally {
            if (choice === choiceRef.current) setLocating(false)
          }
        })()
      },
      (err) => {
        if (choice !== choiceRef.current) return
        setLocating(false)
        setGeoError(
          err.code === err.PERMISSION_DENIED
            ? 'Location permission is blocked. Allow it for this site, then try Near me again.'
            : 'Could not read your location. Try again, or search for a city.',
        )
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 },
    )
  }

  const passes = [
    ...(view?.rises ?? []).map((date) => ({
      kind: 'Moonrise' as const,
      label: formatTime(date, timeZone),
      at: date.getTime(),
    })),
    ...(view?.sets ?? []).map((date) => ({
      kind: 'Moonset' as const,
      label: formatTime(date, timeZone),
      at: date.getTime(),
    })),
  ]
    .sort((a, b) => a.at - b.at)
    .map(({ kind, label }) => ({ kind, label }))

  const fullCard = view ? cardFor('full', view) : null
  const newCard = view ? cardFor('new', view) : null
  const kicker = live ? 'Right now' : sameLocalDay(when, now, timeZone) ? 'Today' : 'On this date'

  return (
    <div className="app">
      <div className="stars" aria-hidden="true" />
      <div className="shell">
        <header className="hero">
          <div className="hero-top">
            <div className="brand-stack">
              <a className="funapps-home" href="https://funapps.net">
                ← FunApps.net
              </a>
              <p className="brand">Just a Phase</p>
            </div>
            <p className="hero-when">
              <span className="hero-when-label">Date & time</span>
              <strong>{formatDateTime(when, timeZone)}</strong>
            </p>
          </div>
          <h1>
            The moon above <span className="place-name">{location.label}</span>
          </h1>
          <p className="lede">
            Tonight’s moon, the shape of the light, and the full moons still to come — from this
            place, or any date you pick.
          </p>
        </header>

        <div className="layout">
          <section className="moon-block" ref={moonRef} id="moon">
            {view ? (
              <>
                <MoonCanvas
                  phaseAngle={view.phaseAngle}
                  elongation={view.elongation}
                  southern={southern}
                  label={`${view.name}, ${formatIllumination(view.illumination)} illuminated, ${formatAge(view.ageDays)}`}
                />
                <p className="orient">{southern ? 'South is up' : 'North is up'}</p>
                <p className="phase-kicker">{kicker}</p>
                <h2 className="phase-title">{view.name}</h2>
                {view.active?.kind === 'full' && view.active.displayName && (
                  <p className="traditional">{view.active.displayName}</p>
                )}
                {view.active && badgeList(view.active).length > 0 && (
                  <p className="badge-row is-center">
                    {badgeList(view.active).map((badge) => (
                      <span key={badge} className={`badge${badge === 'Blue Moon' ? ' is-blue' : ''}`}>
                        {badge}
                      </span>
                    ))}
                  </p>
                )}
                <p className="phase-stats">
                  <strong>{formatIllumination(view.illumination)}</strong> illuminated
                  <span className="dot" aria-hidden="true">
                    ·
                  </span>
                  {formatAge(view.ageDays)}
                </p>
                <p className="blurb">{phaseBlurb(view.name, southern)}</p>

                <div className="pair">
                  {fullCard && (
                    <button
                      type="button"
                      className="fact-card"
                      onClick={() => pickWhen(fullCard.event.time, true)}
                    >
                      <span className="place-kicker">{fullCard.kicker}</span>
                      <strong>
                        {fullCard.event.displayName && fullCard.event.displayName !== fullCard.event.title
                          ? fullCard.event.displayName
                          : fullCard.event.title}
                      </strong>
                      <span className="fact-when">{formatDateTime(fullCard.event.time, timeZone)}</span>
                      <span className="fact-until">{formatUntil(fullCard.event.time, when)}</span>
                      {badgeList(fullCard.event).length > 0 && (
                        <span className="badge-row">
                          {badgeList(fullCard.event).map((badge) => (
                            <span key={badge} className={`badge${badge === 'Blue Moon' ? ' is-blue' : ''}`}>
                              {badge}
                            </span>
                          ))}
                        </span>
                      )}
                    </button>
                  )}
                  {newCard && (
                    <button
                      type="button"
                      className="fact-card"
                      onClick={() => pickWhen(newCard.event.time, true)}
                    >
                      <span className="place-kicker">{newCard.kicker}</span>
                      <strong>New Moon</strong>
                      <span className="fact-when">{formatDateTime(newCard.event.time, timeZone)}</span>
                      <span className="fact-until">{formatUntil(newCard.event.time, when)}</span>
                    </button>
                  )}
                </div>
              </>
            ) : (
              <p className="error">That date is outside the range this calculator can handle.</p>
            )}
          </section>

          {view && (
            <PlacePanel
              location={location}
              coords={formatCoords(location.latitude, location.longitude)}
              zoneName={formatZoneName(when, timeZone)}
              onLocationChange={chooseLocation}
              locating={locating}
              onUseMyLocation={useMyLocation}
              geoError={geoError}
              dateValue={toDateTimeLocalValue(when, timeZone)}
              onDateChange={(value) => {
                const next = fromDateTimeLocalValue(value, timeZone)
                if (next) pickWhen(next)
              }}
              onDateEditing={(editing) => {
                editingTime.current = editing
              }}
              onNow={() => {
                setLive(true)
                setWhen(new Date())
                setNow(new Date())
              }}
              live={live}
              onShiftDay={(days) => pickWhen(addLocalDays(when, days, timeZone))}
              sky={skyLine(view.position)}
              passes={passes}
              missingRise={view.rises.length === 0}
              missingSet={view.sets.length === 0}
              illumination={formatIllumination(view.illumination)}
              age={formatAge(view.ageDays)}
              distance={formatDistance(view.distanceKm)}
              size={formatArcmin(view.diameterArcmin)}
              zodiac={view.zodiac}
            />
          )}
        </div>

        {view && (
          <PhaseBoard
            when={when}
            now={now}
            timeZone={timeZone}
            southern={southern}
            events={view.events}
            monthsAhead={monthsAhead}
            onShowMore={() => setMonthsAhead((months) => Math.min(14, months + 6))}
            onPickWhen={(date) => pickWhen(date, true)}
          />
        )}

        <footer className="colophon">
          <p>
            Calculated in your browser with{' '}
            <a href="https://github.com/cosinekitty/astronomy">astronomy-engine</a>. No account, no
            API key. Times follow {location.label}.
          </p>
        </footer>
      </div>
    </div>
  )
}
