import { describe, expect, it, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { ChatViewContactSendMailboxSelect } from '@/frontend/components/chat-view-contact-send-mailbox-select'
import type { ContactMeshEntryClient } from '@/frontend/lib/api'

const RECIPIENT = `0x${'a'.repeat(64)}`
const PRIVATE_MB = `0x${'b'.repeat(64)}`
const SERVER_MB = `0x${'d'.repeat(64)}`

const entry: ContactMeshEntryClient = {
  label: 'Partner',
  mailboxPrivateId: PRIVATE_MB,
}

describe('ChatViewContactSendMailboxSelect (§ H.1a)', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('rendert nichts bei ungültiger Wallet', () => {
    const { container } = render(
      <ChatViewContactSendMailboxSelect recipientWallet="kurz" contactDirectory={{}} />
    )
    expect(container.firstChild).toBeNull()
  })

  it('zeigt Event-Hinweis bei Standard-Ziel', () => {
    render(
      <ChatViewContactSendMailboxSelect
        recipientWallet={RECIPIENT}
        contactDirectory={{ [RECIPIENT]: entry }}
      />
    )
    expect(screen.getByText(/Speicher auf der Chain/i)).toBeInTheDocument()
    expect(screen.getByText(/Flüchtig — Event auf der Chain/)).toBeInTheDocument()
    expect(screen.getByText(/nicht burnbar/)).toBeInTheDocument()
  })

  it('bei Burn-on-read: Event ausgeblendet, wechselt auf Mailbox-Slot', () => {
    window.localStorage.setItem('morgendrot.inbox.burnOnRead.v1', '1')
    const onTargetChange = vi.fn()
    render(
      <ChatViewContactSendMailboxSelect
        recipientWallet={RECIPIENT}
        contactDirectory={{ [RECIPIENT]: entry }}
        serverMailboxId={SERVER_MB}
        onTargetChange={onTargetChange}
      />
    )
    expect(screen.getByText(/Burn-on-read: nur Mailbox/)).toBeInTheDocument()
    const select = screen.getByRole('combobox') as HTMLSelectElement
    expect([...select.options].some((o) => o.value === 'event')).toBe(false)
    expect(onTargetChange).toHaveBeenCalled()
    expect(onTargetChange.mock.calls.some((c) => c[0] !== 'event')).toBe(true)
  })

  it('bei Tarnmodus: nur Hauptpostfach, Event/Privat weg', () => {
    window.localStorage.setItem('morgendrot.composer.diskretSend.v1', '1')
    const onTargetChange = vi.fn()
    render(
      <ChatViewContactSendMailboxSelect
        recipientWallet={RECIPIENT}
        contactDirectory={{ [RECIPIENT]: entry }}
        serverMailboxId={SERVER_MB}
        onTargetChange={onTargetChange}
      />
    )
    expect(screen.getByText(/Tarnmodus: immer Hauptpostfach/)).toBeInTheDocument()
    const select = screen.getByRole('combobox') as HTMLSelectElement
    expect([...select.options].map((o) => o.value)).toEqual(['server'])
    expect(onTargetChange.mock.calls.some((c) => c[0] === 'server')).toBe(true)
  })

  it('ruft onTargetChange bei Slot-Wechsel auf', () => {
    const onTargetChange = vi.fn()
    render(
      <ChatViewContactSendMailboxSelect
        recipientWallet={RECIPIENT}
        contactDirectory={{ [RECIPIENT]: entry }}
        serverMailboxId={SERVER_MB}
        onTargetChange={onTargetChange}
      />
    )
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'private' } })
    expect(onTargetChange).toHaveBeenCalled()
    expect(onTargetChange.mock.calls[0]?.[0]).toBe('private')
    expect(String(onTargetChange.mock.calls[0]?.[1])).toMatch(/^0x/)
  })

  it('zeigt Postfach-Zeile wenn Privat-Slot gewählt', () => {
    window.localStorage.setItem(
      'morgendrot.contactSendMailboxSlot.v1',
      JSON.stringify({ [RECIPIENT]: 'private' })
    )
    render(
      <ChatViewContactSendMailboxSelect
        recipientWallet={RECIPIENT}
        contactDirectory={{ [RECIPIENT]: entry }}
        serverMailboxId={SERVER_MB}
      />
    )
    expect(screen.getByText(/nicht in deine eigene/)).toBeInTheDocument()
    expect((screen.getByRole('combobox') as HTMLSelectElement).value).toBe('private')
  })
})
