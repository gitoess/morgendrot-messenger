'use client'

/**
 * F2: LoRa Node-Picker aus dem Send-Panel (reine UI, kein Send-Kern).
 */

import { useMemo, useState } from 'react'
import { cn } from '@/lib/utils'
import {
  meshtasticVisibleNodeLabel,
  type MeshtasticVisibleNode,
} from '@/frontend/lib/meshtastic-visible-nodes'
import { filterMeshtasticVisibleNodes } from '@/frontend/lib/meshtastic-mesh-cache'

export function MeshVisibleNodesPicker(p: {
  nodes: readonly MeshtasticVisibleNode[]
  selectedNodeId: string
  onPick: (nodeId: string) => void
  onBroadcast: () => void
}) {
  const [q, setQ] = useState('')
  const filtered = useMemo(() => filterMeshtasticVisibleNodes(p.nodes, q), [p.nodes, q])
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-foreground">
        Direkt an sichtbaren Heltec / Node
      </label>
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Node suchen…"
        className="mb-2 w-full rounded-lg border border-border bg-input px-3 py-1.5 text-xs"
        aria-label="LoRa-Nodes suchen"
      />
      <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto overscroll-contain">
        {filtered.map((n) => (
          <button
            key={n.nodeId}
            type="button"
            onClick={() => p.onPick(n.nodeId)}
            className={cn(
              'rounded-md border px-2 py-1 text-[11px] hover:bg-accent',
              p.selectedNodeId.trim() === n.nodeId
                ? 'border-sky-500 bg-sky-500/15'
                : 'border-border bg-background'
            )}
          >
            {meshtasticVisibleNodeLabel(n)}
          </button>
        ))}
        <button
          type="button"
          onClick={p.onBroadcast}
          className="rounded-md border border-border px-2 py-1 text-[11px] text-muted-foreground hover:bg-accent"
        >
          An alle
        </button>
      </div>
      {filtered.length === 0 ? (
        <p className="mt-1 text-[11px] text-muted-foreground">Keine Treffer.</p>
      ) : null}
    </div>
  )
}
