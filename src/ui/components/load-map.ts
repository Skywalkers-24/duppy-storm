/** Shared loader so the map chunk can be fetched early (during the questionnaire) and reused by React.lazy. */
export const loadStormMap = () => import('./StormMap')
