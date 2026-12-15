export type GeoLocation = {
  latitude: number
  longitude: number
  label: string
  timeZone?: string
}

/** Palm Harbor, Florida — the default viewpoint. */
export const PALM_HARBOR: GeoLocation = {
  latitude: 28.07807,
  longitude: -82.76371,
  label: 'Palm Harbor, FL',
  timeZone: 'America/New_York',
}

export function placeTimeZone(location: GeoLocation): string {
  return location.timeZone || 'UTC'
}
