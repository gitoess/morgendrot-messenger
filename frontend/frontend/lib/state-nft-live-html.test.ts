import { describe, expect, it } from 'vitest'
import { keepEditedHtml, prepareStateHtmlForEdit } from '@/frontend/lib/state-nft-live-html'

describe('state nft live html', () => {
  it('injects a bridge once and keeps edited rows on the next open', () => {
    const src = `<!DOCTYPE html><html><body><table><tbody id="tbody"></tbody></table>
<script>
  addRow('LoRa Knoten Setup', 2, 85);
  addRow('Montage & Einweisung', 1, 120);
</script></body></html>`
    const edit = prepareStateHtmlForEdit(src)
    expect(edit).toContain('data-morg-bridge')
    expect(prepareStateHtmlForEdit(edit)).toBe(edit)
    const saved = keepEditedHtml(edit.replace('data-morg-bridge', 'data-morg-bridge'))
    expect(saved).toContain("rows.length")
    expect(saved).toContain("else if (typeof calc === 'function') calc();")
  })
})
