import { describe, expect, it } from 'vitest'
import { buildStateNftPreviewSvg } from '@/frontend/lib/state-nft-preview'

describe('buildStateNftPreviewSvg', () => {
  it('embeds name value and escapes html', () => {
    const svg = buildStateNftPreviewSvg({
      name: 'A <B>',
      kindLabel: 'Scheckheft',
      value: 7,
      note: 'ok&fine',
    })
    expect(svg).toContain('Scheckheft')
    expect(svg).toContain('A &lt;B&gt;')
    expect(svg).toContain('>7<')
    expect(svg).toContain('ok&amp;fine')
    expect(svg.startsWith('<svg')).toBe(true)
  })
})
