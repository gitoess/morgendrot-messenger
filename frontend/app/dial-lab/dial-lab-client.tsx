'use client'

/**
 * Isolierte Stufe-A-Spielwiese — Dark-Glass Optik (ruhig/edel).
 * Keine Imports aus produktiven Chat-Komponenten / Hooks.
 */

import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'

type DialSlotId = 'send' | 'iota' | 'telegram' | 'radio' | 'photo' | 'location' | 'link' | 'file'

type DialSlot = {
  id: DialSlotId
  label: string
  subtitle: string
}

/** Beispiel-Belegung der 4 Richtungen (Whitelist-Smoke) — Namen beispielhaft. */
const PRESET_ALLTAG: DialSlot[] = [
  { id: 'send', label: 'Senden', subtitle: 'Schnellaktion' },
  { id: 'iota', label: 'IOTA', subtitle: 'Online-Kanal' },
  { id: 'telegram', label: 'Telegram', subtitle: 'Bridge' },
  { id: 'radio', label: 'Radio', subtitle: 'Funk / Mesh' },
]

const PRESET_EINSATZ: DialSlot[] = [
  { id: 'photo', label: 'Foto', subtitle: 'Beweis' },
  { id: 'location', label: 'Standort', subtitle: 'Pin' },
  { id: 'link', label: 'Link', subtitle: 'Browser' },
  { id: 'file', label: 'Datei', subtitle: 'PDF / Anhang' },
]

type PresetId = 'alltag' | 'einsatz'

const BG = '#0B1115'
const PANEL = '#10191F'
const BUBBLE_IN = '#15232C'
const BUBBLE_OUT_A = '#173442'
const BUBBLE_OUT_B = '#1a3d4f'
const ACCENT = '#2CA8CC'
const HAIR = 'rgba(255,255,255,0.08)'
const GLOW = 'rgba(44,168,204,0.25)'

const CONTACTS = [
  { name: 'Alex Chen', preview: 'Koordinaten bestätigt.', at: '21:48', online: true, initial: 'A' },
  { name: 'Maria Torres', preview: 'Radio-Check OK.', at: '20:12', online: true, initial: 'M' },
  { name: 'Field Ops', preview: 'Lagebild aktualisiert.', at: '18:04', online: false, initial: 'F' },
  { name: 'Northern Relay', preview: 'Peer in Reichweite.', at: 'Gestern', online: false, initial: 'N' },
  { name: 'Elena K.', preview: 'Diskret empfangen.', at: 'Gestern', online: true, initial: 'E' },
]

const MOCK_MESSAGES = [
  {
    from: 'peer' as const,
    text: 'Dial-Lab — nur Optik. Kein produktiver Send.',
    at: '21:46',
  },
  {
    from: 'me' as const,
    text: 'Plus öffnet das Glas-Rad. Escape schließt.',
    at: '21:47',
    discreet: false,
  },
  {
    from: 'me' as const,
    text: 'Beispiel-Bubble mit dezenter Diskret-Markierung.',
    at: '21:48',
    discreet: true,
  },
]

/** Desktop-Rad: oben / rechts / unten / links */
const CARDINAL_DEG = [-90, 0, 90, 180]

function arcAngleDeg(index: number, total: number): number {
  const start = 205
  const end = 335
  if (total <= 1) return (start + end) / 2
  return start + ((end - start) * index) / (total - 1)
}

function IconPlane() {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M4 12l16-7-5 15-3-6-8-2z" strokeLinejoin="round" />
    </svg>
  )
}
function IconIota() {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6">
      <circle cx="12" cy="6" r="1.6" fill="currentColor" stroke="none" />
      <circle cx="7" cy="14" r="1.6" fill="currentColor" stroke="none" />
      <circle cx="17" cy="14" r="1.6" fill="currentColor" stroke="none" />
      <circle cx="12" cy="18.5" r="1.6" fill="currentColor" stroke="none" />
      <path d="M12 7.6v9M8.2 13.2l7.6 0" opacity="0.45" />
    </svg>
  )
}
function IconTg() {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M3 11.5 21 4l-3.2 15.2-5.4-4.2-3.2 2.4.6-5.6L3 11.5z" strokeLinejoin="round" />
    </svg>
  )
}
function IconRadio() {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M12 14v6M8 20h8" strokeLinecap="round" />
      <path d="M12 14a4 4 0 0 0 4-4V7a4 4 0 0 0-8 0v3a4 4 0 0 0 4 4z" />
      <path d="M5.5 9.5a8 8 0 0 1 13 0M3.5 7a11 11 0 0 1 17 0" opacity="0.55" strokeLinecap="round" />
    </svg>
  )
}
function IconCamera() {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M4 8h3l2-2h6l2 2h3v11H4V8z" strokeLinejoin="round" />
      <circle cx="12" cy="13" r="3" />
    </svg>
  )
}
function IconPin() {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M12 21s5.5-5 5.5-9.5a5.5 5.5 0 1 0-11 0C6.5 16 12 21 12 21z" strokeLinejoin="round" />
      <circle cx="12" cy="11.5" r="2" />
    </svg>
  )
}
function IconLink() {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M9 8H7a4 4 0 0 0 0 8h2M15 8h2a4 4 0 0 1 0 8h-2M8 12h8" strokeLinecap="round" />
    </svg>
  )
}
function IconFile() {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M7 3h7l5 5v13H7V3z" strokeLinejoin="round" />
      <path d="M14 3v5h5" />
    </svg>
  )
}
function IconLock() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6">
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" strokeLinecap="round" />
    </svg>
  )
}
function IconShield() {
  return (
    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M12 3l7 3v5c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6l7-3z" strokeLinejoin="round" />
    </svg>
  )
}
function IconSearch() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6">
      <circle cx="11" cy="11" r="6.5" />
      <path d="M16.5 16.5 21 21" strokeLinecap="round" />
    </svg>
  )
}
function slotIcon(id: DialSlotId): ReactNode {
  switch (id) {
    case 'send':
      return <IconPlane />
    case 'iota':
      return <IconIota />
    case 'telegram':
      return <IconTg />
    case 'radio':
      return <IconRadio />
    case 'photo':
      return <IconCamera />
    case 'location':
      return <IconPin />
    case 'link':
      return <IconLink />
    case 'file':
      return <IconFile />
  }
}

export function DialLabClient() {
  const [preset, setPreset] = useState<PresetId>('alltag')
  const [open, setOpen] = useState(false)
  const [focusIdx, setFocusIdx] = useState(0)
  const [channel, setChannel] = useState<'all' | 'radio' | 'iota' | 'telegram'>('all')
  const [discreet, setDiscreet] = useState(true)
  const [activeContact, setActiveContact] = useState(0)
  const [toast, setToast] = useState<string | null>(null)
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const dialRootRef = useRef<HTMLDivElement | null>(null)
  const titleId = useId()

  const slots = useMemo(
    () => (preset === 'alltag' ? PRESET_ALLTAG : PRESET_EINSATZ).slice(0, 4),
    [preset]
  )
  const contact = CONTACTS[activeContact]!

  const showToast = useCallback((msg: string) => {
    setToast(msg)
    if (toastTimer.current) clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(null), 2200)
  }, [])

  useEffect(() => {
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current)
    }
  }, [])

  useEffect(() => {
    setFocusIdx(0)
  }, [preset])

  const closeDial = useCallback(() => setOpen(false), [])

  const activateSlot = useCallback(
    (slot: DialSlot) => {
      showToast(`Lab: „${slot.label}“ — Stub (Beispiel-Slot).`)
      setOpen(false)
    },
    [showToast]
  )

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        closeDial()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, closeDial])

  useEffect(() => {
    if (!open) return
    const onPointer = (e: MouseEvent | TouchEvent) => {
      const root = dialRootRef.current
      if (!root) return
      const target = e.target as Node | null
      if (target && root.contains(target)) return
      closeDial()
    }
    document.addEventListener('mousedown', onPointer)
    document.addEventListener('touchstart', onPointer)
    return () => {
      document.removeEventListener('mousedown', onPointer)
      document.removeEventListener('touchstart', onPointer)
    }
  }, [open, closeDial])

  const onDialWheel = (e: React.WheelEvent) => {
    if (!open || slots.length === 0) return
    e.preventDefault()
    const dir = e.deltaY > 0 ? 1 : -1
    setFocusIdx((i) => (i + dir + slots.length) % slots.length)
  }

  const slotBtnClass = (focused: boolean) =>
    `absolute flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border text-slate-100 transition md:h-[3.25rem] md:w-[3.25rem] ${
      focused ? 'text-white' : 'hover:text-white'
    }`

  const slotBtnStyle = (focused: boolean): React.CSSProperties => ({
    background: 'rgba(16,25,31,0.92)',
    borderColor: focused ? 'rgba(44,168,204,0.45)' : HAIR,
    boxShadow: focused ? `0 0 18px ${GLOW}` : '0 4px 14px rgba(0,0,0,0.35)',
    backdropFilter: 'blur(12px)',
  })

  return (
    <div className="flex min-h-screen flex-col text-slate-100" style={{ background: BG }}>
      {/* Top bar */}
      <header
        className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3"
        style={{ borderColor: HAIR, background: PANEL }}
      >
        <div>
          <p className="text-[10px] font-medium uppercase tracking-[0.16em]" style={{ color: ACCENT }}>
            Dial-Lab · Stufe A
          </p>
          <h1 id={titleId} className="text-sm font-semibold tracking-tight text-slate-50">
            Dark-Glass Messenger Mock
          </h1>
          <p className="mt-0.5 text-[11px] text-slate-500">Isoliert — keine produktive Sendelogik</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[10px] text-slate-500">Slots:</span>
          <div className="inline-flex rounded-full border p-0.5 text-[11px]" style={{ borderColor: HAIR }}>
            <button
              type="button"
              className="rounded-full px-2.5 py-1"
              style={
                preset === 'alltag'
                  ? { background: 'rgba(44,168,204,0.14)', color: ACCENT }
                  : { color: '#94a3b8' }
              }
              onClick={() => setPreset('alltag')}
            >
              Beispiel A
            </button>
            <button
              type="button"
              className="rounded-full px-2.5 py-1"
              style={
                preset === 'einsatz'
                  ? { background: 'rgba(44,168,204,0.14)', color: ACCENT }
                  : { color: '#94a3b8' }
              }
              onClick={() => setPreset('einsatz')}
            >
              Beispiel B
            </button>
          </div>
          <Link
            href="/"
            className="rounded-full border px-3 py-1 text-[11px] text-slate-400 hover:text-slate-200"
            style={{ borderColor: HAIR }}
          >
            ← Messenger
          </Link>
        </div>
      </header>

      {/* Kontakte + Chat (ohne Message-Proof-Spalte) */}
      <div className="mx-auto grid min-h-0 w-full max-w-[1200px] flex-1 grid-cols-1 lg:grid-cols-[260px_minmax(0,1fr)]">
        {/* Left contacts */}
        <aside
          className="hidden min-h-0 flex-col border-r lg:flex"
          style={{ background: PANEL, borderColor: HAIR }}
        >
          <div className="border-b p-4" style={{ borderColor: HAIR }}>
            <p className="mb-2 text-[11px] font-medium text-slate-400">Kontakte</p>
            <div
              className="flex items-center gap-2 rounded-xl border px-3 py-2 text-slate-500"
              style={{ borderColor: HAIR, background: 'rgba(11,17,21,0.65)' }}
            >
              <IconSearch />
              <input
                readOnly
                placeholder="Suchen…"
                className="w-full bg-transparent text-sm text-slate-300 placeholder:text-slate-600 focus:outline-none"
              />
            </div>
          </div>
          <ul className="flex-1 overflow-y-auto py-2">
            {CONTACTS.map((c, i) => {
              const active = i === activeContact
              return (
                <li key={c.name}>
                  <button
                    type="button"
                    onClick={() => setActiveContact(i)}
                    className="flex w-full items-center gap-3 px-4 py-3 text-left transition"
                    style={
                      active
                        ? { background: 'rgba(44,168,204,0.08)', boxShadow: `inset 2px 0 0 ${ACCENT}` }
                        : undefined
                    }
                  >
                    <span className="relative shrink-0">
                      <span
                        className="flex h-10 w-10 items-center justify-center rounded-full text-sm font-semibold text-slate-200"
                        style={{ background: '#1a2730', border: `1px solid ${HAIR}` }}
                      >
                        {c.initial}
                      </span>
                      {c.online ? (
                        <span
                          className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2"
                          style={{ background: '#22c55e', borderColor: PANEL }}
                        />
                      ) : null}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-sm font-medium text-slate-100">{c.name}</span>
                        <span className="shrink-0 text-[10px] text-slate-500">{c.at}</span>
                      </span>
                      <span className="mt-0.5 block truncate text-[12px] text-slate-500">{c.preview}</span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </aside>

        {/* Center chat */}
        <section className="relative flex min-h-0 min-w-0 flex-col" style={{ background: BG }}>
          <div className="border-b px-4 py-3" style={{ borderColor: HAIR, background: PANEL }}>
            <div className="flex items-center gap-3">
              <span
                className="relative flex h-10 w-10 items-center justify-center rounded-full text-sm font-semibold"
                style={{ background: '#1a2730', border: `1px solid ${HAIR}` }}
              >
                {contact.initial}
                {contact.online ? (
                  <span
                    className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2"
                    style={{ background: '#22c55e', borderColor: PANEL }}
                  />
                ) : null}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-50">{contact.name}</p>
                <p className="text-[11px] text-slate-500">
                  {contact.online ? 'Online · End-to-end' : 'Zuletzt gesehen · End-to-end'}
                </p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {(['all', 'radio', 'iota', 'telegram'] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setChannel(c)}
                  className="rounded-full px-3 py-1 text-[11px] font-medium capitalize"
                  style={
                    channel === c
                      ? {
                          background: 'rgba(44,168,204,0.12)',
                          color: ACCENT,
                          border: `1px solid rgba(44,168,204,0.28)`,
                        }
                      : { color: '#94a3b8', border: `1px solid ${HAIR}`, background: 'transparent' }
                  }
                >
                  {c === 'all' ? 'All' : c === 'radio' ? 'Radio' : c === 'iota' ? 'IOTA' : 'Telegram'}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setDiscreet((v) => !v)}
                className="ml-auto inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-medium"
                style={
                  discreet
                    ? {
                        background: 'rgba(44,168,204,0.1)',
                        color: ACCENT,
                        border: `1px solid rgba(44,168,204,0.28)`,
                        boxShadow: `0 0 16px ${GLOW}`,
                      }
                    : { color: '#94a3b8', border: `1px solid ${HAIR}` }
                }
              >
                <IconShield />
                Diskret senden
                <span className="text-[10px] opacity-70">(Empfänger verborgen)</span>
              </button>
            </div>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto px-4 py-5 md:px-6">
            {MOCK_MESSAGES.map((m, i) => (
              <div
                key={i}
                className={`max-w-[min(85%,28rem)] rounded-2xl px-4 py-3 text-[13px] leading-relaxed ${
                  m.from === 'me' ? 'ml-auto' : 'mr-auto'
                }`}
                style={
                  m.from === 'me'
                    ? {
                        background: `linear-gradient(160deg, ${BUBBLE_OUT_A}, ${BUBBLE_OUT_B})`,
                        border: `1px solid ${m.discreet ? 'rgba(44,168,204,0.28)' : HAIR}`,
                        boxShadow: m.discreet ? `0 0 20px ${GLOW}` : '0 6px 18px rgba(0,0,0,0.22)',
                      }
                    : {
                        background: BUBBLE_IN,
                        border: `1px solid ${HAIR}`,
                      }
                }
              >
                {m.from === 'me' && m.discreet ? (
                  <span
                    className="mb-1.5 inline-flex items-center gap-1 text-[10px] font-medium"
                    style={{ color: ACCENT }}
                  >
                    <IconShield /> Diskret
                  </span>
                ) : null}
                <p className="text-slate-100">{m.text}</p>
                <p className="mt-1.5 text-[10px] text-slate-500">{m.at}</p>
              </div>
            ))}
          </div>

          {/* Composer + dial */}
          <div
            ref={dialRootRef}
            className="relative border-t px-3 pb-[max(0.85rem,env(safe-area-inset-bottom))] pt-3 md:px-5"
            style={{ borderColor: HAIR, background: 'rgba(11,17,21,0.92)', backdropFilter: 'blur(14px)' }}
          >
            {open ? (
              <>
                {/* Desktop circle */}
                <div className="pointer-events-none absolute bottom-[4.75rem] right-6 z-30 hidden md:block">
                  <div
                    className="pointer-events-auto relative h-[13.5rem] w-[13.5rem] select-none"
                    onWheel={onDialWheel}
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby={titleId}
                  >
                    <div
                      className="absolute inset-2 rounded-full"
                      style={{
                        background:
                          'radial-gradient(circle at 50% 42%, rgba(44,168,204,0.12), rgba(16,25,31,0.88) 58%, rgba(11,17,21,0.95) 100%)',
                        border: `1px solid ${HAIR}`,
                        backdropFilter: 'blur(18px)',
                        boxShadow: `0 0 40px rgba(0,0,0,0.45), 0 0 28px ${GLOW}`,
                      }}
                    />
                    <div
                      className="absolute left-1/2 top-1/2 h-14 w-14 -translate-x-1/2 -translate-y-1/2 rounded-full"
                      style={{
                        background: 'rgba(16,25,31,0.9)',
                        border: `1px solid ${HAIR}`,
                      }}
                    />
                    {slots.map((slot, index) => {
                      const angle = CARDINAL_DEG[index] ?? -90
                      const rad = (angle * Math.PI) / 180
                      const r = 62
                      const cx = 108
                      const cy = 108
                      const focused = index === focusIdx
                      return (
                        <button
                          key={`d-${preset}-${slot.id}`}
                          type="button"
                          title={`${slot.label} — ${slot.subtitle}`}
                          aria-label={slot.label}
                          className={slotBtnClass(focused)}
                          style={{
                            ...slotBtnStyle(focused),
                            left: cx + Math.cos(rad) * r,
                            top: cy + Math.sin(rad) * r,
                          }}
                          onClick={() => activateSlot(slot)}
                          onFocus={() => setFocusIdx(index)}
                        >
                          {slotIcon(slot.id)}
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Mobile arc */}
                <div className="pointer-events-none absolute inset-x-0 bottom-full z-20 flex justify-center md:hidden">
                  <div
                    className="pointer-events-auto relative h-36 w-[18.5rem] select-none"
                    onWheel={onDialWheel}
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby={titleId}
                  >
                    <div
                      className="absolute inset-x-5 bottom-0 h-[6.75rem] rounded-t-[100%]"
                      style={{
                        background:
                          'radial-gradient(ellipse at 50% 120%, rgba(44,168,204,0.1), rgba(16,25,31,0.94) 55%)',
                        border: `1px solid ${HAIR}`,
                        borderBottom: 'none',
                        backdropFilter: 'blur(16px)',
                        boxShadow: `0 -10px 28px rgba(0,0,0,0.35), 0 0 20px ${GLOW}`,
                      }}
                    />
                    {slots.map((slot, index) => {
                      const angle = arcAngleDeg(index, slots.length)
                      const rad = (angle * Math.PI) / 180
                      const r = 86
                      const cx = 148
                      const cy = 140
                      const focused = index === focusIdx
                      return (
                        <button
                          key={`m-${preset}-${slot.id}`}
                          type="button"
                          title={`${slot.label} — ${slot.subtitle}`}
                          aria-label={slot.label}
                          className={slotBtnClass(focused)}
                          style={{
                            ...slotBtnStyle(focused),
                            left: cx + Math.cos(rad) * r,
                            top: cy + Math.sin(rad) * r,
                          }}
                          onClick={() => activateSlot(slot)}
                          onFocus={() => setFocusIdx(index)}
                        >
                          {slotIcon(slot.id)}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </>
            ) : null}

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                aria-label={open ? 'Rad schließen' : 'Rad öffnen'}
                aria-expanded={open}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-lg text-slate-200 transition"
                style={{
                  border: `1px solid ${open ? 'rgba(44,168,204,0.4)' : HAIR}`,
                  background: open ? 'rgba(44,168,204,0.1)' : 'rgba(16,25,31,0.9)',
                  boxShadow: open ? `0 0 16px ${GLOW}` : undefined,
                  color: open ? ACCENT : undefined,
                }}
                onClick={() => setOpen((v) => !v)}
              >
                {open ? '×' : '+'}
              </button>
              <input
                id="dial-lab-input"
                type="text"
                placeholder="Nachricht…"
                readOnly
                className="min-h-11 flex-1 rounded-full border px-4 text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none"
                style={{
                  borderColor: HAIR,
                  background: 'rgba(16,25,31,0.85)',
                }}
              />
              <button
                type="button"
                disabled
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-400"
                style={{ border: `1px solid ${HAIR}` }}
                title="Verschlüsselt (Mock)"
              >
                <IconLock />
              </button>
              <button
                type="button"
                disabled
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full opacity-80"
                style={{ background: ACCENT, color: BG }}
                title="Nur Lab"
              >
                <IconPlane />
              </button>
            </div>
            <p className="mt-2 text-center text-[10px] text-slate-600">
              Escape / Klick außerhalb schließt · Mausrad rotiert Fokus
            </p>
          </div>
        </section>
      </div>

      {toast ? (
        <div
          role="status"
          className="fixed bottom-24 left-1/2 z-50 max-w-[90vw] -translate-x-1/2 rounded-xl border px-4 py-2.5 text-center text-xs"
          style={{
            borderColor: 'rgba(44,168,204,0.3)',
            background: 'rgba(16,25,31,0.96)',
            color: ACCENT,
            boxShadow: `0 0 24px ${GLOW}`,
          }}
        >
          {toast}
        </div>
      ) : null}
    </div>
  )
}
