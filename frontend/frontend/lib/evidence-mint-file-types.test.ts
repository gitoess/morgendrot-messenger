import { describe, expect, it } from 'vitest'
import { guessEvidenceMintContentType } from '@/frontend/lib/evidence-mint-file-types'

describe('mint content type', () => {
  it('streicht charset, damit HTML nicht als Bild-NFT an der 16-KB-Grenze hängenbleibt', () => {
    const file = new File(['<html></html>'], 'karte.html', { type: 'text/html;charset=utf-8' })
    expect(guessEvidenceMintContentType(file)).toBe('text/html')
  })
})
