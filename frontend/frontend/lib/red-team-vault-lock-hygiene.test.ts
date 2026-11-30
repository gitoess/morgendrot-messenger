/**
 * Red-Team b): Nach Lock keine Klartext-Seed/Session in Storage; AES extractable=false.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  applyDirectIotaMnemonicSession,
  clearDirectIotaSessionSignerOnLock,
  getDirectIotaSessionSigner,
  getDirectIotaSessionSignerAddress,
  whenDirectIotaTabSessionPersistIdle,
} from '@/frontend/lib/direct-iota-mnemonic-session'
import {
  clearVaultPasswordSession,
  getVaultPasswordSession,
  setVaultPasswordSession,
} from '@/frontend/lib/vault-password-session'
import { wipeLocalPassphraseStoresOnLock } from '@/frontend/lib/privacy-lock-wipe'
import { deriveAesGcmKey, deriveSharedSecret, generateKeyPair } from '@morgendrot/shared/morgendrot-crypto'
import { deriveSessionAesGcmKey } from '@morgendrot/shared/morgendrot-crypto-session'

const HEX_SECRET = 'ab'.repeat(32)
const PEER_A = '0x' + 'a'.repeat(64)
const PEER_B = '0x' + 'b'.repeat(64)

function dumpStorage(): string {
  const parts: string[] = []
  for (let i = 0; i < window.localStorage.length; i++) {
    const k = window.localStorage.key(i)
    if (k) parts.push(`${k}=${window.localStorage.getItem(k) ?? ''}`)
  }
  for (let i = 0; i < window.sessionStorage.length; i++) {
    const k = window.sessionStorage.key(i)
    if (k) parts.push(`ss:${k}=${window.sessionStorage.getItem(k) ?? ''}`)
  }
  return parts.join('\n')
}

describe('red-team vault lock hygiene', () => {
  beforeEach(() => {
    window.localStorage.clear()
    window.sessionStorage.clear()
    clearDirectIotaSessionSignerOnLock()
    clearVaultPasswordSession()
  })

  afterEach(() => {
    clearDirectIotaSessionSignerOnLock()
    clearVaultPasswordSession()
  })

  it('Lock entfernt RAM-Signer und Tab-Session; kein Klartext-Secret in Storage', async () => {
    const applied = applyDirectIotaMnemonicSession(HEX_SECRET)
    expect(applied.ok).toBe(true)
    setVaultPasswordSession('vault-pass-redteam-99')
    await whenDirectIotaTabSessionPersistIdle()

    clearDirectIotaSessionSignerOnLock()
    clearVaultPasswordSession()
    await wipeLocalPassphraseStoresOnLock()

    expect(getDirectIotaSessionSigner()).toBeNull()
    expect(getDirectIotaSessionSignerAddress()).toBeNull()
    expect(getVaultPasswordSession()).toBeNull()

    const dump = dumpStorage()
    expect(dump).not.toContain(HEX_SECRET)
    expect(dump.toLowerCase()).not.toMatch(/abandon|mnemonic|seed phrase/)
    // Encrypted sidecar may remain in localStorage — must not equal raw secret
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i)!
      const v = window.localStorage.getItem(k) ?? ''
      expect(v).not.toBe(HEX_SECRET)
      expect(v).not.toContain(`"signerImportRaw":"${HEX_SECRET}"`)
    }
  })

  it('AES session keys are non-extractable', async () => {
    const a = await generateKeyPair(true)
    const b = await generateKeyPair(true)
    const secret = await deriveSharedSecret(a.privateKey, b.pubRaw)
    const k1 = await deriveAesGcmKey(secret)
    const k2 = await deriveSessionAesGcmKey(secret, PEER_A, PEER_B, 1)
    expect(k1.extractable).toBe(false)
    expect(k2.extractable).toBe(false)
    await expect(crypto.subtle.exportKey('raw', k1)).rejects.toThrow()
    await expect(crypto.subtle.exportKey('raw', k2)).rejects.toThrow()
  })
})
