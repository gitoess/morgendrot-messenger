import { describe, expect, it } from 'vitest'
import {
  buildStateNftHtml,
  classifyStateNftUi,
  parseStateNftPayload,
  serializeStateNftPayload,
  stateNftUiMime,
  stateValueFromPayload,
} from '@/frontend/lib/state-nft-payload'

describe('state-nft fields', () => {
  it('roundtrips a free field list inside 512 bytes', () => {
    const note = serializeStateNftPayload({
      v: 1,
      k: 'fields',
      rows: [
        { n: 'Öl', v: '12.03.' },
        { n: '', v: '' },
      ],
    })
    expect(note.length).toBeLessThanOrEqual(512)
    const back = parseStateNftPayload(note)
    expect(back.rows).toEqual([{ n: 'Öl', v: '12.03.' }])
    expect(stateValueFromPayload(back)).toBe(1)
  })

  it('turns an old scheckheft note into fields', () => {
    const rows = parseStateNftPayload(
      JSON.stringify({ v: 1, k: 'ledger', entries: [{ date: '2026-01-02', text: 'Öl' }] })
    )
    expect(rows.rows[0]).toEqual({ n: '2026-01-02', v: 'Öl' })
  })

  it('rejects a field list over 512 bytes', () => {
    expect(() =>
      serializeStateNftPayload({
        v: 1,
        k: 'fields',
        rows: Array.from({ length: 20 }, (_, i) => ({ n: `Feld${i}`, v: 'x'.repeat(40) })),
      })
    ).toThrow(/512/)
  })

  it('escapes html and keeps jpeg as cover', () => {
    const html = buildStateNftHtml('A <B>', { v: 1, k: 'fields', rows: [{ n: 'x', v: '1<2' }] })
    expect(html).toContain('A &lt;B&gt;')
    expect(html).toContain('1&lt;2')
    expect(classifyStateNftUi(new TextEncoder().encode(html))).toBe('card')
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0x00])
    expect(classifyStateNftUi(jpeg)).toBe('cover')
    expect(stateNftUiMime(jpeg)).toBe('image/jpeg')
    expect(classifyStateNftUi(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toBe('cover')
  })
})
