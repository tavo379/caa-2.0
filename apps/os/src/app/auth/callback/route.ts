import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

// Handles the redirect from Supabase recovery/confirmation email links:
// exchanges the ?code for a session and sends the user to `next`.
// In production the destination comes from NEXT_PUBLIC_APP_URL, not from
// headers the client can spoof (x-forwarded-host).
function appOrigin(requestOrigin: string) {
    if (process.env.NODE_ENV === 'development') return requestOrigin
    return process.env.NEXT_PUBLIC_APP_URL || requestOrigin
}

export async function GET(request: Request) {
    const { searchParams, origin } = new URL(request.url)
    const code = searchParams.get('code')
    // Internal paths only: stops ?next=//evil.com or ?next=https://... from
    // sending the user off-site after authenticating (open redirect).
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
