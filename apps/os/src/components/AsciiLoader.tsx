'use client'

import { useEffect, useState } from 'react'

// Same light -> dense ramp as the botanical ASCII art on the website.
const RAMP = '.,:;+*#%$@'
const COLS = 14
const ROWS = 5
const FRAME_MS = 70

function frame(t: number): string[][] {
    const rows: string[][] = []
    for (let y = 0; y < ROWS; y++) {
        const row: string[] = []
        for (let x = 0; x < COLS; x++) {
            // A swell that travels left to right and is tallest in the middle rows,
            // so the block reads as something growing rather than a flat ticker.
            const wave = Math.sin(x * 0.55 - t * 0.22) * 0.5 + 0.5
            const lift = 1 - Math.abs(y - (ROWS - 1) / 2) / ROWS
            const ripple = Math.sin((x + y * 2) * 0.9 + t * 0.35) * 0.12
            const v = Math.max(0, Math.min(0.999, wave * lift + ripple))
            row.push(RAMP[Math.floor(v * RAMP.length)])
        }
        rows.push(row)
    }
    return rows
}

export function AsciiLoader({ label = 'Cargando' }: { label?: string }) {
    const [t, setT] = useState(0)

    useEffect(() => {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
        const id = window.setInterval(() => setT((n) => n + 1), FRAME_MS)
        return () => window.clearInterval(id)
    }, [])

    const dots = '.'.repeat((Math.floor(t / 6) % 3) + 1).padEnd(3, ' ')

    return (
        <div className="ascii-loader" role="status" aria-live="polite">
            <pre className="ascii-loader-art" aria-hidden="true">
                {frame(t).map((row, y) => (
                    <span key={y} className="ascii-loader-row">
                        {row.map((ch, x) => (
                            <span key={x} style={{ '--i': x / (COLS - 1) } as React.CSSProperties}>{ch}</span>
                        ))}
                    </span>
                ))}
            </pre>
            <p className="ascii-loader-label">
                [ {label}<span aria-hidden="true">{dots}</span> ]
            </p>
        </div>
    )
}
