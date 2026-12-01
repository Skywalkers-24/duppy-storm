/** The five Duppy Defense yards. */
export const YARD_THEMES = ['village', 'beach', 'rainforest', 'harbour', 'hills'] as const
export type YardTheme = (typeof YARD_THEMES)[number]
