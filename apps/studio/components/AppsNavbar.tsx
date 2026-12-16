import { otherApps } from '@repo/ui/apps'
import type { NavbarProps } from 'sanity'

// Thin strip above the Studio navbar that links to the other Cacao & Avocado apps.
export default function AppsNavbar(props: NavbarProps) {
  return (
    <>
      <nav
        aria-label="Cacao & Avocado"
        style={{
          display: 'flex',
          gap: '16px',
          padding: '6px 16px',
          fontSize: '12px',
          borderBottom: '1px solid var(--card-border-color)',
          background: 'var(--card-bg-color)',
        }}
      >
        {otherApps('studio').map((app) => (
          <a
            key={app.id}
            href={app.url}
            title={app.description}
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: 'var(--card-muted-fg-color)', textDecoration: 'none' }}
          >
            {app.label} ↗
          </a>
        ))}
      </nav>
      {props.renderDefault(props)}
    </>
  )
}
