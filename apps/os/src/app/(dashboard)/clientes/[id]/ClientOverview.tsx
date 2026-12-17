import Link from 'next/link'
import type { SupabaseClient } from '@supabase/supabase-js'
import { es } from '@/i18n/es'
import { STATUS_LABEL } from '@/lib/projects'
import type { InvoiceStatus, Lead, ProjectStatus, QuoteStatus } from '@/lib/supabase/types'

// Everything the studio has with one client, in one place: money, projects,
// quotes, invoices and the website messages that started the relationship.

const invoiceLabel: Record<InvoiceStatus, string> = {
    draft: es.invoices.statusDraft,
    sent: es.invoices.statusSent,
    paid: es.invoices.statusPaid,
    void: es.invoices.statusVoid,
}

const quoteLabel: Record<QuoteStatus, string> = {
    draft: es.quotes.statusDraft,
    sent: es.quotes.statusSent,
    approved: es.quotes.statusApproved,
    rejected: es.quotes.statusRejected,
    expired: es.quotes.statusExpired,
}

const money = (amount: number, currency: string) =>
    new Intl.NumberFormat('es-CO', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount)

const date = (value: string | null) => (value ? new Date(value).toLocaleDateString('es-CO') : '-')

// Sums per currency, because a client can be billed in USD and COP.
const totals = (rows: Array<{ total: number; currency: string }>) => {
    const byCurrency = new Map<string, number>()
    rows.forEach((row) => byCurrency.set(row.currency, (byCurrency.get(row.currency) ?? 0) + Number(row.total)))
    if (byCurrency.size === 0) return '-'
    return [...byCurrency.entries()].map(([currency, amount]) => money(amount, currency)).join(' · ')
}

export async function ClientOverview({ supabase, clientId }: { supabase: SupabaseClient; clientId: string }) {
    const today = new Date().toISOString().slice(0, 10)

    const [projectsRes, quotesRes, invoicesRes, leadsRes] = await Promise.all([
        supabase.from('projects').select('id, name, status, due_date').eq('client_id', clientId).order('created_at', { ascending: false }),
        supabase.from('quotes').select('id, quote_number, title, status, issue_date, total_price, currency').eq('client_id', clientId).order('issue_date', { ascending: false }),
        supabase.from('invoices').select('id, invoice_number, status, issue_date, due_date, total, currency').eq('client_id', clientId).order('issue_date', { ascending: false }),
        supabase.from('leads').select('*').eq('client_id', clientId).order('created_at', { ascending: false }),
    ])

    const projects = projectsRes.data ?? []
    const quotes = quotesRes.data ?? []
    const invoices = invoicesRes.data ?? []
    const leads = (leadsRes.data ?? []) as Lead[]

    const paid = invoices.filter((i) => i.status === 'paid')
    const pending = invoices.filter((i) => i.status === 'sent')
    const overdue = pending.filter((i) => i.due_date && i.due_date < today)

    return (
        <div className="client-overview">
            <div className="stats-grid">
                <div className="stat-card">
                    <div className="stat-label">Cobrado</div>
                    <div className="stat-value">{totals(paid)}</div>
                </div>
                <div className="stat-card">
                    <div className="stat-label">Por cobrar</div>
                    <div className="stat-value">{totals(pending)}</div>
                </div>
                <div className="stat-card">
                    <div className="stat-label">Vencido</div>
                    <div className={`stat-value ${overdue.length ? 'warning' : ''}`}>{totals(overdue)}</div>
                </div>
            </div>

            <div className="client-overview-grid">
                <section className="card">
                    <div className="card-header">
                        <h2 className="card-title">{es.projects.title}</h2>
                        <Link href="/proyectos/nuevo" className="btn btn-ghost btn-sm">Nuevo</Link>
                    </div>
                    {projects.length ? (
                        <ul className="overview-list">
                            {projects.map((project) => (
                                <li key={project.id}>
                                    <Link href={`/proyectos/${project.id}`}>{project.name}</Link>
                                    <span className="text-muted text-sm">{STATUS_LABEL[project.status as ProjectStatus]}</span>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="text-muted text-sm">Sin proyectos todavía.</p>
                    )}
                </section>

                <section className="card">
                    <div className="card-header">
                        <h2 className="card-title">{es.quotes.title}</h2>
                        <Link href="/cotizaciones/nueva" className="btn btn-ghost btn-sm">Nueva</Link>
                    </div>
                    {quotes.length ? (
                        <ul className="overview-list">
                            {quotes.map((quote) => (
                                <li key={quote.id}>
                                    <Link href={`/cotizaciones/${quote.id}`}>{quote.quote_number} · {quote.title}</Link>
                                    <span className="overview-list-end">
                                        <span className="text-sm">{money(Number(quote.total_price), quote.currency)}</span>
                                        <span className={`badge badge-${quote.status}`}>{quoteLabel[quote.status as QuoteStatus]}</span>
                                    </span>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="text-muted text-sm">Sin cotizaciones todavía.</p>
                    )}
                </section>

                <section className="card">
                    <div className="card-header">
                        <h2 className="card-title">{es.nav.invoices}</h2>
                        <Link href="/facturas/nueva" className="btn btn-ghost btn-sm">Nueva</Link>
                    </div>
                    {invoices.length ? (
                        <ul className="overview-list">
                            {invoices.map((invoice) => {
                                const isOverdue = invoice.status === 'sent' && invoice.due_date && invoice.due_date < today
                                return (
                                    <li key={invoice.id}>
                                        <Link href={`/facturas/${invoice.id}`}>
                                            {invoice.invoice_number}
                                            <span className="text-muted text-sm"> · {date(invoice.issue_date)}</span>
                                        </Link>
                                        <span className="overview-list-end">
                                            <span className="text-sm">{money(Number(invoice.total), invoice.currency)}</span>
                                            {isOverdue ? (
                                                <span className="badge badge-expired">Vencida</span>
                                            ) : (
                                                <span className={`badge badge-${invoice.status}`}>{invoiceLabel[invoice.status as InvoiceStatus]}</span>
                                            )}
                                        </span>
                                    </li>
                                )
                            })}
                        </ul>
                    ) : (
                        <p className="text-muted text-sm">Sin facturas todavía.</p>
                    )}
                </section>

                {leads.length > 0 && (
                    <section className="card">
                        <div className="card-header">
                            <h2 className="card-title">Mensajes del sitio</h2>
                            <Link href="/leads?ver=todos" className="btn btn-ghost btn-sm">Ver leads</Link>
                        </div>
                        <ul className="overview-list overview-list--stacked">
                            {leads.map((lead) => (
                                <li key={lead.id}>
                                    <span className="text-muted text-sm">
                                        {date(lead.created_at)}
                                        {lead.service ? ` · ${lead.service}` : ''}
                                        {lead.budget ? ` · ${lead.budget}` : ''}
                                    </span>
                                    <p className="lead-message">{lead.message}</p>
                                </li>
                            ))}
                        </ul>
                    </section>
                )}
            </div>
        </div>
    )
}
