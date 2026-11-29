import type { LatLon } from '../core/types'

export interface Place extends LatLon {
  id: string
  name: string
}

/** Approximate town centres (rounded to 0.1 degree). Used only to place the replay. */
export const PLACES: Place[] = [
  { id: 'kingston', name: 'Kingston, Jamaica', lat: 18.0, lon: -76.8 },
  { id: 'montego', name: 'Montego Bay, Jamaica', lat: 18.5, lon: -77.9 },
  { id: 'nassau', name: 'Nassau, Bahamas', lat: 25.1, lon: -77.3 },
  { id: 'bridgetown', name: 'Bridgetown, Barbados', lat: 13.1, lon: -59.6 },
  { id: 'portofspain', name: 'Port of Spain, Trinidad', lat: 10.7, lon: -61.5 },
  { id: 'castries', name: 'Castries, Saint Lucia', lat: 14.0, lon: -61.0 },
  { id: 'roseau', name: 'Roseau, Dominica', lat: 15.3, lon: -61.4 },
  { id: 'stjohns', name: "St. John's, Antigua", lat: 17.1, lon: -61.8 },
  { id: 'basseterre', name: 'Basseterre, St Kitts', lat: 17.3, lon: -62.7 },
  { id: 'stgeorges', name: "St. George's, Grenada", lat: 12.1, lon: -61.7 },
  { id: 'kingstown', name: 'Kingstown, St Vincent', lat: 13.2, lon: -61.2 },
  { id: 'sanjuan', name: 'San Juan, Puerto Rico', lat: 18.5, lon: -66.1 },
  { id: 'santodomingo', name: 'Santo Domingo, Dominican Rep.', lat: 18.5, lon: -69.9 },
  { id: 'portauprince', name: 'Port-au-Prince, Haiti', lat: 18.5, lon: -72.3 },
  { id: 'georgetown', name: 'George Town, Cayman', lat: 19.3, lon: -81.4 },
  { id: 'willemstad', name: 'Willemstad, Curaçao', lat: 12.1, lon: -68.9 },
  { id: 'fortdefrance', name: 'Fort-de-France, Martinique', lat: 14.6, lon: -61.1 },
  { id: 'sxm', name: 'Philipsburg, Sint Maarten', lat: 18.0, lon: -63.0 },
]
