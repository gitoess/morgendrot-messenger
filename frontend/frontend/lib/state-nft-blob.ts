/**
 * Große Zustands-Karte: ein Bytefeld, in Stücken ≤ 16 KB geschrieben.
 * Rahmen MORGST1 trägt Länge und SHA-256. Fehlt ein Stück, zeigt der Viewer nichts.
 * Kleine Karten (≤ 16 KB) bleiben ohne Rahmen, auch MORGIMGE1.
 */
import { isEvidenceImageEncryptedBlob } from '@/frontend/lib/evidence-image-crypto'
import { STATE_NFT_TXB_CAPS } from '@/frontend/lib/state-nft-txb'

export const STATE_UI_MAGIC = 'MORGST1'
export const STATE_UI_CHUNK = STATE_NFT_TXB_CAPS.MAX_UI
export const STATE_UI_STORED_MAX = STATE_NFT_TXB_CAPS.MAX_UI_STORED
/**
 * Ein Stück pro Transaktion. Zwei 16-KB-Appends in einer PTB sind bei Gaspreis 1000
 * am Budget 336_000_000 gescheitert („Error in 2nd command, Insufficient Gas“).
 */
export const STATE_UI_CHUNKS_PER_TX = 1

const HEADER = 45
/** Datei, die mit Rahmen noch ins gespeicherte Feld passt. */
export const STATE_UI_PAYLOAD_MAX = STATE_UI_STORED_MAX - HEADER

const magicBytes = new TextEncoder().encode(STATE_UI_MAGIC)

export type OpenedStateUi =
  | { status: 'empty' }
  | { status: 'partial'; have: number; total: number }
  | { status: 'bad' }
  | { status: 'ready'; bytes: Uint8Array; encrypted: boolean }

function startsWithMagic(bytes: Uint8Array): boolean {
  if (bytes.length < magicBytes.length) return false
  for (let i = 0; i < magicBytes.length; i++) if (bytes[i] !== magicBytes[i]) return false
  return true
}

function readU32(bytes: Uint8Array, at: number): number {
  return ((bytes[at]! << 24) | (bytes[at + 1]! << 16) | (bytes[at + 2]! << 8) | bytes[at + 3]!) >>> 0
}

export function splitStateUiChunks(bytes: Uint8Array, size = STATE_UI_CHUNK): Uint8Array[] {
  const out: Uint8Array[] = []
  for (let i = 0; i < bytes.length; i += size) out.push(bytes.slice(i, i + size))
  return out
}

export function groupStateUiChunks(chunks: Uint8Array[], perTx = STATE_UI_CHUNKS_PER_TX): Uint8Array[][] {
  const out: Uint8Array[][] = []
  for (let i = 0; i < chunks.length; i += perTx) out.push(chunks.slice(i, i + perTx))
  return out
}

/** Rahmen nur über 16 KB. Darunter bleiben die Bytes unverändert. */
export async function sealStateUi(payload: Uint8Array): Promise<Uint8Array> {
  if (payload.length <= STATE_UI_CHUNK) return payload
  if (payload.length + HEADER > STATE_UI_STORED_MAX) {
    throw new Error(`Karte zu groß (${payload.length} B, max. ${STATE_UI_STORED_MAX - HEADER}).`)
  }
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', payload))
  const out = new Uint8Array(HEADER + payload.length)
  out.set(magicBytes, 0)
  out[7] = 1
  out[8] = isEvidenceImageEncryptedBlob(payload) ? 1 : 0
  const n = payload.length
  out[9] = (n >>> 24) & 255
  out[10] = (n >>> 16) & 255
  out[11] = (n >>> 8) & 255
  out[12] = n & 255
  out.set(hash, 13)
  out.set(payload, HEADER)
  return out
}

export async function openStateUi(stored: Uint8Array): Promise<OpenedStateUi> {
  if (!stored.length) return { status: 'empty' }
  if (!startsWithMagic(stored)) {
    return { status: 'ready', bytes: stored, encrypted: isEvidenceImageEncryptedBlob(stored) }
  }
  if (stored.length < HEADER || stored[7] !== 1) return { status: 'bad' }
  const total = readU32(stored, 9)
  const have = stored.length - HEADER
  if (have < total) return { status: 'partial', have, total }
  if (have !== total) return { status: 'bad' }
  const payload = stored.slice(HEADER)
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', payload))
  for (let i = 0; i < 32; i++) if (hash[i] !== stored[13 + i]) return { status: 'bad' }
  return {
    status: 'ready',
    bytes: payload,
    encrypted: stored[8] === 1 || isEvidenceImageEncryptedBlob(payload),
  }
}
