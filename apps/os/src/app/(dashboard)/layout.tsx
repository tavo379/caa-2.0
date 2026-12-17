import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { Sidebar } from '@/components/Sidebar'

export default async function DashboardLayout({
    children,
}: {
    children: React.ReactNode
}) {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
        redirect('/login')
    }

    // Unanswered website messages, shown as a count in the sidebar.
    // Stays at 0 if the leads table is missing (migration 011 not applied).
    const { count: newLeads } = await supabase
        .from('leads')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'new')

    return (
        <div className="app-layout">
            <Sidebar userEmail={user.email} newLeads={newLeads ?? 0} />
            <main className="main-content">
                {children}
            </main>
        </div>
    )
}
