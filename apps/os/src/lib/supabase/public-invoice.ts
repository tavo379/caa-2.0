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

// The public never reads tables: RLS only lets the owner through. The single
// entry point is get_public_invoice (migration 009), which returns the invoice
// matching the token.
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
