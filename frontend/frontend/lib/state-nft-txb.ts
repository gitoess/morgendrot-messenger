/**
 * PTB: `state_nft::mint|update_state|update_ui|burn` — eigenes Package (nicht ImageNFT).
 */
import { Transaction } from '@iota/iota-sdk/transactions'
import { bcs } from '@iota/iota-sdk/bcs'
import {
  STATE_NFT_PACKAGE_ID_DEFAULT,
  assertStateNftPackageId,
  getStateNftCallPackageId,
} from '@/frontend/lib/state-nft-package'

const HEX64 = /^0x[a-fA-F0-9]{64}$/i

const MAX_KIND = 64
const MAX_NAME = 128
const MAX_UI = 16000
/** Gespeichert via append_ui. Eine PTB bleibt unter 128 KB, deshalb mehrere Aufrufe. */
const MAX_UI_STORED = 200_000
const MAX_NOTE = 512

function utf8(s: string): Uint8Array {
  return new TextEncoder().encode(s)
}

function assertHex64(id: string, label: string): string {
  const v = id.trim().toLowerCase()
  if (!HEX64.test(v)) throw new Error(`Ungültige ${label}.`)
  return v
}

function callPackage(explicit?: string): string {
  const origin = STATE_NFT_PACKAGE_ID_DEFAULT.trim().toLowerCase()
  const call = getStateNftCallPackageId()
  const raw = explicit?.trim().toLowerCase()
  if (raw && HEX64.test(raw) && raw !== origin) return assertStateNftPackageId(raw)
  if (!HEX64.test(call) || call === origin) {
    throw new Error('append_ui liegt auf dem Upgrade-Package, nicht auf dem Stamm.')
  }
  return call
}

function assertLen(bytes: Uint8Array, max: number, label: string): void {
  if (bytes.length > max) throw new Error(`${label} zu lang (${bytes.length} B, max. ${max}).`)
}

export type BuildMintStateNftTxInput = {
  packageId?: string
  senderAddress: string
  kind: string
  name: string
  uiBytes?: Uint8Array
  stateValue: number | bigint
  statusCode: number
  note?: string
}

export function buildMintStateNftTransaction(input: BuildMintStateNftTxInput): Transaction {
  const pkg = callPackage(input.packageId)
  const sender = assertHex64(input.senderAddress, 'Absender-Adresse')
  const kind = utf8(input.kind || 'ledger')
  const name = utf8(input.name || 'Zustands-NFT')
  const ui = input.uiBytes || new Uint8Array(0)
  const note = utf8(input.note || '')
  assertLen(kind, MAX_KIND, 'kind')
  assertLen(name, MAX_NAME, 'name')
  assertLen(ui, MAX_UI, 'ui_bytes')
  assertLen(note, MAX_NOTE, 'note')

  const txb = new Transaction()
  txb.setSender(sender)
  const v8 = (u8: Uint8Array) => txb.pure(bcs.vector(bcs.u8()).serialize(u8))
  txb.moveCall({
    target: `${pkg}::state_nft::mint`,
    arguments: [
      v8(kind),
      v8(name),
      v8(ui),
      txb.pure.u64(BigInt(Math.max(0, Number(input.stateValue) || 0))),
      txb.pure.u8(Math.max(0, Math.min(255, Math.floor(Number(input.statusCode) || 0)))),
      v8(note),
    ],
  })
  return txb
}

export function buildUpdateStateNftTransaction(input: {
  packageId?: string
  senderAddress: string
  objectId: string
  stateValue: number | bigint
  statusCode: number
  note?: string
}): Transaction {
  const pkg = callPackage(input.packageId)
  const sender = assertHex64(input.senderAddress, 'Absender-Adresse')
  const objectId = assertHex64(input.objectId, 'Object-ID')
  const note = utf8(input.note || '')
  assertLen(note, MAX_NOTE, 'note')

  const txb = new Transaction()
  txb.setSender(sender)
  txb.moveCall({
    target: `${pkg}::state_nft::update_state`,
    arguments: [
      txb.object(objectId),
      txb.pure.u64(BigInt(Math.max(0, Number(input.stateValue) || 0))),
      txb.pure.u8(Math.max(0, Math.min(255, Math.floor(Number(input.statusCode) || 0)))),
      txb.pure(bcs.vector(bcs.u8()).serialize(note)),
    ],
  })
  return txb
}

export function buildUpdateStateNftUiTransaction(input: {
  packageId?: string
  senderAddress: string
  objectId: string
  uiBytes: Uint8Array
}): Transaction {
  const pkg = callPackage(input.packageId)
  const sender = assertHex64(input.senderAddress, 'Absender-Adresse')
  const objectId = assertHex64(input.objectId, 'Object-ID')
  assertLen(input.uiBytes, MAX_UI, 'ui_bytes')

  const txb = new Transaction()
  txb.setSender(sender)
  txb.moveCall({
    target: `${pkg}::state_nft::update_ui`,
    arguments: [txb.object(objectId), txb.pure(bcs.vector(bcs.u8()).serialize(input.uiBytes))],
  })
  return txb
}

/** Mehrere `append_ui` in einer PTB. `replace` schreibt das erste Stück per `update_ui`. */
export function buildWriteStateNftUiTransaction(input: {
  packageId?: string
  senderAddress: string
  objectId: string
  /** Frisch gemintete Objekte haben beim RPC oft noch keine Version. Dann explizit setzen. */
  objectRef?: { objectId: string; version: string; digest: string }
  chunks: Uint8Array[]
  replace: boolean
}): Transaction {
  const pkg = callPackage(input.packageId)
  const sender = assertHex64(input.senderAddress, 'Absender-Adresse')
  const objectId = assertHex64(input.objectRef?.objectId || input.objectId, 'Object-ID')
  if (!input.chunks.length) throw new Error('Keine UI-Stücke.')
  for (const chunk of input.chunks) assertLen(chunk, MAX_UI, 'ui_bytes')

  const txb = new Transaction()
  txb.setSender(sender)
  const obj = input.objectRef
    ? txb.objectRef({
        objectId,
        version: input.objectRef.version,
        digest: input.objectRef.digest,
      })
    : txb.object(objectId)
  input.chunks.forEach((chunk, index) => {
    const replaceThis = input.replace && index === 0
    txb.moveCall({
      target: `${pkg}::state_nft::${replaceThis ? 'update_ui' : 'append_ui'}`,
      arguments: [obj, txb.pure(bcs.vector(bcs.u8()).serialize(chunk))],
    })
  })
  return txb
}

/**
 * Zähler/Notiz + UI in **einer** PTB (vermeidet stale-version nach 2× signAndExecute).
 */
export function buildUpdateStateNftFullTransaction(input: {
  packageId?: string
  senderAddress: string
  objectId: string
  stateValue: number | bigint
  statusCode: number
  note?: string
  uiBytes: Uint8Array
}): Transaction {
  const pkg = callPackage(input.packageId)
  const sender = assertHex64(input.senderAddress, 'Absender-Adresse')
  const objectId = assertHex64(input.objectId, 'Object-ID')
  const note = utf8(input.note || '')
  assertLen(note, MAX_NOTE, 'note')
  assertLen(input.uiBytes, MAX_UI, 'ui_bytes')

  const txb = new Transaction()
  txb.setSender(sender)
  // Gleiche Object-Input für beide &mut-Calls (stale-version bei 2 TX vermeiden).
  const obj = txb.object(objectId)
  txb.moveCall({
    target: `${pkg}::state_nft::update_state`,
    arguments: [
      obj,
      txb.pure.u64(BigInt(Math.max(0, Number(input.stateValue) || 0))),
      txb.pure.u8(Math.max(0, Math.min(255, Math.floor(Number(input.statusCode) || 0)))),
      txb.pure(bcs.vector(bcs.u8()).serialize(note)),
    ],
  })
  txb.moveCall({
    target: `${pkg}::state_nft::update_ui`,
    arguments: [obj, txb.pure(bcs.vector(bcs.u8()).serialize(input.uiBytes))],
  })
  return txb
}

export function buildBurnStateNftTransaction(input: {
  packageId?: string
  senderAddress: string
  objectId: string
}): Transaction {
  const pkg = callPackage(input.packageId)
  const sender = assertHex64(input.senderAddress, 'Absender-Adresse')
  const objectId = assertHex64(input.objectId, 'Object-ID')
  const txb = new Transaction()
  txb.setSender(sender)
  txb.moveCall({
    target: `${pkg}::state_nft::burn`,
    arguments: [txb.object(objectId)],
  })
  return txb
}

export const STATE_NFT_TXB_CAPS = { MAX_KIND, MAX_NAME, MAX_UI, MAX_UI_STORED, MAX_NOTE } as const
