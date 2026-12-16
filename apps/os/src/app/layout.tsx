import type { Metadata } from 'next'
import favicon from '@repo/ui/brand/favicon.svg'
import '@/styles/globals.css'

export const metadata: Metadata = {
    title: 'Facturas - Cacao & Avocado',
    description: 'Sistema de facturación de Cacao & Avocado',
    icons: { icon: favicon.src },
}

export default function RootLayout({
    children,
}: {
    children: React.ReactNode
}) {
    return (
        <html lang="es">
            <body>{children}</body>
        </html>
    )
}
