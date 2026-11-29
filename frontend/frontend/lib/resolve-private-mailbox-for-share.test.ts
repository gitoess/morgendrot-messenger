import { beforeEach, describe, expect, it } from 'vitest'
import { clearActiveSendMailbox, setActivePrivateMailboxObjectId } from '@/frontend/lib/my-mailbox-active'
import { addMyPrivateMailbox } from '@/frontend/lib/my-private-mailbox-store'
import { resolvePrivateMailboxForShare } from '@/frontend/lib/resolve-private-mailbox-for-share'

const PRIV = `0x${'ab'.repeat(32)}`
const PRIV2 = `0x${'cd'.repeat(32)}`

describe('resolvePrivateMailboxForShare', () => {
  beforeEach(() => {
    localStorage.clear()
    clearActiveSendMailbox()
  })

  it('none → empty + clear hint', () => {
    const r = resolvePrivateMailboxForShare()
    expect(r.objectId).toBe('')
    expect(r.hasStored).toBe(false)
    expect(r.statusHint).toMatch(/Keine private Mailbox/i)
  })

  it('stored but active=server → still shareable ID', () => {
    addMyPrivateMailbox({ objectId: PRIV })
    clearActiveSendMailbox()
    const r = resolvePrivateMailboxForShare()
    expect(r.objectId.toLowerCase()).toBe(PRIV.toLowerCase())
    expect(r.hasStored).toBe(true)
    expect(r.activeIsPrivate).toBe(false)
    expect(r.statusHint).toMatch(/Hauptpostfach/i)
  })

  it('active private wins over first stored', () => {
    addMyPrivateMailbox({ objectId: PRIV })
    addMyPrivateMailbox({ objectId: PRIV2 })
    setActivePrivateMailboxObjectId(PRIV2)
    const r = resolvePrivateMailboxForShare()
    expect(r.objectId.toLowerCase()).toBe(PRIV2.toLowerCase())
    expect(r.activeIsPrivate).toBe(true)
  })
})
