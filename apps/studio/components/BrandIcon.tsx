import mark from '@repo/ui/brand/favicon.svg'

// Workspace icon shown in the navbar and the workspace switcher.
// The mark switches between black and white with the system color scheme.
export default function BrandIcon() {
  return <img src={mark} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
}
