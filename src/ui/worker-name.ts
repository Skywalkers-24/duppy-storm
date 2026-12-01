import type { Worker } from '../core/house'
import type { Key } from '../i18n'

/** "Adult 2", "Grandparent", "Child". */
export const workerName = (t: (k: Key, vars?: Record<string, string | number>) => string, w: Worker) =>
  w.kind === 'adult' ? t('worker.adult', { n: w.id.replace(/\D/g, '') || 1 }) : t(`worker.${w.kind}` as Key)
