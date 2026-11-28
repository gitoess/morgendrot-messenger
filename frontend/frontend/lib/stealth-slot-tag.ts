/**
 * Stealth `slot_tag` — reine Ableitung (Spec `docs/STEALTH-SLOT-TAG-SPEC.md`).
 * Kein Chain/Move/UI. Blake2b-256 via @noble/hashes (kein Web-Crypto-Blake2b).
 */
import { blake2b } from '@noble/hashes/blake2b'

/** Domain-Separator laut Spec §3.1 */
export const STEALTH_SLOT_DOMAIN = 'slot'

/** Domain für `delete_secret` (Spec §3.3) — getrennt vom Slot-Hash. */
export const STEALTH_DELETE_DOMAIN = 'delete'

/** Max Entries pro Epoch-Bucket (Spec §3.1.1) — nur Konstante für spätere Move/Client-Scheibe. */
export const STEALTH_BUCKET_ENTRY_CAP = 32

const te = new TextEncoder()

/** `epoch` als u64 Big-Endian (8 Byte). */
export function encodeEpochU64Be(epoch: number | bigint): Uint8Array {
  let n = typeof epoch === 'bigint' ? epoch : BigInt(Math.trunc(epoch))
  if (n < 0n) throw new Error('stealth epoch muss >= 0 sein')
  if (n > 0xffffffffffffffffn) throw new Error('stealth epoch überschreitet u64')
  const out = new Uint8Array(8)
  for (let i = 7; i >= 0; i--) {
    out[i] = Number(n & 0xffn)
    n >>= 8n
  }
  return out
}

/**
 * Default-Epoche: UTC-Stunden seit Unix-Epoch (floor(ms / 3_600_000)).
 * Lookahead nutzt ±W um diesen Wert.
 */
export function stealthEpochHourUtc(nowMs: number = Date.now()): bigint {
  if (!Number.isFinite(nowMs)) throw new Error('stealth nowMs ungültig')
  return BigInt(Math.floor(nowMs / 3_600_000))
}

/** Epochs für Lookahead: [center−W … center+W]. */
export function lookaheadStealthEpochs(centerEpoch: number | bigint, windowW: number): bigint[] {
  const c = typeof centerEpoch === 'bigint' ? centerEpoch : BigInt(Math.trunc(centerEpoch))
  const w = Math.max(0, Math.trunc(windowW))
  const out: bigint[] = []
  for (let d = -w; d <= w; d++) out.push(c + BigInt(d))
  return out
}

function concatBytes(parts: Uint8Array[]): Uint8Array {
  let n = 0
  for (const p of parts) n += p.length
  const out = new Uint8Array(n)
  let o = 0
  for (const p of parts) {
    out.set(p, o)
    o += p.length
  }
  return out
}

/**
 * `slot_tag = Blake2b256(SharedSecret || UTF8("slot") || epoch_u64_be)` — 32 Byte.
 * Gleicher Peer + gleiche Epoche → gleicher Tag (Bucket); Multi-Msg = Queue darunter (Move).
 */
export function deriveStealthSlotTag(sharedSecret: Uint8Array, epoch: number | bigint): Uint8Array {
  if (!(sharedSecret instanceof Uint8Array) || sharedSecret.length < 1) {
    throw new Error('stealth SharedSecret fehlt')
  }
  const msg = concatBytes([sharedSecret, te.encode(STEALTH_SLOT_DOMAIN), encodeEpochU64Be(epoch)])
  return blake2b(msg, { dkLen: 32 })
}

export function stealthSlotTagToHex(tag: Uint8Array): string {
  let hex = ''
  for (let i = 0; i < tag.length; i++) hex += tag[i]!.toString(16).padStart(2, '0')
  return hex
}

/** 32-Byte-Tag aus Hex (mit/ohne `0x`). */
export function stealthSlotTagFromHex(hex: string): Uint8Array {
  const h = hex.trim().replace(/^0x/i, '').toLowerCase()
  if (!/^[0-9a-f]{64}$/.test(h)) throw new Error('stealth slotTagHex muss 64 Hex-Zeichen sein')
  const out = new Uint8Array(32)
  for (let i = 0; i < 32; i++) out[i] = parseInt(h.slice(i * 2, i * 2 + 2), 16)
  return out
}

export function deriveStealthSlotTagHex(sharedSecret: Uint8Array, epoch: number | bigint): string {
  return stealthSlotTagToHex(deriveStealthSlotTag(sharedSecret, epoch))
}

/**
 * `delete_secret = Blake2b256(SharedSecret || UTF8("delete"))` — 32 Byte.
 * Purge-Beweis; SharedSecret selbst geht nicht on-chain.
 */
export function deriveStealthDeleteSecret(sharedSecret: Uint8Array): Uint8Array {
  if (!(sharedSecret instanceof Uint8Array) || sharedSecret.length < 1) {
    throw new Error('stealth SharedSecret fehlt')
  }
  return blake2b(concatBytes([new Uint8Array(sharedSecret), te.encode(STEALTH_DELETE_DOMAIN)]), {
    dkLen: 32,
  })
}

/**
 * Move: `delete_commit = blake2b256(delete_secret || slot_tag)` (32 Byte).
 * Gleich wie `messaging::stealth_verify_delete_commit`.
 */
export function deriveStealthDeleteCommit(deleteSecret: Uint8Array, slotTag: Uint8Array): Uint8Array {
  // Copy: jsdom TextEncoder-Bytes scheitern oft an `instanceof Uint8Array`
  const secret = new Uint8Array(deleteSecret)
  const tag = new Uint8Array(slotTag)
  if (secret.length < 1) throw new Error('stealth deleteSecret fehlt')
  if (tag.length !== 32) throw new Error('stealth slotTag muss 32 Byte sein')
  return blake2b(concatBytes([secret, tag]), { dkLen: 32 })
}

export function deriveStealthDeleteCommitHex(deleteSecret: Uint8Array, slotTag: Uint8Array): string {
  return stealthSlotTagToHex(deriveStealthDeleteCommit(deleteSecret, slotTag))
}
