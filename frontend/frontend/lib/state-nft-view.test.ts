import { describe, expect, it } from 'vitest'
import {
  isStateNftTypeString,
  parseStateNftFields,
  utf8FromChainField,
} from '@/frontend/lib/state-nft-view'

const OID = `0x${'33'.repeat(32)}`

describe('state-nft-view', () => {
  it('detects StateNft type string', () => {
    expect(isStateNftTypeString(`${OID}::state_nft::StateNft`)).toBe(true)
    expect(isStateNftTypeString(`${OID}::image_nft::ImageNFT`)).toBe(false)
  })

  it('parses vector<u8> fields from number arrays', () => {
    const kind = Array.from(new TextEncoder().encode('ledger'))
    const parsed = parseStateNftFields(OID, `${OID}::state_nft::StateNft`, {
      kind,
      name: Array.from(new TextEncoder().encode('Demo')),
      ui_bytes: [],
      state_value: '42',
      status_code: 2,
      note: Array.from(new TextEncoder().encode('km=1')),
      version: 3,
    })
    expect(parsed?.kind).toBe('ledger')
    expect(parsed?.name).toBe('Demo')
    expect(parsed?.stateValue).toBe(42)
    expect(parsed?.statusCode).toBe(2)
    expect(parsed?.note).toBe('km=1')
    expect(parsed?.version).toBe(3)
  })

  it('utf8FromChainField decodes bytes', () => {
    expect(utf8FromChainField(Array.from(new TextEncoder().encode('ok')))).toBe('ok')
  })
})
