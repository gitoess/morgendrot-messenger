'use client'

/**
 * Zustand: das NFT selbst ändern.
 * HTML (Tabelle) wird so gespeichert, wie es im NFT steht.
 * Bild: draufklicken und tippen, das geschriebene Bild wird gespeichert.
 */

import { useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  decryptEvidenceImageBytes,
  encryptEvidenceImageBytes,
} from '@/frontend/lib/evidence-image-crypto'
import { prepareStateNftRaster, STATE_NFT_PHOTO_MAX_BYTES } from '@/frontend/lib/state-nft-photo'
import { recordIotaActivity } from '@/frontend/lib/iota-activity-local-log'
import { loadStateNft, writeStateNftUi } from '@/frontend/lib/state-nft-actions'
import { openStateUi, STATE_UI_PAYLOAD_MAX } from '@/frontend/lib/state-nft-blob'
import { getStateNftCallPackageId, getStateNftPackageId } from '@/frontend/lib/state-nft-package'
import { keepEditedHtml, prepareStateHtmlForEdit } from '@/frontend/lib/state-nft-live-html'
import { stateNftUiMime } from '@/frontend/lib/state-nft-payload'
import {
  listOwnedStateNfts,
  readLastStateNftObjectId,
  writeLastStateNftObjectId,
  type OwnedStateNftRow,
} from '@/frontend/lib/state-nft-owned'
import type { StateNftFields } from '@/frontend/lib/state-nft-view'

function isPackageId(id: string): boolean {
  const v = id.trim().toLowerCase()
  return v === getStateNftPackageId() || v === getStateNftCallPackageId()
}

function isRaster(mime: string | null): boolean {
  return mime === 'image/jpeg' || mime === 'image/png' || mime === 'image/webp' || mime === 'image/gif'
}

type InkMark = { x: number; y: number; text: string }

function ImageInk(p: {
  bytes: Uint8Array
  mime: string
  disabled?: boolean
  onReady: (exportBytes: () => Promise<Uint8Array>) => void
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const marksRef = useRef<InkMark[]>([])
  const activeRef = useRef<number>(-1)
  const imageRef = useRef<HTMLImageElement | null>(null)

  function paint() {
    const canvas = canvasRef.current
    const img = imageRef.current
    if (!canvas || !img) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    ctx.font = '20px sans-serif'
    ctx.textBaseline = 'top'
    ctx.lineWidth = 3
    ctx.strokeStyle = 'rgba(0,0,0,0.85)'
    ctx.fillStyle = '#fff'
    for (const m of marksRef.current) {
      ctx.strokeText(m.text, m.x, m.y)
      ctx.fillText(m.text, m.x, m.y)
    }
  }

  useEffect(() => {
    const url = URL.createObjectURL(new Blob([new Uint8Array(p.bytes)], { type: p.mime }))
    const img = new Image()
    img.onload = () => {
      imageRef.current = img
      const canvas = canvasRef.current
      if (!canvas) return
      const maxW = 640
      const scale = Math.min(1, maxW / Math.max(1, img.naturalWidth))
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale))
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))
      marksRef.current = []
      activeRef.current = -1
      paint()
    }
    img.src = url
    p.onReady(async () => {
      const hasText = marksRef.current.some((m) => m.text.length > 0)
      if (!hasText) return p.bytes
      const img = imageRef.current
      const disp = canvasRef.current
      if (!img || !disp) throw new Error('Bild fehlt.')
      const canvas = document.createElement('canvas')
      canvas.width = img.naturalWidth
      canvas.height = img.naturalHeight
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('Canvas 2D nicht verfügbar.')
      ctx.drawImage(img, 0, 0)
      const sx = img.naturalWidth / Math.max(1, disp.width)
      const sy = img.naturalHeight / Math.max(1, disp.height)
      ctx.font = `${Math.max(20, Math.round(20 * sx))}px sans-serif`
      ctx.textBaseline = 'top'
      ctx.lineWidth = Math.max(3, Math.round(3 * sx))
      ctx.strokeStyle = 'rgba(0,0,0,0.85)'
      ctx.fillStyle = '#fff'
      for (const m of marksRef.current) {
        ctx.strokeText(m.text, m.x * sx, m.y * sy)
        ctx.fillText(m.text, m.x * sx, m.y * sy)
      }
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('Bild nicht lesbar.'))),
          'image/webp',
          0.9
        )
      })
      const raw = new Uint8Array(await blob.arrayBuffer())
      return (await prepareStateNftRaster(raw, 'image/webp')).bytes
    })
    return () => URL.revokeObjectURL(url)
  }, [p.bytes, p.mime])

  return (
    <canvas
      ref={canvasRef}
      tabIndex={0}
      className="max-h-[32rem] w-full cursor-text bg-black outline-none"
      aria-label="Auf das Bild schreiben"
      onPointerDown={(e) => {
        if (p.disabled) return
        const canvas = canvasRef.current
        if (!canvas) return
        canvas.focus()
        const rect = canvas.getBoundingClientRect()
        const x = ((e.clientX - rect.left) / rect.width) * canvas.width
        const y = ((e.clientY - rect.top) / rect.height) * canvas.height
        marksRef.current.push({ x, y, text: '' })
        activeRef.current = marksRef.current.length - 1
      }}
      onKeyDown={(e) => {
        if (p.disabled) return
        const i = activeRef.current
        if (i < 0) return
        if (e.key === 'Backspace') {
          e.preventDefault()
          const m = marksRef.current[i]
          m.text = m.text.slice(0, -1)
          paint()
          return
        }
        if (e.key === 'Enter') {
          e.preventDefault()
          const m = marksRef.current[i]
          marksRef.current.push({ x: m.x, y: m.y + 24, text: '' })
          activeRef.current = marksRef.current.length - 1
          return
        }
        if (e.key.length === 1 && !e.metaKey && !e.ctrlKey) {
          e.preventDefault()
          marksRef.current[i].text += e.key
          paint()
        }
      }}
    />
  )
}

export function StateNftPanel(p: { disabled?: boolean; preferredObjectId?: string }) {
  const [objectId, setObjectId] = useState(() => {
    const pref = p.preferredObjectId?.trim() || readLastStateNftObjectId() || ''
    return isPackageId(pref) ? '' : pref
  })
  const [busy, setBusy] = useState(false)
  const [info, setInfo] = useState('')
  const [error, setError] = useState('')
  const [view, setView] = useState<StateNftFields | null>(null)
  const [owned, setOwned] = useState<OwnedStateNftRow[]>([])
  const frameRef = useRef<HTMLIFrameElement | null>(null)
  const exportInk = useRef<(() => Promise<Uint8Array>) | null>(null)
  const passRef = useRef('')
  const [plainBytes, setPlainBytes] = useState<Uint8Array | null>(null)
  const [lockedBytes, setLockedBytes] = useState<Uint8Array | null>(null)
  const [passInput, setPassInput] = useState('')
  const [gate, setGate] = useState<'open' | 'locked' | 'partial' | 'bad'>('open')
  const disabled = Boolean(p.disabled || busy)
  const mime = plainBytes ? stateNftUiMime(plainBytes) : null

  const htmlDoc = useMemo(() => {
    if (!plainBytes || mime !== 'text/html') return ''
    return prepareStateHtmlForEdit(new TextDecoder().decode(plainBytes))
  }, [plainBytes, mime])

  async function present(fields: StateNftFields) {
    setView(fields)
    setObjectId(fields.objectId)
    writeLastStateNftObjectId(fields.objectId)
    exportInk.current = null
    passRef.current = ''
    setPassInput('')
    const opened = await openStateUi(fields.uiBytes)
    if (opened.status === 'partial') {
      setGate('partial')
      setPlainBytes(null)
      setLockedBytes(null)
      setInfo(`Unvollständig: ${opened.have} von ${opened.total} B. Die Karte wird nicht angezeigt.`)
      return
    }
    if (opened.status === 'bad') {
      setGate('bad')
      setPlainBytes(null)
      setLockedBytes(null)
      setError('Prüfsumme stimmt nicht. Die Karte wird nicht angezeigt.')
      return
    }
    if (opened.status === 'empty') {
      setGate('open')
      setPlainBytes(new Uint8Array())
      setLockedBytes(null)
      return
    }
    if (opened.encrypted) {
      setGate('locked')
      setLockedBytes(opened.bytes)
      setPlainBytes(null)
      setInfo('Verschlüsselt (MORGIMGE1). Passphrase, dann die Karte.')
      return
    }
    setGate('open')
    setLockedBytes(null)
    setPlainBytes(opened.bytes)
    setInfo(`Geladen · Version ${fields.version}. Direkt im NFT ändern, dann speichern.`)
  }

  useEffect(() => {
    const pref = p.preferredObjectId?.trim()
    if (!pref || isPackageId(pref)) return
    let cancel = false
    void (async () => {
      const loaded = await loadStateNft(pref)
      if (cancel || !loaded.ok) return
      await present(loaded.fields)
    })()
    return () => {
      cancel = true
    }
  }, [p.preferredObjectId])

  async function run(fn: () => Promise<void>) {
    setBusy(true)
    setError('')
    setInfo('')
    try {
      await fn()
    } finally {
      setBusy(false)
    }
  }

  async function refresh(oid: string) {
    if (isPackageId(oid)) {
      setError('Package-ID ist kein NFT. Unter Minten anlegen oder „Meine laden“.')
      return
    }
    const loaded = await loadStateNft(oid)
    if (!loaded.ok) {
      setError(loaded.error)
      return
    }
    await present(loaded.fields)
  }

  function pullHtml(): Promise<string> {
    const frame = frameRef.current
    const win = frame?.contentWindow
    if (!win) return Promise.reject(new Error('NFT-Ansicht fehlt.'))
    return new Promise((resolve, reject) => {
      const timer = window.setTimeout(() => {
        window.removeEventListener('message', onMsg)
        reject(new Error('Das NFT hat den Inhalt nicht zurückgegeben.'))
      }, 2500)
      function onMsg(e: MessageEvent) {
        if (e.source !== win) return
        if (!e.data || e.data.type !== 'morg-state-html' || typeof e.data.html !== 'string') return
        window.clearTimeout(timer)
        window.removeEventListener('message', onMsg)
        resolve(e.data.html)
      }
      window.addEventListener('message', onMsg)
      win.postMessage({ type: 'morg-state-export' }, '*')
    })
  }

  return (
    <div className="space-y-3 text-sm">
      <p className="text-xs text-muted-foreground">
        Anlegen unter <strong className="text-foreground">Minten</strong>. Hier änderst du das NFT selbst:
        Tabellenwerte in der Tabelle, Text auf einem Bild per Klick und Tastatur. Speichern schreibt genau das.
        Günstig bleibt es bis 16 KB (etwa 0,3 IOTA). Fotos werden auf 48 KB gelegt.
      </p>

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          onClick={() =>
            void run(async () => {
              const r = await listOwnedStateNfts(20)
              if (!r.ok) {
                setError(r.error)
                setOwned([])
                return
              }
              setOwned(r.items)
              setInfo(r.items.length ? `${r.items.length} Zustands-NFT(s).` : 'Noch keines. Zuerst unter Minten anlegen.')
            })
          }
        >
          Meine laden
        </Button>
        <Button
          type="button"
          variant="secondary"
          disabled={disabled || gate !== 'open' || !view || !objectId.trim() || isPackageId(objectId)}
          onClick={() =>
            void run(async () => {
              if (!view) return
              let uiBytes: Uint8Array
              if (mime === 'text/html') {
                const html = keepEditedHtml(await pullHtml())
                uiBytes = new TextEncoder().encode(html)
              } else if (isRaster(mime) && exportInk.current) {
                uiBytes = await exportInk.current()
              } else {
                setError('Dieses NFT hat keine bearbeitbare Tabelle und kein Bild.')
                return
              }
              if (isRaster(mime) && uiBytes.length > STATE_NFT_PHOTO_MAX_BYTES) {
                uiBytes = (await prepareStateNftRaster(uiBytes, mime || 'image/webp')).bytes
              }
              if (passRef.current) {
                uiBytes = (await encryptEvidenceImageBytes(uiBytes, passRef.current, mime || 'text/html')).blob
              }
              if (uiBytes.length > STATE_UI_PAYLOAD_MAX) {
                setError(
                  `Zu groß (${uiBytes.length} B, max. ${STATE_UI_PAYLOAD_MAX}). Für Änderungen unter 48 KB bleiben, sonst scheitert das Speichern am Limit.`
                )
                return
              }
              const r = await writeStateNftUi({ objectId, uiBytes })
              if (!r.ok) {
                setError(r.error)
                return
              }
              recordIotaActivity({
                kind: 'nft_updated',
                summary: view.name ? `Zustand: ${view.name}` : 'Zustand gespeichert',
                digest: r.digest,
                objectId,
              })
              await refresh(objectId)
              setInfo('Gespeichert. Das NFT selbst ist jetzt der neue Stand.')
            })
          }
        >
          Speichern
        </Button>
      </div>

      {owned.length > 0 ? (
        <div className="flex flex-wrap gap-1">
          {owned.map((o) => (
            <Button
              key={o.objectId}
              type="button"
              size="sm"
              variant={o.objectId === objectId.trim().toLowerCase() ? 'default' : 'outline'}
              disabled={disabled}
              className="font-mono text-[10px]"
              onClick={() => void run(async () => refresh(o.objectId))}
            >
              {(o.name || 'NFT').slice(0, 18)} · v{o.version}
            </Button>
          ))}
        </div>
      ) : null}

      <div className="space-y-1">
        <Label htmlFor="state-nft-oid">NFT Object-ID</Label>
        <div className="flex gap-2">
          <Input
            id="state-nft-oid"
            className="font-mono text-xs"
            value={objectId}
            onChange={(e) => setObjectId(e.target.value)}
            disabled={disabled}
            placeholder="0x… aus Minten oder Galerie"
          />
          <Button
            type="button"
            variant="outline"
            disabled={disabled || !objectId.trim()}
            onClick={() => void run(async () => refresh(objectId))}
          >
            Laden
          </Button>
        </div>
      </div>

      {view && gate === 'locked' && lockedBytes ? (
        <div className="flex max-w-md flex-wrap items-center gap-2">
          <Input
            type="password"
            value={passInput}
            onChange={(e) => setPassInput(e.target.value)}
            placeholder="Passphrase (mindestens 8 Zeichen)"
            disabled={disabled}
          />
          <Button
            type="button"
            disabled={disabled || passInput.trim().length < 8}
            onClick={() =>
              void run(async () => {
                const dec = await decryptEvidenceImageBytes(lockedBytes, passInput.trim())
                passRef.current = passInput.trim()
                setPlainBytes(dec.bytes)
                setGate('open')
                setInfo('Entschlüsselt. Änderungen wieder speichern, dann liegt der neue Geheimtext auf der Chain.')
              })
            }
          >
            Öffnen
          </Button>
        </div>
      ) : view && gate === 'open' && mime === 'text/html' ? (
        <iframe
          key={`${view.objectId}:${view.version}`}
          ref={frameRef}
          title={view.name || 'Zustands-NFT'}
          sandbox="allow-scripts"
          srcDoc={htmlDoc}
          className="h-[32rem] w-full max-w-3xl rounded border border-border bg-white"
        />
      ) : view && gate === 'open' && plainBytes && isRaster(mime) ? (
        <div className="max-w-3xl">
          <p className="mb-1 text-[10px] text-muted-foreground">Klick aufs Bild, dann tippen. Enter = neue Zeile.</p>
          <ImageInk
            key={`${view.objectId}:${view.version}`}
            bytes={plainBytes}
            mime={mime || 'image/png'}
            disabled={disabled}
            onReady={(fn) => {
              exportInk.current = fn
            }}
          />
        </div>
      ) : view && gate === 'open' ? (
        <p className="text-xs text-muted-foreground">
          {view.name}: diese Vorschau ({mime || 'unbekannt'}) lässt sich hier nicht direkt beschreiben.
        </p>
      ) : view ? null : (
        <p className="text-xs text-muted-foreground">Kein NFT geladen.</p>
      )}

      {error ? <p className="text-xs text-destructive">{error}</p> : null}
      {info ? <p className="text-xs text-muted-foreground">{info}</p> : null}
    </div>
  )
}
