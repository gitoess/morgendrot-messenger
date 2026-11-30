'use client'

/**
 * F2 Paket 3: Plain-Text-/Badge-/TTS-UI aus chat-message-body (kein Wire-Crypto).
 */

import { useEffect, useState } from 'react'
import { ChevronDown, ChevronUp, Square, Volume2 } from 'lucide-react'
import { cn } from '@/lib/utils'

export const TXT_PREVIEW_CHARS = 480
export const TXT_COLLAPSE_MAX_H = 'max-h-36' /* 9rem */

export function IncompleteMediaBadge({ title }: { title: string }) {
  return (
    <span
      className="pointer-events-none absolute left-2 top-2 z-[1] rounded bg-amber-500/90 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-black shadow-sm"
      title={title}
      role="status"
    >
      Unvollständig
    </span>
  )
}

export function downloadTextFile(fileName: string, utf8Text: string) {
  const blob = new Blob([utf8Text], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

export function CollapsiblePlainText({
  text,
  className,
}: {
  text: string
  className?: string
}) {
  const long = text.length > TXT_PREVIEW_CHARS || text.split('\n').length > 8
  const [open, setOpen] = useState(!long)
  const preview = long && !open ? text.slice(0, TXT_PREVIEW_CHARS).trimEnd() + '…' : text

  return (
    <div className="space-y-1.5">
      <pre
        className={cn(
          'overflow-auto whitespace-pre-wrap break-words rounded-md border border-border bg-muted/30 p-2.5 text-sm text-foreground leading-relaxed',
          !open && long ? `${TXT_COLLAPSE_MAX_H}` : 'max-h-96',
          className
        )}
      >
        {preview}
      </pre>
      {long ? (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
        >
          {open ? (
            <>
              <ChevronUp className="h-3.5 w-3.5" aria-hidden />
              Weniger
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5" aria-hidden />
              Volltext ({text.length.toLocaleString('de-DE')} Zeichen)
            </>
          )}
        </button>
      ) : null}
    </div>
  )
}

export function TextToSpeechButton({ text }: { text: string }) {
  const [supported, setSupported] = useState(false)
  const [speaking, setSpeaking] = useState(false)

  useEffect(() => {
    const ok =
      typeof window !== 'undefined' &&
      typeof window.speechSynthesis !== 'undefined' &&
      typeof SpeechSynthesisUtterance !== 'undefined'
    setSupported(ok)
  }, [])

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && typeof window.speechSynthesis !== 'undefined') {
        window.speechSynthesis.cancel()
      }
    }
  }, [])

  if (!supported || !text.trim()) return null

  const onToggle = () => {
    const synth = window.speechSynthesis
    if (speaking || synth.speaking) {
      synth.cancel()
      setSpeaking(false)
      return
    }
    const maxChars = 2400
    const speakable = text.trim().slice(0, maxChars)
    const utter = new SpeechSynthesisUtterance(speakable)
    utter.lang = 'de-DE'
    utter.rate = 1
    utter.pitch = 1
    utter.onend = () => setSpeaking(false)
    utter.onerror = () => setSpeaking(false)
    synth.cancel()
    setSpeaking(true)
    synth.speak(utter)
  }

  return (
    <button
      type="button"
      onClick={onToggle}
      className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-xs font-medium text-foreground hover:bg-muted"
      title={speaking ? 'Vorlesen stoppen' : 'Text vorlesen'}
    >
      {speaking ? <Square className="h-3.5 w-3.5" aria-hidden /> : <Volume2 className="h-3.5 w-3.5" aria-hidden />}
      {speaking ? 'Stopp' : 'Vorlesen'}
    </button>
  )
}
