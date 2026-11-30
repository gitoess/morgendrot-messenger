'use client'

/**
 * A.2 — Schlanke Lab/Evidence-UI für Variante-A Zustands-NFTs.
 * ImageNFT-Viewer-Kern unberührt; Schreiben nur hier (kein Iframe-Wallet).
 */

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { EvidenceMediaPreview } from '@/frontend/components/evidence-media-preview'
import {
  getStateNftPackageId,
  writeStateNftPackageIdOverride,
} from '@/frontend/lib/state-nft-package'
import { loadStateNft, mintStateNft, updateStateNft } from '@/frontend/lib/state-nft-actions'
import type { StateNftFields } from '@/frontend/lib/state-nft-view'

const KINDS = [
  { id: 'ledger', label: 'Scheckheft' },
  { id: 'table', label: 'Tabelle' },
  { id: 'game', label: 'Spielstand' },
] as const

const DEFAULT_UI =
  '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="80"><rect width="100%" height="100%" fill="#1a1a1a"/><text x="12" y="48" fill="#e8e8e8" font-size="18">State NFT</text></svg>'

export function StateNftPanel(p: { disabled?: boolean; preferredObjectId?: string }) {
  const [packageId, setPackageId] = useState(() => getStateNftPackageId())
  const [kind, setKind] = useState('ledger')
  const [name, setName] = useState('Mein Zustands-NFT')
  const [stateValue, setStateValue] = useState('0')
  const [statusCode, setStatusCode] = useState('1')
  const [note, setNote] = useState('')
  const [uiText, setUiText] = useState(DEFAULT_UI)
  const [objectId, setObjectId] = useState(p.preferredObjectId?.trim() || '')
  const [busy, setBusy] = useState(false)
  const [info, setInfo] = useState('')
  const [error, setError] = useState('')
  const [view, setView] = useState<StateNftFields | null>(null)
  const disabled = Boolean(p.disabled || busy)

  function rememberPkg() {
    writeStateNftPackageIdOverride(packageId)
  }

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

  const uiPreview = (view?.uiText || uiText).trim()

  return (
    <div className="space-y-3 text-sm">
      <p className="text-xs text-muted-foreground">
        Lebende Zustands-NFTs (Scheckheft / Tabelle / Spielstand). Eigenes Move-Package — ImageNFT
        unverändert. Schreiben nur mit entsperrtem Tresor + Direkt-RPC.
      </p>

      <div className="space-y-1.5 rounded-md border border-border/60 p-3">
        <Label htmlFor="state-nft-pkg">state_nft Package-ID</Label>
        <div className="flex flex-wrap gap-2">
          <Input
            id="state-nft-pkg"
            className="min-w-[12rem] flex-1 font-mono text-xs"
            value={packageId}
            onChange={(e) => setPackageId(e.target.value)}
            placeholder="0x… nach iota client publish"
            disabled={disabled}
          />
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={disabled}
            onClick={() => {
              rememberPkg()
              setInfo(getStateNftPackageId() ? 'Package-ID gespeichert.' : 'Package-ID geleert.')
            }}
          >
            Speichern
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {KINDS.map((k) => (
          <Button
            key={k.id}
            type="button"
            size="sm"
            variant={kind === k.id ? 'default' : 'outline'}
            disabled={disabled}
            onClick={() => setKind(k.id)}
          >
            {k.label}
          </Button>
        ))}
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="state-nft-name">Name</Label>
          <Input id="state-nft-name" value={name} onChange={(e) => setName(e.target.value)} disabled={disabled} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="state-nft-kind">Kind</Label>
          <Input id="state-nft-kind" value={kind} onChange={(e) => setKind(e.target.value)} disabled={disabled} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="state-nft-val">state_value</Label>
          <Input
            id="state-nft-val"
            inputMode="numeric"
            value={stateValue}
            onChange={(e) => setStateValue(e.target.value)}
            disabled={disabled}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="state-nft-status">status_code</Label>
          <Input
            id="state-nft-status"
            inputMode="numeric"
            value={statusCode}
            onChange={(e) => setStatusCode(e.target.value)}
            disabled={disabled}
          />
        </div>
      </div>

      <div className="space-y-1">
        <Label htmlFor="state-nft-note">Notiz (≤512 B)</Label>
        <Input
          id="state-nft-note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          disabled={disabled}
          placeholder="z. B. km=12000 · Stempel 3/10"
        />
      </div>

      <div className="space-y-1">
        <Label htmlFor="state-nft-ui">UI (HTML/SVG, ≤16 KB)</Label>
        <Textarea
          id="state-nft-ui"
          className="min-h-[4.5rem] font-mono text-xs"
          value={uiText}
          onChange={(e) => setUiText(e.target.value)}
          disabled={disabled}
        />
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          disabled={disabled}
          onClick={() =>
            void run(async () => {
              rememberPkg()
              const r = await mintStateNft({
                kind,
                name,
                stateValue: Number(stateValue) || 0,
                statusCode: Number(statusCode) || 0,
                note,
                uiText,
              })
              if (!r.ok) {
                setError(r.error)
                return
              }
              if (r.objectId) setObjectId(r.objectId)
              setInfo(`Mint OK · ${r.digest.slice(0, 12)}…`)
              if (r.objectId) {
                const loaded = await loadStateNft(r.objectId)
                if (loaded.ok) setView(loaded.fields)
              }
            })
          }
        >
          Erstellen
        </Button>
        <Button
          type="button"
          variant="secondary"
          disabled={disabled || !objectId.trim()}
          onClick={() =>
            void run(async () => {
              rememberPkg()
              const r = await updateStateNft({
                objectId,
                stateValue: Number(stateValue) || 0,
                statusCode: Number(statusCode) || 0,
                note,
              })
              if (!r.ok) {
                setError(r.error)
                return
              }
              setInfo(`Update OK · ${r.digest.slice(0, 12)}…`)
              const loaded = await loadStateNft(objectId)
              if (loaded.ok) setView(loaded.fields)
            })
          }
        >
          Aktualisieren
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={disabled || !objectId.trim()}
          onClick={() =>
            void run(async () => {
              const r = await loadStateNft(objectId)
              if (!r.ok) {
                setError(r.error)
                setView(null)
                return
              }
              setView(r.fields)
              setKind(r.fields.kind || kind)
              setName(r.fields.name || name)
              setStateValue(String(r.fields.stateValue))
              setStatusCode(String(r.fields.statusCode))
              setNote(r.fields.note)
              if (r.fields.uiText) setUiText(r.fields.uiText)
              setInfo(`Geladen · version ${r.fields.version}`)
            })
          }
        >
          Ansehen
        </Button>
      </div>

      <div className="space-y-1">
        <Label htmlFor="state-nft-oid">Object-ID</Label>
        <Input
          id="state-nft-oid"
          className="font-mono text-xs"
          value={objectId}
          onChange={(e) => setObjectId(e.target.value)}
          disabled={disabled}
          placeholder="0x… nach Mint oder manuell"
        />
      </div>

      {view ? (
        <div className="space-y-1 rounded-md border border-border/60 bg-muted/20 p-3 text-xs">
          <p>
            version {view.version} · value {view.stateValue} · status {view.statusCode}
          </p>
          <p className="break-all font-mono text-[10px] text-muted-foreground">{view.objectId}</p>
          {view.note ? <p>Notiz: {view.note}</p> : null}
        </div>
      ) : null}

      {uiPreview.startsWith('<') ? (
        <EvidenceMediaPreview
          mime={uiPreview.includes('<svg') ? 'image/svg+xml' : 'text/html'}
          src={`data:${uiPreview.includes('<svg') ? 'image/svg+xml' : 'text/html'};charset=utf-8,${encodeURIComponent(uiPreview)}`}
          title="StateNft UI"
          alt="StateNft Preview"
          classNameIframe="h-40 w-full rounded border border-border/50 bg-background"
          classNameImg="h-40 w-full rounded border border-border/50 object-contain bg-background"
        />
      ) : null}

      {error ? <p className="text-xs text-destructive">{error}</p> : null}
      {info ? <p className="text-xs text-muted-foreground">{info}</p> : null}
    </div>
  )
}
