/**
 * Every planning number lives here with its source.
 * `illustrative: true` means a planning assumption, not an official figure.
 */
export interface Guidance {
  value: number
  source: string
  illustrative?: boolean
}

const READY = 'Ready.gov basic disaster supplies kit, https://www.ready.gov/kit'

export const GUIDANCE = {
  litersPerGallon: { value: 3.785411784, source: 'US liquid gallon definition' },
  waterGallonsPerPersonPerDay: {
    value: 1,
    source: `${READY} ("one gallon per person per day for several days, for drinking and sanitation")`,
  },
  horizonDays: {
    value: 7,
    source: 'Planning assumption for islands where help can take days to arrive. Ready.gov says "several days".',
    illustrative: true,
  },
  mealsPerPersonPerDay: { value: 3, source: 'Planning assumption', illustrative: true },
  petWaterLitersPerDay: { value: 1, source: 'Planning assumption per pet', illustrative: true },
  batteriesPerFlashlight: { value: 4, source: 'Planning assumption', illustrative: true },
  babySuppliesPerBabyPerDay: {
    value: 1,
    source: `Planning assumption (one day pack per baby per day). The items come from ${READY} (infant formula, bottles, diapers); Ready.gov gives no quantity.`,
    illustrative: true,
  },
  medicationDays: {
    value: 7,
    source: `Planning assumption matching the 7-day horizon. The item comes from ${READY} (prescription medications); Ready.gov gives no number of days.`,
    illustrative: true,
  },
} as const satisfies Record<string, Guidance>
