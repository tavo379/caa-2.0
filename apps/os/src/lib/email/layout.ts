import { document as doc, fontStack } from '@repo/ui/tokens'

export const STUDIO_NAME = 'Cacao & Avocado'
export const STUDIO_EMAIL = 'hello@cacaoandavocado.co'
export const STUDIO_FROM = `${STUDIO_NAME} <${STUDIO_EMAIL}>`

export const escapeHtml = (value: unknown) =>
    String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')

// Ink pill button, the document-set equivalent of the site's primary button.
export const emailButton = (href: string, label: string) => `
  <div style="margin: 28px 0;">
    <a href="${escapeHtml(href)}" style="display: inline-block; background: ${doc.accent}; color: ${doc.onAccent}; padding: 12px 24px; border-radius: 9999px; text-decoration: none; font-weight: 600;">${escapeHtml(label)}</a>
  </div>`

// Two-column table of label/value rows. Values must already be escaped.
export const emailRows = (rows: Array<[label: string, value: string]>) => `
  <div style="background: ${doc.panel}; border-radius: 8px; padding: 20px; margin: 24px 0;">
    <table style="width: 100%; border-collapse: collapse;">
      ${rows
          .map(
              ([label, value]) => `
      <tr>
        <td style="color: ${doc.muted}; padding: 4px 16px 4px 0; vertical-align: top; white-space: nowrap;">${escapeHtml(label)}</td>
        <td style="padding: 4px 0;">${value}</td>
      </tr>`
          )
          .join('')}
    </table>
  </div>`

// Shared shell for every email the studio sends. `body` is trusted HTML:
// escape user-provided values before interpolating them.
export function renderEmail({ body, lang = 'es' }: { body: string; lang?: 'es' | 'en' }) {
    return `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
</head>
<body style="margin: 0; background: ${doc.paper};">
  <div style="font-family: ${fontStack.system}; color: ${doc.ink}; line-height: 1.6; max-width: 600px; margin: 0 auto; padding: 32px 20px;">
    <p style="font-size: 18px; font-weight: 600; margin: 0 0 28px;">${escapeHtml(STUDIO_NAME)}</p>
    ${body}
    <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid ${doc.border}; color: ${doc.muted}; font-size: 12px;">
      <p style="margin: 0;">${escapeHtml(STUDIO_NAME)} · Medellín, Colombia · ${escapeHtml(STUDIO_EMAIL)}</p>
    </div>
  </div>
</body>
</html>`
}
