import { beforeEach, describe, expect, it } from 'vitest'
import { writeStateNftPackageIdOverride } from '@/frontend/lib/state-nft-package'
import {
  STATE_NFT_TXB_CAPS,
  buildMintStateNftTransaction,
  buildUpdateStateNftTransaction,
  buildWriteStateNftUiTransaction,
} from '@/frontend/lib/state-nft-txb'

const PKG = `0x${'ab'.repeat(32)}`
const SENDER = `0x${'11'.repeat(32)}`
const OID = `0x${'22'.repeat(32)}`

function txBlob(tx: { getData?: () => unknown }): string {
  const data = typeof tx.getData === 'function' ? tx.getData() : null
  return JSON.stringify(data ?? { ok: true })
}

describe('state-nft-txb', () => {
  beforeEach(() => {
    writeStateNftPackageIdOverride(PKG)
  })

  it('buildMintStateNftTransaction baut PTB mit state_nft::mint', () => {
    const tx = buildMintStateNftTransaction({
      senderAddress: SENDER,
      kind: 'ledger',
      name: 'Scheckheft',
      stateValue: 3,
      statusCode: 1,
      note: 'ok',
    })
    const blob = txBlob(tx)
    expect(blob).toMatch(/state_nft/)
    expect(blob).toMatch(/mint/)
    expect(blob).toContain(PKG)
  })

  it('buildUpdateStateNftTransaction baut update_state', () => {
    const tx = buildUpdateStateNftTransaction({
      senderAddress: SENDER,
      objectId: OID,
      stateValue: 9,
      statusCode: 2,
      note: 'km=1',
    })
    expect(txBlob(tx)).toMatch(/update_state/)
  })

  it('buildWriteStateNftUiTransaction hängt die gelesene Objektversion an', () => {
    const tx = buildWriteStateNftUiTransaction({
      senderAddress: SENDER,
      objectId: OID,
      objectRef: { objectId: OID, version: '42', digest: 'DigestTestValue' },
      chunks: [new Uint8Array([1, 2, 3])],
      replace: false,
    })
    const blob = txBlob(tx)
    expect(blob).toMatch(/append_ui/)
    expect(blob).toContain('"42"')
    expect(blob).toContain('DigestTestValue')
  })

  it('rejects oversize note', () => {
    expect(() =>
      buildUpdateStateNftTransaction({
        senderAddress: SENDER,
        objectId: OID,
        stateValue: 1,
        statusCode: 0,
        note: 'x'.repeat(STATE_NFT_TXB_CAPS.MAX_NOTE + 1),
      })
    ).toThrow(/note/i)
  })
})
