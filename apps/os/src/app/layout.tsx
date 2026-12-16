import type { Metadata } from 'next'
import favicon from '@repo/ui/brand/favicon.svg'
import '@/styles/globals.css'

export const metadata: Metadata = {
    title: { default: 'Cacao OS', template: '%s · Cacao OS' },
    description: 'Sistema operativo interno de Cacao & Avocado',
    robots: { index: false, follow: false },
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
