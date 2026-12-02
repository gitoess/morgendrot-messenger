import { describe, expect, it } from 'vitest'
import { groupNftGalleryItems, nftKindLabel, nftSeriesBaseName } from '@/frontend/lib/nft-gallery-groups'

describe('nft gallery groups', () => {
  it('streift die Seriennummer ab und lässt Bild und Zustand getrennt', () => {
    expect(nftSeriesBaseName('Bautagebuch #12')).toBe('Bautagebuch')
    expect(nftKindLabel({ classification: 'zustand' })).toBe('Zustands-NFT')
    expect(nftKindLabel({})).toBe('Bild-NFT')
    const groups = groupNftGalleryItems([
      { objectId: '0x2', name: 'Logo #2', classification: 'evidence' },
      { objectId: '0x1', name: 'Logo #1', classification: 'evidence' },
      { objectId: '0x3', name: 'Logo #1', classification: 'zustand' },
    ])
    expect(groups).toHaveLength(2)
    expect(groups[0].title).toBe('Logo')
    expect(groups[0].kindLabel).toBe('Bild-NFT')
    expect(groups[0].items.map((i) => i.objectId)).toEqual(['0x1', '0x2'])
    expect(groups[1].kindLabel).toBe('Zustands-NFT')
  })
})