import { useEffect, useRef, useState } from 'react'
import { searchCities, type CityMatch } from '../geocode'
import type { GeoLocation } from '../types'

type Props = {
  location: GeoLocation
  coords: string
  zoneName: string
  onLocationChange: (location: GeoLocation) => void
  locating: boolean
  onUseMyLocation: () => void
  geoError: string | null
  dateValue: string
  onDateChange: (value: string) => void
  onDateEditing: (editing: boolean) => void
  onNow: () => void
  live: boolean
  onShiftDay: (days: number) => void
  sky: string
  passes: { kind: 'Moonrise' | 'Moonset'; label: string }[]
  missingRise: boolean
  missingSet: boolean
  illumination: string
  age: string
  distance: string
  size: string
  zodiac: string
}

export function PlacePanel({
  location,
  coords,
  zoneName,
  onLocationChange,
  locating,
  onUseMyLocation,
  geoError,
  dateValue,
  onDateChange,
  onDateEditing,
  onNow,
  live,
  onShiftDay,
  sky,
  passes,
  missingRise,
  missingSet,
  illumination,
  age,
  distance,
  size,
  zodiac,
}: Props) {
  const [changingPlace, setChangingPlace] = useState(false)
  const [cityQuery, setCityQuery] = useState('')
  const [matches, setMatches] = useState<CityMatch[]>([])
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (changingPlace) searchRef.current?.focus()
  }, [changingPlace])

  const closeSearch = () => {
    setChangingPlace(false)
    setCityQuery('')
    setMatches([])
    setSearchError(null)
  }

  const pickCity = (city: CityMatch) => {
    onLocationChange({
      latitude: city.latitude,
      longitude: city.longitude,
      label: city.label,
      timeZone: city.timeZone,
    })
    closeSearch()
  }

  const lookUpCity = async () => {
    const query = cityQuery.trim()
    if (query.length < 2) {
      setSearchError('Enter at least 2 letters of a city name.')
      setMatches([])
      return
    }
    setSearching(true)
    setSearchError(null)
    try {
      const results = await searchCities(query)
      setMatches(results)
      if (results.length === 0) {
        setSearchError('No cities found. Try another spelling.')
        return
      }
      if (results.length === 1) pickCity(results[0])
    } catch (err) {
      setMatches([])
      setSearchError(err instanceof Error ? err.message : 'City lookup failed.')
    } finally {
      setSearching(false)
    }
  }

  return (
    <aside className="hud" aria-label="Place and time">
      <div className="panel">
        <header className="place-header">
          <p className="place-kicker">Viewing</p>
          <h2 className="place-title">{location.label}</h2>
          <p className="place-meta">
            <span>{coords}</span>
            <span className="place-meta-sep" aria-hidden="true">
              ·
            </span>
            <span>{zoneName}</span>
          </p>
        </header>

        <div className="place-actions">
          <button
            type="button"
            className="btn ghost place-action"
            onClick={onUseMyLocation}
            disabled={locating}
          >
            {locating ? 'Finding…' : 'Near me'}
          </button>
          <button
            type="button"
            className={`btn place-action${changingPlace ? ' ghost' : ''}`}
            aria-expanded={changingPlace}
            onClick={() => (changingPlace ? closeSearch() : setChangingPlace(true))}
          >
            {changingPlace ? 'Cancel' : 'Change place'}
          </button>
        </div>

        {changingPlace && (
          <div className="place-search">
            <div className="panel-row">
              <label className="field grow">
                <span>Search cities</span>
                <input
                  ref={searchRef}
                  type="search"
                  name="city"
                  autoComplete="off"
                  placeholder="e.g. Chicago, Mumbai, Cairo"
                  value={cityQuery}
                  onChange={(event) => {
                    setCityQuery(event.target.value)
                    setSearchError(null)
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault()
                      void lookUpCity()
                    }
                    if (event.key === 'Escape') closeSearch()
                  }}
                />
              </label>
              <button type="button" className="btn ghost" onClick={() => void lookUpCity()} disabled={searching}>
                {searching ? 'Finding…' : 'Find'}
              </button>
            </div>
            {searchError && <p className="error">{searchError}</p>}
            {matches.length > 1 && (
              <ul className="city-results">
                {matches.map((city) => (
                  <li key={city.id}>
                    <button type="button" className="city-result" onClick={() => pickCity(city)}>
                      <span className="city-result-text">
                        <span className="city-result-name">{city.label}</span>
                        <span className="city-result-detail">{city.detail}</span>
                      </span>
                      <span className="city-result-go">View</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {geoError && <p className="error">{geoError}</p>}

        <div className="panel-row">
          <label className="field grow">
            <span>Date & time</span>
            <input
              type="datetime-local"
              value={dateValue}
              onFocus={() => onDateEditing(true)}
              onBlur={() => onDateEditing(false)}
              onChange={(event) => onDateChange(event.target.value)}
            />
          </label>
          <button type="button" className={`btn${live ? ' ghost' : ''}`} onClick={onNow}>
            Now
          </button>
        </div>
        <div className="day-step">
          <button type="button" className="btn ghost" onClick={() => onShiftDay(-1)}>
            −1 day
          </button>
          <button type="button" className="btn ghost" onClick={() => onShiftDay(1)}>
            +1 day
          </button>
        </div>
        <p className="zone-note">Times in {zoneName}, local to this place.</p>
      </div>

      <div className="panel">
        <p className="place-kicker">In the sky</p>
        <p className="sky-line">{sky}</p>
        {passes.length === 0 ? (
          <p className="rise-line">No moonrise or moonset on this date.</p>
        ) : (
          <ul className="rise-list">
            {missingRise && <li className="is-missing">No moonrise this date</li>}
            {missingSet && <li className="is-missing">No moonset this date</li>}
            {passes.map((pass) => (
              <li key={`${pass.kind}-${pass.label}`}>
                <span>{pass.kind}</span>
                <strong>{pass.label}</strong>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="panel">
        <p className="place-kicker">The moon</p>
        <dl className="facts">
          <div>
            <dt>Illumination</dt>
            <dd>{illumination}</dd>
          </div>
          <div>
            <dt>Moon age</dt>
            <dd>{age}</dd>
          </div>
          <div>
            <dt>Distance</dt>
            <dd>{distance}</dd>
          </div>
          <div>
            <dt>Apparent size</dt>
            <dd>{size} across</dd>
          </div>
          <div>
            <dt>Zodiac</dt>
            <dd>{zodiac}</dd>
          </div>
        </dl>
      </div>
    </aside>
  )
}
