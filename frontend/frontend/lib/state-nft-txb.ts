/**
 * PTB: `state_nft::mint|update_state|update_ui|burn` — eigenes Package (nicht ImageNFT).
 */
import { Transaction } from '@iota/iota-sdk/transactions'
import { bcs } from '@iota/iota-sdk/bcs'
import { assertStateNftPackageId } from '@/frontend/lib/state-nft-package'

const HEX64 = /^0x[a-fA-F0-9]{64}$/i

const MAX_KIND = 64
const MAX_NAME = 128
const MAX_UI = 16000
const MAX_NOTE = 512

function utf8(s: string): Uint8Array {
  return new TextEncoder().encode(s)
}

function assertHex64(id: string, label: string): string {
  const v = id.trim().toLowerCase()
  if (!HEX64.test(v)) throw new Error(`Ungültige ${label}.`)
  return v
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
  const pkg = assertStateNftPackageId(input.packageId)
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
  const pkg = assertStateNftPackageId(input.packageId)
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
  const pkg = assertStateNftPackageId(input.packageId)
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

export function buildBurnStateNftTransaction(input: {
  packageId?: string
  senderAddress: string
  objectId: string
}): Transaction {
  const pkg = assertStateNftPackageId(input.packageId)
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

export const STATE_NFT_TXB_CAPS = { MAX_KIND, MAX_NAME, MAX_UI, MAX_NOTE } as const
