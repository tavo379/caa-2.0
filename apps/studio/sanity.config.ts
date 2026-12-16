import { defineConfig } from 'sanity'
import { structureTool } from 'sanity/structure'
import { visionTool } from '@sanity/vision'
import { schemaTypes } from './schemaTypes'
import { esESLocale } from '@sanity/locale-es-es'
import { documentInternationalization } from '@sanity/document-internationalization'
import BrandIcon from './components/BrandIcon'
import AppsNavbar from './components/AppsNavbar'
import structure from './structure'

export default defineConfig({
  name: 'default',
  title: 'Cacao & Avocado',
  icon: BrandIcon,

  studio: {
    components: {
      navbar: AppsNavbar,
    },
  },

  projectId: 'ldpz4q29',
  dataset: 'production',

  plugins: [
    structureTool({ structure }),
    documentInternationalization({
      // Required configuration
      supportedLanguages: [
        { id: 'es', title: 'Español' },
        { id: 'en', title: 'English' },
      ],
      schemaTypes: ['project'],
      languageField: 'language',
      weakReferences: true,
      apiVersion: '2025-02-19',
    }),
    esESLocale(),
    visionTool(),
  ],

  schema: {
    types: schemaTypes,
  },
})
