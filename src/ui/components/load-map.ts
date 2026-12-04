import { loadedOk, reloadOnce } from '../reload'

/** Shared loader so the map chunk can be fetched early (during the questionnaire) and reused by React.lazy. */
export const loadStormMap = () =>
  import('./StormMap').then(
    (m) => {
      loadedOk()
      return m
    },
    (e: unknown) => {
      // The chunk is gone after a new deploy: reload onto the new version instead of a blank page.
      reloadOnce()
      throw e
    },
  )
