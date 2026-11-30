/**
 * F2 Paket 3: Copy-Paste-Normalisierung für IOTA-Hex-IDs (Pulse/Settings).
 * Kein Crypto — nur String-Helfer.
 */

import { isLikelyIotaHexId } from '@morgendrot/core/iota'

/** Leerzeichen / Zero-Width entfernen; Kleinbuchstaben für 0x-Hex (Copy-Paste von Explorern). */
export function normalizeIotaHexInput(s: string): string {
  return String(s || '')
    .trim()
    .replace(/[\u200b-\u200d\ufeff]/g, '')
    .replace(/^0X/i, '0x')
}

export function isLikelyIotaObjectId(s: string): boolean {
  return isLikelyIotaHexId(normalizeIotaHexInput(s))
}
