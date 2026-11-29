import type { Metadata } from 'next'
import { DialLabClient } from './dial-lab-client'

export const metadata: Metadata = {
  title: 'Dial-Lab | Morgendrot',
  description: 'Isolierte UI-Spielwiese: einklappbares Aktions-Rad (Stufe A Smoke)',
  robots: { index: false, follow: false },
}

/**
 * Komplett isoliert von der Haupt-UI (`/`).
 * Keine produktiven Chat-Komponenten — nur lokaler Client unter `app/dial-lab/`.
 */
export default function DialLabPage() {
  return <DialLabClient />
}
