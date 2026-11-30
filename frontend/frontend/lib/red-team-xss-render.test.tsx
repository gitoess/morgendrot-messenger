/**
 * Red-Team a): XSS / HTML-Injection — Chat rendert Text als React-Text, nicht als HTML.
 * NFT-Preview-iframe: sandbox ohne allow-same-origin.
 */
import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { ChatMessageBody } from '@/frontend/components/chat-message-body'
import { CollapsiblePlainText } from '@/frontend/components/chat-message-plain-ui'
import { EvidenceMediaPreview } from '@/frontend/components/evidence-media-preview'

const XSS_PAYLOADS = [
  '<img src=x onerror=alert(1)>',
  '<script>alert(1)</script>',
  'javascript:alert(1)',
  '<a href="javascript:alert(1)">x</a>',
]

describe('red-team XSS / HTML injection', () => {
  it.each(XSS_PAYLOADS)('ChatMessageBody escaped plain text: %s', (payload) => {
    const { container } = render(
      <ChatMessageBody content={payload} hidePlainTextActions />
    )
    expect(container.querySelector('script')).toBeNull()
    expect(container.querySelector('img[onerror]')).toBeNull()
    expect(container.querySelector('a[href^="javascript:"]')).toBeNull()
    // React text node: literal angle brackets visible, not executed
    expect(container.textContent).toContain(payload.includes('javascript:') ? 'javascript:' : '<')
  })

  it('CollapsiblePlainText does not create HTML elements from payload', () => {
    const payload = '<img src=x onerror=alert(1)><script>evil()</script>'
    const { container } = render(<CollapsiblePlainText text={payload} />)
    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelector('script')).toBeNull()
    expect(screen.getByText(/onerror/)).toBeTruthy()
  })

  it('EvidenceMediaPreview HTML iframe has sandbox without allow-same-origin', () => {
    const { container } = render(
      <EvidenceMediaPreview src="about:blank" mime="text/html" title="lab" />
    )
    const iframe = container.querySelector('iframe')
    expect(iframe).toBeTruthy()
    const sandbox = iframe!.getAttribute('sandbox') || ''
    expect(sandbox).toContain('allow-scripts')
    expect(sandbox.split(/\s+/)).not.toContain('allow-same-origin')
  })
})
