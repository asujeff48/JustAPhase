import type { GeoLocation } from './types'

export type CityMatch = GeoLocation & {
  id: number
  detail: string
}

type OpenMeteoResult = {
  id: number
  name: string
  latitude: number
  longitude: number
  country?: string
  admin1?: string
  population?: number
  timezone?: string
}

const US_STATE_ABBREV: Record<string, string> = {
  Alabama: 'AL',
  Alaska: 'AK',
  Arizona: 'AZ',
  Arkansas: 'AR',
  California: 'CA',
  Colorado: 'CO',
  Connecticut: 'CT',
  Delaware: 'DE',
  Florida: 'FL',
  Georgia: 'GA',
  Hawaii: 'HI',
  Idaho: 'ID',
  Illinois: 'IL',
  Indiana: 'IN',
  Iowa: 'IA',
  Kansas: 'KS',
  Kentucky: 'KY',
  Louisiana: 'LA',
  Maine: 'ME',
  Maryland: 'MD',
  Massachusetts: 'MA',
  Michigan: 'MI',
  Minnesota: 'MN',
  Mississippi: 'MS',
  Missouri: 'MO',
  Montana: 'MT',
  Nebraska: 'NE',
  Nevada: 'NV',
  'New Hampshire': 'NH',
  'New Jersey': 'NJ',
  'New Mexico': 'NM',
  'New York': 'NY',
  'North Carolina': 'NC',
  'North Dakota': 'ND',
  Ohio: 'OH',
  Oklahoma: 'OK',
  Oregon: 'OR',
  Pennsylvania: 'PA',
  'Rhode Island': 'RI',
  'South Carolina': 'SC',
  'South Dakota': 'SD',
  Tennessee: 'TN',
  Texas: 'TX',
  Utah: 'UT',
  Vermont: 'VT',
  Virginia: 'VA',
  Washington: 'WA',
  'West Virginia': 'WV',
  Wisconsin: 'WI',
  Wyoming: 'WY',
  'District of Columbia': 'DC',
}

const US_STATE_BY_ABBREV: Record<string, string> = Object.fromEntries(
  Object.entries(US_STATE_ABBREV).map(([name, code]) => [code, name]),
)

const US_STATE_NAMES = Object.keys(US_STATE_ABBREV).sort((a, b) => b.length - a.length)

const COUNTRY_HINTS = [
  'United States',
  'United Kingdom',
  'New Zealand',
  'South Africa',
  'South Korea',
  'Costa Rica',
  'Italy',
  'France',
  'Spain',
  'Germany',
  'Canada',
  'Mexico',
  'Brazil',
  'Japan',
  'China',
  'India',
  'Australia',
  'Ireland',
  'Portugal',
  'Greece',
  'Egypt',
  'Netherlands',
].sort((a, b) => b.length - a.length)

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

type ParsedPlace = { name: string; stateCode?: string; countryHint?: string }

export function parsePlaceQuery(query: string): ParsedPlace {
  const trimmed = query.trim().replace(/\s+/g, ' ')
  if (!trimmed) return { name: '' }

  const abbrev = trimmed.match(/^(.+?)[, ]+([A-Za-z]{2})$/)
  if (abbrev) {
    const code = abbrev[2].toUpperCase()
    if (US_STATE_BY_ABBREV[code]) return { name: abbrev[1].trim(), stateCode: code }
  }

  for (const stateName of US_STATE_NAMES) {
    const match = trimmed.match(new RegExp(`^(.+?)[, ]+${escapeRegExp(stateName)}$`, 'i'))
    if (match) return { name: match[1].trim(), stateCode: US_STATE_ABBREV[stateName] }
  }

  for (const country of COUNTRY_HINTS) {
    const match = trimmed.match(new RegExp(`^(.+?)[, ]+${escapeRegExp(country)}$`, 'i'))
    if (match) return { name: match[1].trim(), countryHint: country }
  }

  return { name: trimmed }
}

function usStateCode(stateNameOrCode?: string): string | undefined {
  if (!stateNameOrCode) return undefined
  const trimmed = stateNameOrCode.trim()
  if (/^[A-Za-z]{2}$/.test(trimmed)) return trimmed.toUpperCase()
  const iso = trimmed.match(/^US-([A-Z]{2})$/i)
  if (iso) return iso[1].toUpperCase()
  return US_STATE_ABBREV[trimmed]
}

function formatUsPlace(place: string, stateNameOrCode?: string): string {
  const code = usStateCode(stateNameOrCode)
  if (code) return `${place}, ${code}`
  if (stateNameOrCode) return `${place}, ${stateNameOrCode}`
  return place
}

async function fetchOpenMeteo(name: string): Promise<OpenMeteoResult[]> {
  const url = new URL('https://geocoding-api.open-meteo.com/v1/search')
  url.searchParams.set('name', name)
  url.searchParams.set('count', '16')
  url.searchParams.set('language', 'en')
  url.searchParams.set('format', 'json')
  const response = await fetch(url)
  if (!response.ok) throw new Error('City lookup failed. Try again in a moment.')
  const data = (await response.json()) as { results?: OpenMeteoResult[] }
  return data.results ?? []
}

/** Look up cities by name. No API key — Open-Meteo geocoding. */
export async function searchCities(query: string, limit = 6): Promise<CityMatch[]> {
  const trimmed = query.trim()
  if (trimmed.length < 2) return []
  const parsed = parsePlaceQuery(trimmed)
  if (parsed.name.length < 2) return []

  let results = await fetchOpenMeteo(parsed.name)
  if (results.length === 0 && parsed.name !== trimmed) {
    results = await fetchOpenMeteo(trimmed)
  }

  if (parsed.stateCode) {
    const inState = results.filter((r) => usStateCode(r.admin1) === parsed.stateCode)
    if (inState.length > 0) results = inState
  } else if (parsed.countryHint) {
    const hint = parsed.countryHint.toLowerCase()
    const inCountry = results.filter((r) => (r.country ?? '').toLowerCase().includes(hint))
    if (inCountry.length > 0) results = inCountry
  }

  const sorted = [...results].sort((a, b) => (b.population ?? 0) - (a.population ?? 0))
  const major = sorted.filter((r) => (r.population ?? 0) >= 15_000)
  const chosen = (major.length > 0 ? major : sorted).slice(0, limit)

  return chosen.map((result) => {
    const isUs = result.country === 'United States' || result.country === 'USA'
    const label = isUs
      ? formatUsPlace(result.name, result.admin1)
      : result.country
        ? `${result.name}, ${result.country}`
        : result.name
    const detail = [result.admin1, result.country].filter(Boolean).join(', ')
    return {
      id: result.id,
      latitude: result.latitude,
      longitude: result.longitude,
      label,
      detail: detail || label,
      timeZone: result.timezone,
    }
  })
}

type PhotonProps = {
  name?: string
  city?: string
  town?: string
  village?: string
  state?: string
  country?: string
  countrycode?: string
  type?: string
}

async function reversePhoton(latitude: number, longitude: number): Promise<string | null> {
  const url = new URL('https://photon.komoot.io/reverse')
  url.searchParams.set('lat', String(latitude))
  url.searchParams.set('lon', String(longitude))
  const response = await fetch(url)
  if (!response.ok) return null
  const data = (await response.json()) as { features?: Array<{ properties?: PhotonProps }> }
  const props = data.features?.[0]?.properties
  if (!props) return null
  const place = props.city || props.town || props.village || props.name
  if (!place) return null
  if (props.countrycode?.toUpperCase() === 'US') return formatUsPlace(place, props.state)
  if (props.country && props.country !== place) return `${place}, ${props.country}`
  return place
}

async function reverseBigData(latitude: number, longitude: number): Promise<string | null> {
  const url = new URL('https://api.bigdatacloud.net/data/reverse-geocode-client')
  url.searchParams.set('latitude', String(latitude))
  url.searchParams.set('longitude', String(longitude))
  url.searchParams.set('localityLanguage', 'en')
  const response = await fetch(url)
  if (!response.ok) return null
  const data = (await response.json()) as {
    city?: string
    locality?: string
    principalSubdivision?: string
    principalSubdivisionCode?: string
    countryName?: string
    countryCode?: string
  }
  const place =
    data.locality && data.city && data.locality !== data.city ? data.locality : data.city || data.locality
  if (!place) return null
  if (data.countryCode === 'US') {
    return formatUsPlace(place, data.principalSubdivisionCode || data.principalSubdivision)
  }
  const country = data.countryName?.replace(/\s*\(the\)$/i, '')
  if (country && country !== place) return `${place}, ${country}`
  return place
}

/** Town name for a GPS fix. Falls back to "My location". */
export async function reverseGeocodeLabel(latitude: number, longitude: number): Promise<string> {
  try {
    const fromPhoton = await reversePhoton(latitude, longitude)
    if (fromPhoton) return fromPhoton
  } catch {
    // try the other service
  }
  try {
    const fromBigData = await reverseBigData(latitude, longitude)
    if (fromBigData) return fromBigData
  } catch {
    // keep the generic label
  }
  return 'My location'
}
