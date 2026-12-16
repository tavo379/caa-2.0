import { NextRequest, NextResponse } from 'next/server'
import { Resend } from 'resend'
import { document as doc } from '@repo/ui/tokens'
import { createAnonClient } from '@/lib/supabase/server'
import {
    STUDIO_EMAIL,
    STUDIO_FROM,
    emailButton,
    emailRows,
    escapeHtml,
    renderEmail,
} from '@/lib/email/layout'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Public endpoint for the website contact form (apps/web). It stores the lead
// through the submit_lead() RPC, notifies the studio and acknowledges the
// sender. Storing and notifying are independent: the request succeeds when at
// least one of them worked, so a lead is never dropped silently.

const DEFAULT_ORIGINS = [
    'https://www.cacaoandavocado.co',
    'https://cacaoandavocado.co',
]
const CALL_URL = 'https://calendly.com/cacaoandavocado'
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

function allowedOrigins() {
    const extra = (process.env.LEADS_ALLOWED_ORIGINS ?? '')
        .split(',')
        .map((o) => o.trim())
        .filter(Boolean)
    const dev = process.env.NODE_ENV === 'production' ? [] : ['http://localhost:4321']
    return [...DEFAULT_ORIGINS, ...extra, ...dev]
}

function corsHeaders(origin: string | null): Record<string, string> {
    if (!origin || !allowedOrigins().includes(origin)) return {}
    return {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Max-Age': '86400',
        Vary: 'Origin',
    }
}

const text = (value: unknown, max: number) =>
    typeof value === 'string' ? value.trim().slice(0, max) : ''

export async function OPTIONS(request: NextRequest) {
    return new NextResponse(null, { status: 204, headers: corsHeaders(request.headers.get('origin')) })
}

export async function POST(request: NextRequest) {
    const origin = request.headers.get('origin')
    const headers = corsHeaders(origin)
    const reply = (body: Record<string, unknown>, status: number) =>
        NextResponse.json(body, { status, headers })

    // Browsers always send Origin on cross-site POSTs; anything else is not the form.
    if (!origin || !allowedOrigins().includes(origin)) {
        return reply({ error: 'forbidden' }, 403)
    }

    let payload: Record<string, unknown>
    try {
        payload = await request.json()
    } catch {
        return reply({ error: 'invalid_body' }, 400)
    }

    // Honeypot: real visitors never see or fill this field. Answer as if it worked.
    if (text(payload.website, 200)) {
        return reply({ ok: true }, 200)
    }

    const lead = {
        name: text(payload.name, 200),
        email: text(payload.email, 320).toLowerCase(),
        company: text(payload.company, 200),
        service: text(payload.service, 200),
        budget: text(payload.budget, 100),
        timeline: text(payload.timeline, 100),
        message: text(payload.message, 5000),
        lang: payload.lang === 'en' ? ('en' as const) : ('es' as const),
        sourceUrl: text(payload.sourceUrl, 500),
    }

    if (!lead.name || !lead.message || !EMAIL_RE.test(lead.email)) {
        return reply({ error: 'invalid_fields' }, 400)
    }

    // 1. Store
    let stored = false
    try {
        const supabase = createAnonClient()
        const { error } = await supabase.rpc('submit_lead', {
            p_name: lead.name,
            p_email: lead.email,
            p_message: lead.message,
            p_company: lead.company || null,
            p_service: lead.service || null,
            p_budget: lead.budget || null,
            p_timeline: lead.timeline || null,
            p_lang: lead.lang,
            p_source_url: lead.sourceUrl || null,
        })
        if (error) {
            if (error.message.includes('rate_limited')) {
                return reply({ error: 'rate_limited' }, 429)
            }
            console.error('[leads] store failed:', error.message)
        } else {
            stored = true
        }
    } catch (error) {
        console.error('[leads] store failed:', error)
    }

    // 2. Notify the studio
    let notified = false
    const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null
    if (resend) {
        const rows: Array<[string, string]> = [
            ['Nombre', escapeHtml(lead.name)],
            ['Correo', escapeHtml(lead.email)],
        ]
        if (lead.company) rows.push(['Empresa', escapeHtml(lead.company)])
        if (lead.service) rows.push(['Necesita', escapeHtml(lead.service)])
        if (lead.budget) rows.push(['Presupuesto', escapeHtml(lead.budget)])
        if (lead.timeline) rows.push(['Cronograma', escapeHtml(lead.timeline)])
        rows.push(['Idioma', lead.lang === 'en' ? 'Inglés' : 'Español'])

        const { error } = await resend.emails.send({
            from: STUDIO_FROM,
            to: [process.env.LEADS_NOTIFY_EMAIL || STUDIO_EMAIL],
            replyTo: lead.email,
            subject: `Nuevo mensaje del sitio: ${lead.name}${lead.company ? ` (${lead.company})` : ''}`,
            html: renderEmail({
                body: `
                  <p style="margin: 0 0 8px;">Llegó un mensaje por el formulario del sitio. Responde a este correo para escribirle directamente.</p>
                  ${emailRows(rows)}
                  <p style="white-space: pre-wrap; margin: 0;">${escapeHtml(lead.message)}</p>
                  ${stored ? '' : `<p style="color: ${doc.muted}; font-size: 13px; margin-top: 24px;">Este mensaje no quedó guardado en el OS. Revisa que la migración 011_leads.sql esté aplicada.</p>`}
                `,
            }),
        })
        if (error) {
            console.error('[leads] notify failed:', error.message)
        } else {
            notified = true
        }
    } else {
        console.error('[leads] RESEND_API_KEY is not set')
    }

    if (!stored && !notified) {
        return reply({ error: 'unavailable' }, 502)
    }

    // 3. Acknowledge the sender. Fixed copy only: nothing the visitor typed is
    // echoed back, so the form cannot be used to send arbitrary content.
    if (resend) {
        const es = lead.lang === 'es'
        const { error } = await resend.emails.send({
            from: STUDIO_FROM,
            to: [lead.email],
            replyTo: STUDIO_EMAIL,
            subject: es ? 'Recibimos tu mensaje | Cacao & Avocado' : 'We got your message | Cacao & Avocado',
            html: renderEmail({
                lang: lead.lang,
                body: es
                    ? `
                  <p>Hola ${escapeHtml(lead.name)},</p>
                  <p>Recibimos tu mensaje. En 24 horas te respondemos con un enfoque y los siguientes pasos.</p>
                  <p>Si prefieres conversarlo de una vez, agenda una llamada inicial de 30 minutos.</p>
                  ${emailButton(CALL_URL, 'Agendar llamada')}
                  <p style="margin-bottom: 0;">Cacao & Avocado</p>`
                    : `
                  <p>Hi ${escapeHtml(lead.name)},</p>
                  <p>We got your message. Within 24 hours we will reply with an approach and the next steps.</p>
                  <p>If you would rather talk it through now, book a 30-minute first call.</p>
                  ${emailButton(CALL_URL, 'Book a call')}
                  <p style="margin-bottom: 0;">Cacao & Avocado</p>`,
            }),
        })
        if (error) console.error('[leads] acknowledgement failed:', error.message)
    }

    return reply({ ok: true }, 200)
}
