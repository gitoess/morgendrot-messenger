/**
 * HTML-Zustands-NFT: die Seite selbst ist der Editor.
 * Eine Brücke liest die aktuellen Eingaben aus und nimmt sich vor dem Speichern wieder raus.
 */

const BRIDGE = `<script data-morg-bridge>
window.addEventListener('message', function (e) {
  if (!e.data || e.data.type !== 'morg-state-export') return;
  document.querySelectorAll('input, textarea').forEach(function (el) {
    if (el.type === 'checkbox' || el.type === 'radio') {
      if (el.checked) el.setAttribute('checked', '');
      else el.removeAttribute('checked');
    } else {
      el.setAttribute('value', el.value);
    }
  });
  var root = document.documentElement.cloneNode(true);
  root.querySelectorAll('script[data-morg-bridge]').forEach(function (s) { s.remove(); });
  parent.postMessage({ type: 'morg-state-html', html: '<!DOCTYPE html>\\n' + root.outerHTML }, '*');
});
</script>`

/** Startzeilen nur anlegen, wenn die Tabelle noch leer ist. Sonst überschreibt jedes Öffnen die Eingaben. */
const RESEED =
  "if (!document.getElementById('tbody') || !document.getElementById('tbody').rows.length) { addRow('LoRa Knoten Setup', 2, 85); addRow('Montage & Einweisung', 1, 120); } else if (typeof calc === 'function') calc();"

export function prepareStateHtmlForEdit(html: string): string {
  if (html.includes('data-morg-bridge')) return html
  if (/<\/body>/i.test(html)) return html.replace(/<\/body>/i, `${BRIDGE}</body>`)
  return html + BRIDGE
}

export function keepEditedHtml(html: string): string {
  return html
    .replace(/<div class="hint">[\s\S]*?<\/div>/g, '')
    .replace(/<button class="sec"[^>]*>[\s\S]*?<\/button>/g, '')
    .replace(/<div class="out"[^>]*>[\s\S]*?<\/div>/g, '')
    .replace(
      /addRow\('LoRa Knoten Setup', 2, 85\);\s*addRow\('Montage & Einweisung', 1, 120\);/g,
      RESEED
    )
}
