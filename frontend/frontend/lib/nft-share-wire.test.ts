import { describe, expect, it } from 'vitest'
import {
  MORG_NFTSHARE_V1,
  isNftShareV1Wire,
  packNftShareV1Wire,
  parseNftShareV1Wire,
} from '@/frontend/lib/nft-share-wire'

const OID = `0x${'ab'.repeat(32)}`

describe('nft-share-wire', () => {
  it('roundtrip', () => {
    const wire = packNftShareV1Wire({
      objectId: OID,
      passphrase: 'test-pass-12',
      contentType: 'text/html',
      name: 'Melody',
    })
    expect(wire.startsWith(MORG_NFTSHARE_V1)).toBe(true)
    const p = parseNftShareV1Wire(wire)
    expect(p?.objectId).toBe(OID.toLowerCase())
    expect(p?.passphrase).toBe('test-pass-12')
    expect(p?.contentType).toBe('text/html')
  })

  it('lehnt kurze Passphrase ab', () => {
    expect(() => packNftShareV1Wire({ objectId: OID, passphrase: 'short' })).toThrow(/8/)
  })

  it('isNftShareV1Wire', () => {
    expect(isNftShareV1Wire(MORG_NFTSHARE_V1 + '\nobjectId=' + OID)).toBe(true)
    expect(isNftShareV1Wire('hello')).toBe(false)
  })
})
