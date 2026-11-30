/**
 * Wire: Enc-ImageNFT an Chat-Kontakt teilen (Object-ID + Passphrase).
 * Klartext nur im E2EE-Chat — nicht on-chain als dieses Wire.
 */

export const MORG_NFTSHARE_V1 = 'MORG_NFTSHARE_V1' as const

const OID = /^0x[a-fA-F0-9]{64}$/

export type NftShareV1Payload = {
  objectId: string
  passphrase: string
  contentType?: string
  name?: string
}

export function packNftShareV1Wire(p: NftShareV1Payload): string {
  const objectId = p.objectId.trim().toLowerCase()
  if (!OID.test(objectId)) throw new Error('Ungültige Object-ID.')
  const passphrase = p.passphrase.trim()
  if (passphrase.length < 8) throw new Error('Passphrase mindestens 8 Zeichen.')
  const lines = [
    MORG_NFTSHARE_V1,
    `objectId=${objectId}`,
    `passphrase=${passphrase}`,
  ]
  if (p.contentType?.trim()) lines.push(`contentType=${p.contentType.trim().slice(0, 64)}`)
  if (p.name?.trim()) lines.push(`name=${p.name.trim().slice(0, 128)}`)
  return lines.join('\n')
}

export function isNftShareV1Wire(raw: string): boolean {
  return raw.replace(/^\uFEFF/, '').trim().startsWith(MORG_NFTSHARE_V1)
}

export function parseNftShareV1Wire(raw: string): NftShareV1Payload | null {
  const t = raw.replace(/^\uFEFF/, '').trim()
  if (!isNftShareV1Wire(t)) return null
  const map: Record<string, string> = {}
  for (const line of t.split(/\r?\n/)) {
    const i = line.indexOf('=')
    if (i <= 0) continue
    map[line.slice(0, i).trim()] = line.slice(i + 1).trim()
  }
  const objectId = (map.objectId || '').toLowerCase()
  const passphrase = map.passphrase || ''
  if (!OID.test(objectId) || passphrase.length < 8) return null
  return {
    objectId,
    passphrase,
    contentType: map.contentType || undefined,
    name: map.name || undefined,
  }
}
