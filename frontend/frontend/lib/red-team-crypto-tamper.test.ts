/**
 * Red-Team c): Ciphertext-Tampering / falsche IV → hart abweisen, kein Klartext-Fallback.
 */
import { describe, expect, it } from 'vitest'
import {
  decryptMessage,
  deriveAesGcmKey,
  deriveSharedSecret,
  encryptMessage,
  generateKeyPair,
} from '@morgendrot/shared/morgendrot-crypto'
import {
  decryptSessionMessage,
  deriveSessionAesGcmKey,
  encryptSessionMessage,
  serializeMorgMsgAad,
} from '@morgendrot/shared/morgendrot-crypto-session'
import {
  decryptEvidenceImageBytes,
  encryptEvidenceImageBytes,
} from '@/frontend/lib/evidence-image-crypto'
import {
  decryptPassphraseMessageWire,
  encryptPassphraseMessage,
} from '@/frontend/lib/passphrase-message-crypto'

const PEER_A = '0x' + 'a'.repeat(64)
const PEER_B = '0x' + 'b'.repeat(64)

function flipBit(u8: Uint8Array, index: number): Uint8Array {
  const out = new Uint8Array(u8)
  out[index] = (out[index]! ^ 0x01) & 0xff
  return out
}

function b64ToU8(b64: string): Uint8Array {
  const bin = atob(b64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

function u8ToB64(u8: Uint8Array): string {
  let s = ''
  for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]!)
  return btoa(s)
}

describe('red-team crypto tampering', () => {
  it('AES-GCM message: flipped ciphertext bit rejects', async () => {
    const a = await generateKeyPair(true)
    const b = await generateKeyPair(true)
    const secret = await deriveSharedSecret(a.privateKey, b.pubRaw)
    const key = await deriveAesGcmKey(secret)
    const { iv, ciphertext } = await encryptMessage(key, 'secret-plain')
    const ct = b64ToU8(ciphertext)
    const flipped = flipBit(ct, Math.max(0, ct.length - 3))
    await expect(decryptMessage(key, iv, u8ToB64(flipped))).rejects.toThrow()
  })

  it('Session message: wrong IV rejects (no silent plaintext)', async () => {
    const a = await generateKeyPair(true)
    const b = await generateKeyPair(true)
    const secret = await deriveSharedSecret(a.privateKey, b.pubRaw)
    const key = await deriveSessionAesGcmKey(secret, PEER_A, PEER_B, 1)
    const aad = serializeMorgMsgAad({
      v: 2,
      cs: 1,
      epoch: 1,
      skid: 'aabbccdd',
      msgId: 'tamper-1',
      ts: 1,
    })
    const { ciphertext } = await encryptSessionMessage(key, 'hello', aad)
    const wrongIv = u8ToB64(new Uint8Array(12).fill(7))
    await expect(decryptSessionMessage(key, wrongIv, ciphertext, aad)).rejects.toThrow()
  })

  it('Evidence MORGIMGE1: flipped cipher bytes reject', async () => {
    const plain = new TextEncoder().encode('evidence-bytes')
    const { blob, passphrase } = await encryptEvidenceImageBytes(plain, 'passphrase-redteam-99', 'text/plain')
    const bad = flipBit(blob, blob.length - 5)
    await expect(decryptEvidenceImageBytes(bad, passphrase)).rejects.toThrow(
      /Passphrase|beschädigt|beschadig/
    )
  })

  it('Passphrase message: flipped wire rejects (no plaintext fallback)', async () => {
    const { wire, passphrase } = await encryptPassphraseMessage('chat secret', 'passphrase-redteam-88')
    const prefix = 'MORG_PWMSG_V1:'
    expect(wire.startsWith(prefix)).toBe(true)
    const chars = wire.split('')
    const flipAt = Math.min(prefix.length + 20, chars.length - 3)
    chars[flipAt] = chars[flipAt] === 'A' ? 'B' : 'A'
    const tampered = chars.join('')
    await expect(decryptPassphraseMessageWire(tampered, passphrase)).rejects.toThrow()
  })
})
