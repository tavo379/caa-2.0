import { createAnonClient } from '@/lib/supabase/server'

export interface PublicInvoice {
    invoice: {
        invoice_number: string
        issue_date: string
        due_date: string | null
        currency: string
        status: string
        subtotal: number
        tax: number
        total: number
        notes: string | null
    }
    client: {
        name: string | null
        company: string | null
        tax_id: string | null
        email: string | null
        address: string | null
    } | null
    items: {
        description: string
        qty: number
        unit_price: number
        line_total: number
    }[]
    settings: {
        business_name: string | null
        business_address: string | null
        tax_id: string | null
        logo_url: string | null
        signature_url: string | null
        payment_info: string | null
        legal_disclaimer: string | null
    } | null
}

// El público no lee tablas: RLS solo deja pasar al dueño. La única puerta es la
// función get_public_invoice (migración 009), que devuelve la factura del token.
export async function fetchPublicInvoice(token: string): Promise<PublicInvoice | null> {
    if (!/^[a-f0-9]{32,}$/i.test(token)) return null

    const supabase = createAnonClient()
    const { data, error } = await supabase.rpc('get_public_invoice', { p_token: token })

    if (error) {
        console.error('[public-invoice] rpc failed:', error.message)
        return null
    }
    return (data as PublicInvoice | null) ?? null
}
