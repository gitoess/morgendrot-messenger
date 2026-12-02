import { describe, expect, it } from 'vitest'
import { prepareStateNftRaster, STATE_NFT_PHOTO_MAX_BYTES } from '@/frontend/lib/state-nft-photo'

describe('state nft photo cap', () => {
  it('lässt ein Bild unter 48 KB unverändert', async () => {
    const raw = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3])
    const fit = await prepareStateNftRaster(raw, 'image/png')
    expect(fit.resized).toBe(false)
    expect(fit.contentType).toBe('image/png')
    expect(fit.bytes).toBe(raw)
    expect(STATE_NFT_PHOTO_MAX_BYTES).toBe(48_000)
  })

  it('lehnt kein Raster ab, ohne es anzufassen', async () => {
    await expect(prepareStateNftRaster(new Uint8Array([1, 2, 3]), 'text/html')).rejects.toThrow(/PNG/)
  })
})
