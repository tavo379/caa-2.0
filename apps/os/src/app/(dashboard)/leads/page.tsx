import Link from 'next/link'
import { Inbox } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { es } from '@/i18n/es'
import type { Lead, LeadStatus } from '@/lib/supabase/types'
import { LeadActions } from './LeadActions'

export const metadata = { title: 'Leads' }

const statusBadge: Record<LeadStatus, string> = {
    new: 'badge-sent',
    contacted: 'badge-draft',
    converted: 'badge-paid',
    archived: 'badge-draft',
}

const formatDate = (value: string) =>
    new Date(value).toLocaleString('es-CO', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        timeZone: 'America/Bogota',
    })

export default async function LeadsPage({
    searchParams,
}: {
    searchParams: Promise<{ ver?: string }>
}) {
    const { ver } = await searchParams
    const showAll = ver === 'todos'

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    let query = supabase.from('leads').select('*').order('created_at', { ascending: false })
    if (!showAll) query = query.in('status', ['new', 'contacted'])
    const { data, error } = await query

    if (error) {
        console.error('Error fetching leads:', error)
    }
    const leads = (data ?? []) as Lead[]

    return (
        <>
            <div className="page-header">
                <div>
                    <h1 className="page-title">{es.leads.title}</h1>
                    <p className="text-muted text-sm">{es.leads.subtitle}</p>
                </div>
            </div>

            <div className="lead-tabs">
                <Link href="/leads" className={`btn btn-sm ${showAll ? 'btn-ghost' : 'btn-secondary'}`} aria-current={showAll ? undefined : 'page'}>
                    {es.leads.filterOpen}
                </Link>
                <Link href="/leads?ver=todos" className={`btn btn-sm ${showAll ? 'btn-secondary' : 'btn-ghost'}`} aria-current={showAll ? 'page' : undefined}>
                    {es.leads.filterAll}
                </Link>
            </div>

            {error ? (
                <div className="card">
                    <p>No se pudieron cargar los mensajes: {error.message}</p>
                </div>
            ) : leads.length > 0 ? (
                <div className="lead-list">
                    {leads.map((lead) => (
                        <article key={lead.id} className="card lead-card">
                            <div className="lead-head">
                                <div>
                                    <div className="lead-name">
                                        {lead.name}
                                        {lead.company ? ` · ${lead.company}` : ''}
                                    </div>
                                    <div className="lead-meta">
                                        <a href={`mailto:${lead.email}`}>{lead.email}</a>
                                        <span>{formatDate(lead.created_at)}</span>
                                    </div>
                                </div>
                                <span className={`badge ${statusBadge[lead.status]}`}>{es.leads.status[lead.status]}</span>
                            </div>

                            <div className="lead-meta">
                                {lead.service && <span>{es.leads.service}: <strong>{lead.service}</strong></span>}
                                {lead.budget && <span>{es.leads.budget}: <strong>{lead.budget}</strong></span>}
                                {lead.timeline && <span>{es.leads.timeline}: <strong>{lead.timeline}</strong></span>}
                                <span>{es.leads.language}: <strong>{lead.lang === 'en' ? 'Inglés' : 'Español'}</strong></span>
                            </div>

                            <p className="lead-message">{lead.message}</p>

                            <LeadActions lead={lead} userId={user!.id} />
                        </article>
                    ))}
                </div>
            ) : (
                <div className="card">
                    <div className="empty-state">
                        <div className="empty-state-icon">
                            <Inbox size={48} strokeWidth={1} />
                        </div>
                        <div className="empty-state-title">{showAll ? es.leads.emptyAll : es.leads.empty}</div>
                        <div className="empty-state-description">{es.leads.emptyDesc}</div>
                    </div>
                </div>
            )}
        </>
    )
}
