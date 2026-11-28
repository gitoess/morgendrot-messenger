import { describe, expect, it } from 'vitest'
import {
  filterComposerSendMailboxOptions,
  preferComposerSendMailboxTarget,
  type SendMailboxTargetOption,
} from '@/frontend/lib/contact-mailbox-slots'

const OPTS: SendMailboxTargetOption[] = [
  { value: 'event', label: 'Event' },
  { value: 'server', label: 'Haupt' },
  { value: 'private', label: 'Privat Kontakt' },
  { value: 'own', label: 'Meine' },
]

describe('filterComposerSendMailboxOptions', () => {
  it('Tarnmodus: nur server', () => {
    expect(filterComposerSendMailboxOptions(OPTS, { diskret: true }).map((o) => o.value)).toEqual([
      'server',
    ])
  })

  it('Burn: kein Event', () => {
    expect(
      filterComposerSendMailboxOptions(OPTS, { burnOnRead: true }).map((o) => o.value)
    ).not.toContain('event')
  })

  it('prefer: Event bei Diskret → server', () => {
    const filtered = filterComposerSendMailboxOptions(OPTS, { diskret: true })
    expect(preferComposerSendMailboxTarget(filtered, 'event', { diskret: true })).toBe('server')
  })

  it('Fremd-Chat: own ausgeblendet (PrivateMailbox nur recipient==owner)', () => {
    expect(
      filterComposerSendMailboxOptions(OPTS, { recipientIsSelf: false }).map((o) => o.value)
    ).not.toContain('own')
    expect(
      filterComposerSendMailboxOptions(OPTS, { recipientIsSelf: true }).map((o) => o.value)
    ).toContain('own')
  })
})
