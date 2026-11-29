export type Lang = 'en' | 'es' | 'fr' | 'nl'
export type HouseType = 'concrete' | 'wood' | 'apartment' | 'lowlying'

export interface HouseholdProfile {
  adults: number
  children: number
  babies: number
  olderAdults: number
  pets: number
  medicalNeeds: boolean
  mobilityNeeds: boolean
  houseType: HouseType
  hasVehicle: boolean
}

export type Priority = 'critical' | 'high' | 'normal'
export type KitCategory =
  | 'water'
  | 'food'
  | 'health'
  | 'light'
  | 'tools'
  | 'baby'
  | 'pets'
  | 'comfort'

export interface KitItem {
  id: string
  category: KitCategory
  priority: Priority
  quantity: number
  unit: 'L' | 'meals' | 'pcs' | 'days'
}

export interface TimelineStep {
  id: string
  hoursBefore: number
  priority: Priority
}

export interface Plan {
  people: number
  horizonDays: number
  kit: KitItem[]
  timeline: TimelineStep[]
  evacuation: string[]
  documents: string[]
  notes: string[]
}

export interface LatLon {
  lat: number
  lon: number
}

export interface StormPoint extends LatLon {
  t: string
  kt: number | null
  status: string
}

export interface Storm {
  id: string
  name: string
  year: number
  peakKt: number
  source: string
  points: (StormPoint & { kt: number })[]
}

export type Stage = 'calm' | 'uneasy' | 'dread' | 'terror' | 'landfall'

/** The printed family emergency card. Free text typed by the user, kept only on the device. */
export interface EmergencyCard {
  meeting: string
  contact: string
  shelter: string
  medical: string
}

export const EMPTY_CARD: EmergencyCard = { meeting: '', contact: '', shelter: '', medical: '' }
