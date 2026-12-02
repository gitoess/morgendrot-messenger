import { describe, expect, it } from 'vitest'
import {
  shouldApplyVaultFailClosedOverlay,
  shouldSuppressFullVaultForSessionSigner,
} from '@/frontend/lib/vault-fail-closed'

describe('shouldApplyVaultFailClosedOverlay', () => {
  it('aus wenn Tresor offen', () => {
    expect(shouldApplyVaultFailClosedOverlay({ vaultSessionLocked: false })).toBe(false)
  })

  it('an bei Hard-Lock ohne Suppress', () => {
    expect(shouldApplyVaultFailClosedOverlay({ vaultSessionLocked: true })).toBe(true)
  })

  it('an bei Soft-Lock (UI-Pause)', () => {
    expect(
      shouldApplyVaultFailClosedOverlay({
        vaultSessionLocked: false,
        privacySoftLocked: true,
      })
    ).toBe(true)
  })

  it('an wenn Browser-PW-Sitzung fehlt (Badge gesperrt, API oft offen)', () => {
    expect(
      shouldApplyVaultFailClosedOverlay({
        vaultSessionLocked: false,
        browserVaultPasswordMissing: true,
      })
    ).toBe(true)
  })

  it('aus bei Helper-Seed-Suppress', () => {
    expect(
      shouldApplyVaultFailClosedOverlay({
        vaultSessionLocked: true,
        suppressForHelperSeed: true,
      })
    ).toBe(false)
  })

  it('Passwort-Dialog bleibt zuständig, auch wenn er zu ist', () => {
    expect(
      shouldSuppressFullVaultForSessionSigner({
        statusPollAttempted: true,
        backendVaultUnlocked: true,
        browserSignerReady: false,
        userAskedForFullUnlock: false,
      })
    ).toBe(true)
  })

  it('großer Dialog, wenn der Tresor selbst zu ist oder der Nutzer den Seed-Dialog will', () => {
    expect(
      shouldSuppressFullVaultForSessionSigner({
        statusPollAttempted: true,
        backendVaultUnlocked: false,
        browserSignerReady: false,
        userAskedForFullUnlock: false,
      })
    ).toBe(false)
    expect(
      shouldSuppressFullVaultForSessionSigner({
        statusPollAttempted: true,
        backendVaultUnlocked: true,
        browserSignerReady: false,
        userAskedForFullUnlock: true,
      })
    ).toBe(false)
  })

  it('aus bei Onboarding-Wizard-Suppress', () => {
    expect(
      shouldApplyVaultFailClosedOverlay({
        vaultSessionLocked: true,
        suppressForOnboardingWizard: true,
      })
    ).toBe(false)
  })
})
