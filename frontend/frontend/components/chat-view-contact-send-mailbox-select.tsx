'use client'

import { useEffect, useMemo, useState } from 'react'
import type { ContactMeshEntryClient } from '@/frontend/lib/api'
import {
  type ContactSendMailboxTarget,
  buildSendMailboxTargetOptions,
  filterComposerSendMailboxOptions,
  preferComposerSendMailboxTarget,
  readContactSendMailboxTarget,
  writeContactSendMailboxTarget,
} from '@/frontend/lib/contact-mailbox-slots'
import { maskWalletAddress } from '@/frontend/lib/contact-phonebook-format'
import { resolveOutboundMailboxObjectId } from '@/frontend/lib/outbound-mailbox-routing'
import { composerMailboxIdForSendTarget } from '@/frontend/lib/sync-composer-mailbox-from-target'
import { useInboxBurnOnRead } from '@/frontend/hooks/use-inbox-burn-on-read'
import {
  DISKRET_SEND_CHANGED_EVENT,
  readDiskretSendEnabled,
} from '@/frontend/lib/diskret-send-pref'

export type ChatViewContactSendMailboxSelectProps = {
  recipientWallet: string
  /** Eigene Wallet — steuert, ob „Meine Private Mailbox“ sichtbar ist. */
  myAddress?: string
  contactDirectory: Record<string, ContactMeshEntryClient>
  serverMailboxId?: string
  className?: string
  /** Nach Änderung: neues Ziel + aufgelöste Object-ID (leer = Event). */
  onTargetChange?: (target: ContactSendMailboxTarget, resolvedObjectId: string) => void
}

function readInitialTarget(wallet: string): ContactSendMailboxTarget {
  if (!/^0x[a-f0-9]{64}$/.test(wallet)) return 'event'
  return readContactSendMailboxTarget(wallet) ?? 'event'
}

export function ChatViewContactSendMailboxSelect(p: ChatViewContactSendMailboxSelectProps) {
  const { recipientWallet, myAddress, contactDirectory, serverMailboxId, className, onTargetChange } =
    p
  const { burnOnReadEnabled } = useInboxBurnOnRead()
  const [diskretEnabled, setDiskretEnabled] = useState(false)
  const wallet = recipientWallet.trim().toLowerCase()
  const me = (myAddress ?? '').trim().toLowerCase()
  const recipientIsSelf = Boolean(me && wallet && me === wallet)
  const entry = /^0x[a-f0-9]{64}$/.test(wallet) ? contactDirectory[wallet] : undefined

  useEffect(() => {
    const sync = () => setDiskretEnabled(readDiskretSendEnabled())
    sync()
    window.addEventListener(DISKRET_SEND_CHANGED_EVENT, sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener(DISKRET_SEND_CHANGED_EVENT, sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  const allOptions = useMemo(
    () => buildSendMailboxTargetOptions(entry, serverMailboxId, wallet),
    [entry, serverMailboxId, wallet]
  )
  const options = useMemo(
    () =>
      filterComposerSendMailboxOptions(allOptions, {
        burnOnRead: burnOnReadEnabled,
        diskret: diskretEnabled,
        recipientIsSelf,
      }),
    [allOptions, burnOnReadEnabled, diskretEnabled, recipientIsSelf]
  )

  const [value, setValue] = useState<ContactSendMailboxTarget>(() => readInitialTarget(wallet))

  useEffect(() => {
    setValue(readInitialTarget(wallet))
  }, [wallet])

  const applyTarget = (target: ContactSendMailboxTarget) => {
    if (!options.some((o) => o.value === target)) return
    if (!/^0x[a-f0-9]{64}$/.test(wallet)) return
    writeContactSendMailboxTarget(wallet, target)
    setValue(target)
    const resolved = composerMailboxIdForSendTarget({
      recipientWallet: wallet,
      target,
      contactDirectory,
      serverMailboxId,
    })
    onTargetChange?.(target, resolved)
  }

  /** Ungültiges Ziel (Event bei Tarnmodus/Burn) → logisches Default. */
  useEffect(() => {
    if (!/^0x[a-f0-9]{64}$/.test(wallet) || options.length === 0) return
    const next = preferComposerSendMailboxTarget(options, value, {
      burnOnRead: burnOnReadEnabled,
      diskret: diskretEnabled,
    })
    if (next === value) return
    writeContactSendMailboxTarget(wallet, next)
    setValue(next)
    const resolved = composerMailboxIdForSendTarget({
      recipientWallet: wallet,
      target: next,
      contactDirectory,
      serverMailboxId,
    })
    onTargetChange?.(next, resolved)
  }, [
    burnOnReadEnabled,
    diskretEnabled,
    recipientIsSelf,
    wallet,
    value,
    options,
    contactDirectory,
    serverMailboxId,
    onTargetChange,
  ])

  if (!/^0x[a-f0-9]{64}$/.test(wallet)) return null

  if (options.length === 0) {
    return (
      <div className={className}>
        <p className="text-[10px] text-amber-700 dark:text-amber-300">
          {diskretEnabled
            ? 'Tarnmodus braucht das Hauptpostfach (MAILBOX_ID) — in den Ketten-IDs prüfen.'
            : 'Kein gültiges Speicher-Ziel verfügbar.'}
        </p>
      </div>
    )
  }

  const resolvedMb = resolveOutboundMailboxObjectId(contactDirectory, wallet, value)
  const selectLocked = diskretEnabled && options.length === 1

  return (
    <div className={className}>
      <label className="mb-1 block text-xs font-medium text-muted-foreground">
        Speicher auf der Chain
        <span className="mt-0.5 block font-normal text-[10px] text-muted-foreground/90">
          Event = flüchtig · Haupt = Shared · Kontakt-Privat = dessen PrivateMailbox (Visitenkarte /
          Telefonbuch) · „Meine“ nur bei Empfänger=ich
        </span>
      </label>
      <select
        value={value}
        disabled={selectLocked}
        onChange={(e) => applyTarget(e.target.value as ContactSendMailboxTarget)}
        className="w-full rounded-lg border border-border bg-input px-3 py-2.5 text-xs text-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-80"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {diskretEnabled ? (
        <p className="mt-1 text-[10px] text-violet-800 dark:text-violet-200">
          Tarnmodus: immer Hauptpostfach + slot_tag (Event/Privat/Team ausgeblendet). Absender-Gas
          bleibt im Explorer sichtbar.
        </p>
      ) : burnOnReadEnabled ? (
        <p className="mt-1 text-[10px] text-amber-800 dark:text-amber-200">
          Burn-on-read: nur Mailbox-Ziele (Event ausgeblendet — nicht löschbar).
        </p>
      ) : value === 'event' ? (
        <p className="mt-1 text-[10px] text-muted-foreground">
          Flüchtig — Event auf der Chain, kein Mailbox-Eintrag (nicht burnbar).
        </p>
      ) : value === 'private' ? (
        resolvedMb ? (
          <p className="mt-1 text-[10px] text-muted-foreground">
            Schreibt in die <strong>Private Mailbox des Kontakts</strong> (Telefonbuch / Visitenkarte)
            — nicht in deine eigene.
          </p>
        ) : (
          <p className="mt-1 text-[10px] text-amber-700 dark:text-amber-300">
            Kontakt-Privat fehlt — Visitenkarte übernehmen oder Telefonbuch → Erweitert.
          </p>
        )
      ) : value === 'own' ? (
        <p className="mt-1 text-[10px] text-muted-foreground">
          Notiz an dich: deine PrivateMailbox (Move: Empfänger = Owner).
        </p>
      ) : resolvedMb ? (
        <p className="mt-1 font-mono text-[10px] text-muted-foreground" title={resolvedMb}>
          Postfach: {maskWalletAddress(resolvedMb, 10, 8)}
        </p>
      ) : (
        <p className="mt-1 text-[10px] text-amber-700 dark:text-amber-300">
          Gewähltes Postfach noch leer — ID im Telefonbuch oder unter Meine Mailboxen setzen.
        </p>
      )}
    </div>
  )
}
