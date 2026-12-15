'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import logo from '@repo/ui/brand/caa-logo.svg'
import { es } from '@/i18n/es'
import { LayoutDashboard, Users, FileText, LogOut, Settings, BarChart3, FolderKanban, Calculator } from 'lucide-react'

interface SidebarProps {
    userEmail?: string
}

export function Sidebar({ userEmail }: SidebarProps) {
    const pathname = usePathname()

    const navItems = [
        { href: '/', label: es.nav.dashboard, icon: LayoutDashboard },
        { href: '/clientes', label: es.nav.clients, icon: Users },
        { href: '/proyectos', label: es.projects.title, icon: FolderKanban },
        { href: '/cotizaciones', label: es.quotes.title, icon: Calculator },
        { href: '/facturas', label: es.nav.invoices, icon: FileText },
        { href: '/analiticas', label: 'Analíticas', icon: BarChart3 },
        { href: '/configuracion', label: 'Configuración', icon: Settings },
    ]

    return (
        <aside className="sidebar">
            <div className="sidebar-header">
                <Link href="/" className="sidebar-brand" aria-label={es.app.name}>
                    <img src={logo.src} alt="Cacao & Avocado" />
                    <span>OS</span>
                </Link>
            </div>

            <nav className="sidebar-nav">
                <div style={{
                    fontSize: 'var(--text-xs)',
                    color: 'var(--color-text-muted)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                    marginBottom: 'var(--space-2)',
                    paddingLeft: 'var(--space-4)'
                }}>
                    Menu
                </div>
                {navItems.map((item) => {
                    const Icon = item.icon
                    const isActive = pathname === item.href
                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            className={`nav-link ${isActive ? 'active' : ''}`}
                        >
                            <Icon size={20} />
                            <span>{item.label}</span>
                        </Link>
                    )
                })}
            </nav>

            <div style={{
                padding: 'var(--space-4)',
                borderTop: '1px solid var(--color-border)',
                marginTop: 'auto'
            }}>
                {userEmail && (
                    <div style={{
                        fontSize: 'var(--text-xs)',
                        color: 'var(--color-text-muted)',
                        marginBottom: 'var(--space-4)',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.5rem'
                    }}>
                        <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--color-success)' }}></div>
                        {userEmail}
                    </div>
                )}
                <form action="/auth/logout" method="POST">
                    <button type="submit" className="btn btn-ghost btn-sm" style={{ width: '100%', justifyContent: 'flex-start' }}>
                        <LogOut size={16} />
                        {es.nav.logout}
                    </button>
                </form>
            </div>
        </aside>
    )
}
