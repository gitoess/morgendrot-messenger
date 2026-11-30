import { describe, expect, it } from 'vitest'
import { isLikelyIotaObjectId, normalizeIotaHexInput } from '@/frontend/lib/iota-hex-input'

const HEX64 = 'ab'.repeat(32)

describe('iota-hex-input', () => {
  it('normalizeIotaHexInput trimmt und normalisiert 0X', () => {
    expect(normalizeIotaHexInput(`  0X${HEX64}  `)).toBe(`0x${HEX64}`)
    expect(normalizeIotaHexInput(`0x${HEX64}\u200b`)).toBe(`0x${HEX64}`)
  })

  it('isLikelyIotaObjectId', () => {
    expect(isLikelyIotaObjectId(`0x${HEX64}`)).toBe(true)
    expect(isLikelyIotaObjectId(`  0X${HEX64}  `)).toBe(true)
    expect(isLikelyIotaObjectId('0xabc')).toBe(false)
    expect(isLikelyIotaObjectId('')).toBe(false)
  })
})
