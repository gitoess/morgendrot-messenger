/**
 * F2: Datei-Drag-Erkennung (Composer) — ohne Send-Logik.
 * Nur echte OS-Datei-Drags; sonst kein preventDefault auf dragOver (Handy-Scroll).
 */

export function dataTransferLooksLikeFileDrag(dt: DataTransfer | null): boolean {
  if (!dt?.types?.length) return false
  try {
    return Array.from(dt.types).includes('Files')
  } catch {
    return false
  }
}
