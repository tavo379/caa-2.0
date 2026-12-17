import Link from 'next/link'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { es } from '@/i18n/es'
import { ClientForm } from '@/components/ClientForm'
import { ClientOverview } from './ClientOverview'

interface EditClientPageProps {
    params: Promise<{ id: string }>
}

export const metadata = { title: 'Cliente' }

export default async function EditClientPage({ params }: EditClientPageProps) {
    const { id } = await params
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    const { data: client } = await supabase
        .from('clients')
        .select('*')
        .eq('id', id)
        .single()

    if (!client) {
        notFound()
    }

    return (
        <>
            <div className="page-header">
                <div>
                    <Link href="/clientes" className="text-muted text-sm" style={{ marginBottom: 'var(--space-2)', display: 'block' }}>
                        ← {es.common.back}
                    </Link>
                    <h1 className="page-title">{client.name}</h1>
                    {client.company && <p className="text-muted text-sm">{client.company}</p>}
                </div>
            </div>

            <ClientOverview supabase={supabase} clientId={client.id} />

            <h2 className="card-title" style={{ margin: 'var(--space-8) 0 var(--space-4)' }}>{es.clients.editClient}</h2>
            <ClientForm client={client} userId={user!.id} />
        </>
    )
}
