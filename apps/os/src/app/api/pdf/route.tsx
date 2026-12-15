import { NextRequest, NextResponse } from 'next/server'
import { renderToBuffer } from '@react-pdf/renderer'
import { fetchPublicInvoice } from '@/lib/supabase/public-invoice'
import { InvoicePdf } from '@/lib/pdf/InvoicePdf'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// GET /api/pdf?token=<public_token>
// Renders a real PDF server-side (no browser print dialog).
// The public_token acts as the capability — same exposure as the /i/[token] page.
export async function GET(request: NextRequest) {
    try {
        const token = request.nextUrl.searchParams.get('token')
        // inline => se muestra en el navegador/iframe (visor); attachment => descarga.
        const inline = request.nextUrl.searchParams.get('disposition') === 'inline'

        if (!token) {
            return NextResponse.json({ error: 'Token required' }, { status: 400 })
        }

        const data = await fetchPublicInvoice(token)

        if (!data) {
            return NextResponse.json({ error: 'Invoice not found' }, { status: 404 })
        }

        // Los ítems ya vienen ordenados por sort_order desde get_public_invoice.
        const invoice = { ...data.invoice, client: data.client }

        const buffer = await renderToBuffer(
            <InvoicePdf invoice={invoice} items={data.items} settings={data.settings} />
        )

        const filename = `Factura-${invoice.invoice_number}.pdf`

        return new NextResponse(buffer as any, {
            headers: {
                'Content-Type': 'application/pdf',
                'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename="${filename}"`,
                'Cache-Control': 'no-store',
            },
        })
    } catch (error: any) {
        console.error('PDF generation error:', error)
        return NextResponse.json({ error: 'No se pudo generar el PDF' }, { status: 500 })
    }
}
