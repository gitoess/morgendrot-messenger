import { describe, expect, it } from 'vitest'
import { gasForStored } from '@/frontend/lib/state-nft-actions'
import { groupStateUiChunks, openStateUi, sealStateUi, splitStateUiChunks, STATE_UI_CHUNKS_PER_TX } from '@/frontend/lib/state-nft-blob'

describe('state nft blob', () => {
  it('lässt kleine Bytes ohne Rahmen', async () => {
    const raw = new TextEncoder().encode('<html></html>')
    const sealed = await sealStateUi(raw)
    expect(sealed).toEqual(raw)
    const opened = await openStateUi(sealed)
    expect(opened).toMatchObject({ status: 'ready', encrypted: false })
  })

  it('erkennt eine unvollständige große Karte und prüft den Hash', async () => {
    const payload = new Uint8Array(20_000)
    payload[0] = 7
    const sealed = await sealStateUi(payload)
    expect(sealed[0]).toBe('M'.charCodeAt(0))
    const chunks = splitStateUiChunks(sealed, 16_000)
    expect(chunks.length).toBe(2)
    const partial = await openStateUi(chunks[0]!)
    expect(partial.status).toBe('partial')
    const ready = await openStateUi(sealed)
    expect(ready).toMatchObject({ status: 'ready', encrypted: false })
    if (ready.status === 'ready') expect(ready.bytes.length).toBe(20_000)
    const broken = sealed.slice()
    broken[broken.length - 1] ^= 1
    expect((await openStateUi(broken)).status).toBe('bad')
    expect(groupStateUiChunks(chunks, 4)).toHaveLength(1)
    expect(STATE_UI_CHUNKS_PER_TX).toBe(1)
    expect(groupStateUiChunks(chunks)).toHaveLength(2)
    expect(gasForStored(16_000)).toBe(500_000_000n)
    expect(gasForStored(144_000)).toBe(500_000_000n)
  })
})
