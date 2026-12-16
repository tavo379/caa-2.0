// Every Cacao & Avocado surface, in one place, so each app can link to the others.
export const apps = [
  { id: 'web', label: 'Sitio web', description: 'Sitio público de la agencia', url: 'https://www.cacaoandavocado.co' },
  { id: 'os', label: 'OS', description: 'Clientes, proyectos, cotizaciones y facturas', url: 'https://os.cacaoandavocado.co' },
  { id: 'studio', label: 'Studio', description: 'Contenido del sitio (Sanity)', url: 'https://admin.cacaoandavocado.co' },
  { id: 'lab', label: 'Lab', description: 'Proyectos personales', url: 'https://lab.cacaoandavocado.co' },
  { id: 'clients', label: 'Guías de clientes', description: 'Guías operativas por cliente', url: 'https://clients.cacaoandavocado.co' },
]

/** Every app except the one you are in. */
export function otherApps(currentId) {
  return apps.filter((app) => app.id !== currentId)
}
