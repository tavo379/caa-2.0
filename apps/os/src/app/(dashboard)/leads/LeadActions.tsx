'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Archive, Check, Mail, RotateCcw, Trash2, UserPlus } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { es } from '@/i18n/es'
import type { Lead, LeadStatus } from '@/lib/supabase/types'

export function LeadActions({ lead, userId }: { lead: Lead; userId: string }) {
    const router = useRouter()
    const [busy, setBusy] = useState(false)

    const run = async (action: () => Promise<string | null>) => {
        setBusy(true)
        const failure = await action()
        setBusy(false)
        if (failure) {
            alert(failure)
            return
        }
        router.refresh()
    }

    const setStatus = (status: LeadStatus) =>
        run(async () => {
            const { error } = await createClient().from('leads').update({ status }).eq('id', lead.id)
            return error?.message ?? null
        })

    // Creates the client from what the visitor already typed, then links the lead to it.
    const convert = () =>
        run(async () => {
            const supabase = createClient()
            const { data: client, error } = await supabase
                .from('clients')
                .insert({
                    name: lead.name,
                    email: lead.email,
                    company: lead.company,
                    notes: `Mensaje del sitio (${new Date(lead.created_at).toLocaleDateString('es-CO')}):\n${lead.message}`,
                    user_id: userId,
                })
                .select('id')
                .single()
            if (error || !client) return error?.message ?? 'No se pudo crear el cliente'

            const { error: linkError } = await supabase
                .from('leads')
                .update({ status: 'converted', client_id: client.id })
                .eq('id', lead.id)
            return linkError?.message ?? null
        })

    const remove = () => {
        if (!confirm(es.leads.deleteConfirm)) return
        run(async () => {
            const { error } = await createClient().from('leads').delete().eq('id', lead.id)
            return error?.message ?? null
        })
    }

    const subject = encodeURIComponent(lead.lang === 'en' ? 'Your message to Cacao & Avocado' : 'Tu mensaje a Cacao & Avocado')
    const isOpen = lead.status === 'new' || lead.status === 'contacted'

    return (
        <div className="lead-actions">
            <a
                href={`mailto:${lead.email}?subject=${subject}`}
                className="btn btn-primary btn-sm"
            >
                <Mail size={14} />
                {es.leads.reply}
            </a>
            {lead.status === 'new' && (
                <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => setStatus('contacted')}>
                    <Check size={14} />
                    {es.leads.markContacted}
                </button>
            )}
            {lead.client_id ? (
                <Link href={`/clientes/${lead.client_id}`} className="btn btn-secondary btn-sm">
                    {es.leads.viewClient}
                </Link>
            ) : (
                <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={convert}>
                    <UserPlus size={14} />
                    {es.leads.convert}
                </button>
            )}
            {isOpen ? (
                <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => setStatus('archived')}>
                    <Archive size={14} />
                    {es.leads.archive}
                </button>
            ) : lead.status === 'archived' ? (
                <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => setStatus('new')}>
                    <RotateCcw size={14} />
                    {es.leads.reopen}
                </button>
            ) : null}
            <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={remove} style={{ marginLeft: 'auto' }}>
                <Trash2 size={14} />
                {es.common.delete}
            </button>
        </div>
    )
}
