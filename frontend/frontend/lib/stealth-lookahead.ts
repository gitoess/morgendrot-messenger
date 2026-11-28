/**
 * Empfänger-Lookahead: Epoch ±W → slot_tags (Spec §4).
 */
import {
  deriveStealthSlotTag,
  lookaheadStealthEpochs,
  stealthEpochHourUtc,
} from '@/frontend/lib/stealth-slot-tag'

/** Default-Fenster: ±2 Stunden (5 Tags). */
export const STEALTH_LOOKAHEAD_WINDOW_DEFAULT = 2

export function deriveStealthLookaheadSlotTags(
  sharedSecret: Uint8Array,
  opts?: { nowMs?: number; windowW?: number }
): Uint8Array[] {
  const center = stealthEpochHourUtc(opts?.nowMs)
  const epochs = lookaheadStealthEpochs(center, opts?.windowW ?? STEALTH_LOOKAHEAD_WINDOW_DEFAULT)
  return epochs.map((e) => deriveStealthSlotTag(sharedSecret, e))
}

export function stealthInboxKey(slotTagHex: string, entryId: bigint | number | string): string {
  return `stealth:${slotTagHex}:${String(entryId)}`
}

/** `stealth:<64hex>:<entryId>` → Teile; sonst null. */
export function parseStealthInboxKey(
  key: string
): { slotTagHex: string; entryId: string } | null {
  const m = /^stealth:([0-9a-fA-F]{64}):(.+)$/.exec(key.trim())
  if (!m) return null
  return { slotTagHex: m[1]!.toLowerCase(), entryId: m[2]! }
}
