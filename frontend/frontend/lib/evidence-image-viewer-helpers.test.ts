import { describe, expect, it } from 'vitest'
import {
  galleryItemPreviewMime,
  galleryPreviewIsRasterOrSvg,
  isRevocableObjectUrl,
  metaFromDescription,
} from '@/frontend/lib/evidence-image-viewer-helpers'

describe('evidence-image-viewer-helpers', () => {
  it('galleryItemPreviewMime bevorzugt previewMime', () => {
    expect(
      galleryItemPreviewMime({
        previewMime: 'text/html',
        parsed: { mime: 'image/png', bytes: new Uint8Array() } as never,
      })
    ).toBe('text/html')
    expect(galleryItemPreviewMime({ parsed: { mime: 'Image/JPEG', bytes: new Uint8Array() } as never })).toBe(
      'image/jpeg'
    )
  })

  it('galleryPreviewIsRasterOrSvg', () => {
    expect(galleryPreviewIsRasterOrSvg('image/png')).toBe(true)
    expect(galleryPreviewIsRasterOrSvg('image/svg+xml')).toBe(true)
    expect(galleryPreviewIsRasterOrSvg('text/html')).toBe(false)
  })

  it('metaFromDescription leer', () => {
    expect(metaFromDescription()).toEqual({ attrs: [] })
    expect(metaFromDescription('')).toEqual({ attrs: [] })
  })

  it('isRevocableObjectUrl', () => {
    expect(isRevocableObjectUrl('blob:http://x')).toBe(true)
    expect(isRevocableObjectUrl('https://x')).toBe(false)
  })
})
