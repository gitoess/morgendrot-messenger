import { describe, expect, it } from 'vitest'
import {
  collectInboxPurgeLocalSiblingIds,
  isInboxPurgeLocalSibling,
  toLocalKeptAfterChainPurge,
} from '@/frontend/lib/inbox-purge-local-siblings'
import type { Message } from '@/frontend/lib/types'

const ME = '0x' + 'aa'.repeat(32)
const PEER = '0x' + 'bb'.repeat(32)
const SLOT = 'ab'.repeat(32)

describe('inbox-purge-local-siblings', () => {
  it('erkennt Optimistic als Geschwister derselben Tarn-Zeile', () => {
    const stealth: Message = {
      id: `stealth:${SLOT}:1`,
      from: ME,
      recipient: PEER,
      content: 'hallo tarn',
      timestamp: 1000,
      chainPurgeable: true,
      chainPurgeKind: 'stealth',
      chainNonce: '1',
    }
    const opt: Message = {
      id: `optimistic:dm:${PEER}:t999`,
      from: ME,
      recipient: PEER,
      content: 'hallo tarn',
      timestamp: 1001,
      chainPurgeable: false,
    }
    expect(isInboxPurgeLocalSibling(stealth, opt)).toBe(true)
    expect(collectInboxPurgeLocalSiblingIds(stealth, [stealth, opt])).toEqual(
      expect.arrayContaining([stealth.id, opt.id])
    )
  })

  it('toLocalKeptAfterChainPurge nimmt chainPurgeable', () => {
    const kept = toLocalKeptAfterChainPurge({
      id: 'x',
      from: ME,
      content: 'c',
      timestamp: 1,
      chainPurgeable: true,
      chainNonce: '9',
      chainPurgeKind: 'stealth',
    })
    expect(kept.chainPurgeable).toBe(false)
    expect(kept.id.startsWith('local-kept:')).toBe(true)
  })
})
