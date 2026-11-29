'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Check, ChevronDown, ChevronRight, Copy, Send } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  getContactAvatarDataUrl,
  sha256HexUtf8,
  CONTACT_AVATAR_CHANGED_EVENT,
} from '@/frontend/lib/contact-avatar-local-store'
import {
  buildVisitenkarteShare,
  defaultVisitenkarteShareFlags,
  type VisitenkarteShareFlags,
} from '@/frontend/lib/visitenkarte-share'
import { getDirectChatEcdhOwnPubRawBase64 } from '@/frontend/lib/direct-chat-ecdh-session'
import {
  ACTIVE_MAILBOX_CHANGED_EVENT,
} from '@/frontend/lib/my-mailbox-active'
import { resolvePrivateMailboxForShare } from '@/frontend/lib/resolve-private-mailbox-for-share'

function FlagRow(p: {
  id: string
  label: string
  checked: boolean
  disabled?: boolean
  onChange: (v: boolean) => void
  hint?: string
}) {
  return (
    <label htmlFor={p.id} className="flex cursor-pointer items-start gap-2 text-sm">
      <input
        id={p.id}
        type="checkbox"
        className="mt-1 h-4 w-4 shrink-0 rounded border-border"
        checked={p.checked}
        disabled={p.disabled}
        onChange={(e) => p.onChange(e.target.checked)}
      />
      <span className="min-w-0">
        <span className="font-medium text-foreground">{p.label}</span>
        {p.hint ? <span className="mt-0.5 block text-xs text-muted-foreground">{p.hint}</span> : null}
      </span>
    </label>
  )
}

function shortId(id: string): string {
  const t = id.trim()
  if (t.length < 14) return t
  return `${t.slice(0, 8)}…${t.slice(-6)}`
}

export function ChatViewVisitenkarteShare(p: {
  address: string
  displayName?: string | null
  telegramChatId?: string | null
  meshNodeId?: string | null
  /** Klartext in den Composer legen (Empfänger bleibt). */
  onSendAsMessage?: (plainText: string) => void
  /** Default zu — Checklisten nicht die ganze „Ich“-Seite füllen. */
  defaultExpanded?: boolean
}) {
  const addrOk = /^0x[a-fA-F0-9]{64}$/i.test(p.address.trim())
  const name = (p.displayName ?? '').trim()
  const tg = (p.telegramChatId ?? '').trim()
  const mesh = (p.meshNodeId ?? '').trim()
  const ecdh = typeof window !== 'undefined' ? getDirectChatEcdhOwnPubRawBase64() : null

  const [mbTick, setMbTick] = useState(0)
  const mbRes = useMemo(() => resolvePrivateMailboxForShare(), [mbTick])
  const mailboxId = mbRes.objectId

  const [open, setOpen] = useState(Boolean(p.defaultExpanded))
  const [hasAvatar, setHasAvatar] = useState(() =>
    addrOk ? Boolean(getContactAvatarDataUrl(p.address)) : false
  )
  const [avatarPack, setAvatarPack] = useState<{ dataUrl: string; hash: string } | null>(null)

  const [flags, setFlags] = useState<VisitenkarteShareFlags>(() =>
    defaultVisitenkarteShareFlags({
      hasDisplayName: Boolean(name),
      hasTelegram: Boolean(tg),
      hasEcdh: Boolean(ecdh),
      hasMailbox: Boolean(mailboxId),
      hasMeshNode: Boolean(mesh),
      hasAvatar,
    })
  )
  const [copied, setCopied] = useState<'text' | 'qr' | null>(null)
  const [err, setErr] = useState('')

  useEffect(() => {
    const bump = () => setMbTick((n) => n + 1)
    window.addEventListener(ACTIVE_MAILBOX_CHANGED_EVENT, bump)
    window.addEventListener('storage', bump)
    return () => {
      window.removeEventListener(ACTIVE_MAILBOX_CHANGED_EVENT, bump)
      window.removeEventListener('storage', bump)
    }
  }, [])

  useEffect(() => {
    if (!addrOk) return
    const refresh = () => setHasAvatar(Boolean(getContactAvatarDataUrl(p.address)))
    refresh()
    window.addEventListener(CONTACT_AVATAR_CHANGED_EVENT, refresh)
    return () => window.removeEventListener(CONTACT_AVATAR_CHANGED_EVENT, refresh)
  }, [addrOk, p.address])

  useEffect(() => {
    if (!p.address) return
    setFlags((prev) => ({
      ...defaultVisitenkarteShareFlags({
        hasDisplayName: Boolean(name),
        hasTelegram: Boolean(tg),
        hasEcdh: Boolean(getDirectChatEcdhOwnPubRawBase64()),
        hasMailbox: Boolean(mailboxId),
        hasMeshNode: Boolean(mesh),
        hasAvatar,
      }),
      includeAvatarThumb: prev.includeAvatarThumb && hasAvatar,
    }))
  }, [p.address, name, tg, mesh, mailboxId, hasAvatar])

  useEffect(() => {
    if (!flags.includeAvatarThumb || !addrOk) {
      setAvatarPack(null)
      return
    }
    const url = getContactAvatarDataUrl(p.address)
    if (!url) {
      setAvatarPack(null)
      return
    }
    let cancelled = false
    void sha256HexUtf8(url).then((hash) => {
      if (!cancelled) setAvatarPack({ dataUrl: url, hash })
    })
    return () => {
      cancelled = true
    }
  }, [flags.includeAvatarThumb, addrOk, p.address, hasAvatar])

  const built = useMemo(() => {
    if (!addrOk) return null
    try {
      return buildVisitenkarteShare({
        address: p.address,
        displayName: name || undefined,
        telegramChatId: tg || undefined,
        meshNodeId: mesh || undefined,
        ecdhPubB64: getDirectChatEcdhOwnPubRawBase64() || undefined,
        mailboxObjectId: mailboxId || undefined,
        avatarThumbDataUrl: avatarPack?.dataUrl,
        avatarHashHex: avatarPack?.hash,
        flags,
      })
    } catch (e) {
      return { error: e instanceof Error ? e.message : String(e) }
    }
  }, [addrOk, p.address, name, tg, mesh, mailboxId, flags, avatarPack])

  const copy = useCallback(async (kind: 'text' | 'qr') => {
    if (!built || 'error' in built) return
    const v = kind === 'text' ? built.plainText : built.qrJson
    try {
      await navigator.clipboard.writeText(v)
      setCopied(kind)
      setErr('')
      setTimeout(() => setCopied(null), 2000)
    } catch {
      setErr('Zwischenablage nicht verfügbar.')
    }
  }, [built])

  const sendAsMessage = useCallback(() => {
    if (!built || 'error' in built || !p.onSendAsMessage) return
    p.onSendAsMessage(built.plainText)
  }, [built, p])

  if (!addrOk) return null

  const mailboxHint = mailboxId
    ? `${shortId(mailboxId)} · ${mbRes.statusHint}`
    : mbRes.statusHint

  return (
    <div className="rounded-lg border border-border/70 bg-muted/20">
      <button
        type="button"
        className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <span>
          <span className="block text-sm font-semibold text-foreground">Visitenkarte teilen</span>
          <span className="mt-0.5 block text-xs text-muted-foreground">
            {open
              ? 'Felder wählen → Nachricht / Text / QR'
              : 'Zugeklappt — öffnen zum Teilen an Partner'}
          </span>
        </span>
        {open ? <ChevronDown className="h-4 w-4 shrink-0" /> : <ChevronRight className="h-4 w-4 shrink-0" />}
      </button>
      {open ? (
        <div className="space-y-3 border-t border-border/60 px-3 pb-3 pt-2">
          <div className="space-y-2">
            <FlagRow
              id="vk-name"
              label="Anzeigename"
              checked={flags.includeDisplayName}
              disabled={!name}
              hint={name ? name : 'Kein Name gesetzt'}
              onChange={(v) => setFlags((f) => ({ ...f, includeDisplayName: v }))}
            />
            <FlagRow
              id="vk-wallet"
              label="Wallet-ID"
              checked
              disabled
              hint="Immer enthalten"
              onChange={() => {}}
            />
            <FlagRow
              id="vk-mb"
              label="Private Mailbox"
              checked={flags.includeMailbox}
              disabled={!mailboxId}
              hint={mailboxHint}
              onChange={(v) => setFlags((f) => ({ ...f, includeMailbox: v }))}
            />
            <FlagRow
              id="vk-tg"
              label="Telegram-Chat-ID"
              checked={flags.includeTelegram}
              disabled={!tg}
              hint={tg ? 'Nur im Klartext (nicht im QR-Schema)' : 'Keine eigene TG-ID'}
              onChange={(v) => setFlags((f) => ({ ...f, includeTelegram: v }))}
            />
            <FlagRow
              id="vk-mesh"
              label="Funk-Node-ID"
              checked={flags.includeMeshNode}
              disabled={!mesh}
              hint={mesh ? 'Nur im Klartext' : 'Keine Node-ID im Telefonbuch'}
              onChange={(v) => setFlags((f) => ({ ...f, includeMeshNode: v }))}
            />
            <FlagRow
              id="vk-ecdh"
              label="ECDH / Peering-Pub"
              checked={flags.includeEcdh}
              disabled={!ecdh}
              hint={ecdh ? 'Feld e im Kontakt-QR' : 'Kein ECDH-Pub in der Sitzung'}
              onChange={(v) => setFlags((f) => ({ ...f, includeEcdh: v }))}
            />
            <FlagRow
              id="vk-avatar"
              label="Profilbild (Thumb + Hash)"
              checked={flags.includeAvatarThumb}
              disabled={!hasAvatar}
              hint={
                hasAvatar
                  ? 'Nur Klartext/Nachricht — nicht im QR.'
                  : 'Zuerst Profilbild setzen'
              }
              onChange={(v) => setFlags((f) => ({ ...f, includeAvatarThumb: v }))}
            />
          </div>
          {built && 'error' in built ? (
            <p className="text-xs text-destructive">{built.error}</p>
          ) : null}
          {err ? <p className="text-xs text-destructive">{err}</p> : null}
          <div className="flex flex-wrap gap-2">
            {p.onSendAsMessage ? (
              <Button type="button" size="sm" onClick={sendAsMessage}>
                <Send className="mr-1 h-3.5 w-3.5" aria-hidden />
                Als Nachricht
              </Button>
            ) : null}
            <Button type="button" size="sm" variant="secondary" onClick={() => void copy('text')}>
              {copied === 'text' ? (
                <>
                  <Check className="mr-1 h-3.5 w-3.5" aria-hidden /> Kopiert
                </>
              ) : (
                <>
                  <Copy className="mr-1 h-3.5 w-3.5" aria-hidden /> Text kopieren
                </>
              )}
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => void copy('qr')}>
              {copied === 'qr' ? (
                <>
                  <Check className="mr-1 h-3.5 w-3.5" aria-hidden /> QR-JSON
                </>
              ) : (
                <>QR-JSON kopieren</>
              )}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
