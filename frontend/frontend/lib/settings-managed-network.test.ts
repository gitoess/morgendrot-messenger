import { describe, expect, it } from 'vitest'
import { shouldUseManagedNetworkSettings } from '@/frontend/lib/settings-managed-network'

describe('shouldUseManagedNetworkSettings', () => {
  it('boss / kommandant → true', () => {
    expect(shouldUseManagedNetworkSettings({ role: 'boss' })).toBe(true)
    expect(shouldUseManagedNetworkSettings({ role: 'Kommandant' })).toBe(true)
  })

  it('messenger ohne Solo/Edition → false (historisch System-Identity)', () => {
    expect(shouldUseManagedNetworkSettings({ role: 'messenger' })).toBe(false)
  })

  it('IOTA-Messenger-Edition → true (Gas + Mainnet)', () => {
    expect(
      shouldUseManagedNetworkSettings({
        role: 'messenger',
        isIotaMessengerProduct: true,
      })
    ).toBe(true)
  })

  it('Solo / APK-Standalone → true', () => {
    expect(
      shouldUseManagedNetworkSettings({
        role: 'messenger',
        isStandaloneSoloPath: true,
      })
    ).toBe(true)
    expect(
      shouldUseManagedNetworkSettings({
        role: 'messenger',
        isStandaloneMessengerWithoutBasis: true,
      })
    ).toBe(true)
  })
})
