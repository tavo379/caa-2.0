import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

// Handles the redirect from Supabase recovery/confirmation email links:
// exchanges the ?code for a session and sends the user to `next`.
// En producción el destino sale de NEXT_PUBLIC_APP_URL, no de cabeceras que
// el cliente puede falsear (x-forwarded-host).
function appOrigin(requestOrigin: string) {
    if (process.env.NODE_ENV === 'development') return requestOrigin
    return process.env.NEXT_PUBLIC_APP_URL || requestOrigin
}

export async function GET(request: Request) {
    const { searchParams, origin } = new URL(request.url)
    const code = searchParams.get('code')
    // Solo rutas internas: evita que ?next=//evil.com o ?next=https://... saque
    // al usuario del sitio después de autenticarse (open redirect).
    const rawNext = searchParams.get('next') ?? '/'
    const next = /^\/(?![\/\\])/.test(rawNext) ? rawNext : '/'

    if (code) {
        const supabase = await createClient()
        const { error } = await supabase.auth.exchangeCodeForSession(code)

        if (!error) {
            return NextResponse.redirect(new URL(next, appOrigin(origin)))
        }
    }

    return NextResponse.redirect(`${origin}/login?error=reset`)
}
