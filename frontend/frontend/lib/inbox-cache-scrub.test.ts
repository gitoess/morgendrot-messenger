import { beforeEach, describe, expect, it } from 'vitest'
import { INBOX_CACHE_KEY_PREFIX } from '@/frontend/lib/inbox-cache-key'
import { scrubIdsFromAllInboxCaches } from '@/frontend/lib/inbox-cache-scrub'

describe('scrubIdsFromAllInboxCaches', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('entfernt IDs aus Cache-Envelope', () => {
    const key = `${INBOX_CACHE_KEY_PREFIX}test:__server__:anon`
    localStorage.setItem(
      key,
      JSON.stringify({
        savedAtMs: Date.now(),
        messageCount: 2,
        messages: [
          { id: 'stealth:a:1', from: '0x1', content: 'x', timestamp: 1 },
          { id: 'keep-me', from: '0x1', content: 'y', timestamp: 2 },
        ],
      })
    )
    expect(scrubIdsFromAllInboxCaches(['stealth:a:1', 'optimistic:dm:1'])).toBe(1)
    const raw = JSON.parse(localStorage.getItem(key) || '{}') as {
      messages: { id: string }[]
    }
    expect(raw.messages.map((m) => m.id)).toEqual(['keep-me'])
  })
})
