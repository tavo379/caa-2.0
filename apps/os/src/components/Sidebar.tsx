'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import logo from '@repo/ui/brand/caa-logo.svg'
import { otherApps } from '@repo/ui/apps'
import { es } from '@/i18n/es'
import { LayoutDashboard, Users, FileText, LogOut, Settings, BarChart3, FolderKanban, Calculator, Menu, X, ArrowUpRight, Inbox } from 'lucide-react'

interface SidebarProps {
    userEmail?: string
    newLeads?: number
}

export function Sidebar({ userEmail, newLeads = 0 }: SidebarProps) {
    const pathname = usePathname()
    const [open, setOpen] = useState(false)

    // Close the mobile drawer after navigating.
    useEffect(() => {
        setOpen(false)
    }, [pathname])

    useEffect(() => {
        if (!open) return
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setOpen(false)
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [open])

    const navItems = [
        { href: '/', label: es.nav.dashboard, icon: LayoutDashboard },
        { href: '/leads', label: es.leads.title, icon: Inbox, count: newLeads },
        { href: '/clientes', label: es.nav.clients, icon: Users },
        { href: '/proyectos', label: es.projects.title, icon: FolderKanban },
        { href: '/cotizaciones', label: es.quotes.title, icon: Calculator },
        { href: '/facturas', label: es.nav.invoices, icon: FileText },
        { href: '/analiticas', label: 'Analíticas', icon: BarChart3 },
        { href: '/configuracion', label: 'Configuración', icon: Settings },
    ]

    return (
        <>
        <header className="mobile-bar">
            <Link href="/" className="sidebar-brand" aria-label={es.app.name}>
                <img src={logo.src} alt="Cacao & Avocado" />
                <span>OS</span>
            </Link>
            <button
                type="button"
                className="mobile-bar-toggle"
                aria-label={open ? 'Cerrar menú' : 'Abrir menú'}
                aria-expanded={open}
                aria-controls="app-sidebar"
                onClick={() => setOpen((v) => !v)}
            >
                {open ? <X size={20} /> : <Menu size={20} />}
            </button>
        </header>
        {open && <div className="sidebar-backdrop" onClick={() => setOpen(false)} aria-hidden="true" />}
        <aside id="app-sidebar" className={`sidebar ${open ? 'open' : ''}`}>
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
                    const isActive = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href)
                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            className={`nav-link ${isActive ? 'active' : ''}`}
                            aria-current={isActive ? 'page' : undefined}
                        >
                            <Icon size={20} />
                            <span>{item.label}</span>
                            {'count' in item && item.count ? (
                                <span className="nav-count" aria-label={`${item.count} nuevos`}>{item.count}</span>
                            ) : null}
                        </Link>
                    )
                })}

                <div className="nav-section-label">Espacios</div>
                {otherApps('os').map((app) => (
                    <a
                        key={app.id}
                        href={app.url}
                        className="nav-link nav-link-external"
                        target="_blank"
                        rel="noopener noreferrer"
                        title={app.description}
                    >
                        <span>{app.label}</span>
                        <ArrowUpRight size={14} />
                    </a>
                ))}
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
        </>
    )
}
