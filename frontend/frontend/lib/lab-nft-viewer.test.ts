import { describe, expect, it, beforeEach, afterEach } from 'vitest'
import {
  LAB_NFT_VIEWER_DEFAULT_PATH,
  LAB_NFT_VIEWER_LS_KEY,
  buildLabNftViewerHref,
  isPlausibleLabObjectId,
  labViewerNetworkHintFromRpc,
  readLabNftViewerBaseUrl,
  writeLabNftViewerBaseUrl,
} from '@/frontend/lib/lab-nft-viewer'

const OID = `0x${'ab'.repeat(32)}`

describe('lab-nft-viewer', () => {
  beforeEach(() => {
    localStorage.removeItem(LAB_NFT_VIEWER_LS_KEY)
  })
  afterEach(() => {
    localStorage.removeItem(LAB_NFT_VIEWER_LS_KEY)
  })

  it('validiert Object-ID', () => {
    expect(isPlausibleLabObjectId(OID)).toBe(true)
    expect(isPlausibleLabObjectId('0x123')).toBe(false)
  })

  it('Default-Pfad und Pref', () => {
    expect(readLabNftViewerBaseUrl()).toBe(LAB_NFT_VIEWER_DEFAULT_PATH)
    writeLabNftViewerBaseUrl('https://example.test/viewer.html')
    expect(readLabNftViewerBaseUrl()).toBe('https://example.test/viewer.html')
    writeLabNftViewerBaseUrl(null)
    expect(readLabNftViewerBaseUrl()).toBe(LAB_NFT_VIEWER_DEFAULT_PATH)
  })

  it('baut Href mit id + rpc', () => {
    const href = buildLabNftViewerHref({
      objectId: OID,
      rpcUrl: 'https://api.testnet.iota.cafe',
    })
    expect(typeof href).toBe('string')
    if (typeof href === 'string') {
      expect(href).toContain(OID)
      expect(href).toContain('rpc=')
      expect(href).toContain('testnet')
    }
  })

  it('öffnet ohne Object-ID (Startseite)', () => {
    const href = buildLabNftViewerHref({ rpcUrl: 'https://api.testnet.iota.cafe' })
    expect(typeof href).toBe('string')
    if (typeof href === 'string') {
      expect(href).not.toContain('id=')
      expect(href).toContain('testnet')
    }
  })

  it('network hint', () => {
    expect(labViewerNetworkHintFromRpc('https://api.mainnet.iota.cafe')).toBe('mainnet')
    expect(labViewerNetworkHintFromRpc('https://api.testnet.iota.cafe')).toBe('testnet')
    expect(labViewerNetworkHintFromRpc('https://custom.example')).toBe(null)
  })
})
