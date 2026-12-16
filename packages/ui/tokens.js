// Brand values for places CSS variables cannot reach: email HTML, PDFs, canvases.
// Keep in sync with styles/tokens.css, which stays the source of truth for the UI.

export const brand = {
  bg: '#111111',
  fg: '#F0EDE8',
  fgStrong: '#FFFFFF',
  accent: '#E8724D',
  accentHover: '#F5845E',
  accent2: '#8DB57A',
}

// Light "paper" set for documents a client reads or prints: invoices, PDFs, emails.
export const document = {
  paper: '#FFFFFF',
  panel: '#F7F5F1',
  ink: '#111111',
  muted: '#6B6963',
  border: '#E4E1DB',
  // Buttons and highlights on paper are ink, not terracotta: the accent is a detail color.
  accent: '#111111',
  onAccent: '#FFFFFF',
}

export const fontStack = {
  // Web fonts are unreliable in email clients and PDFs: system fallbacks only.
  system: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
}
