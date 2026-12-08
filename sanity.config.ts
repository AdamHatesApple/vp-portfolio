'use client'

import {defineConfig} from 'sanity'
import {structureTool} from 'sanity/structure'

import {structure} from './sanity/structure'
import blockContent from './schemas/blockContent'
import siteSettings from './schemas/siteSettings'
import homePage from './schemas/homePage'
import page from './schemas/page'
import {link, verse} from './schemas/objects'
import {sectionTypes} from './schemas/sections'
import project from './schemas/project'
import journalEntry from './schemas/journalEntry'
import albumItem from './schemas/albumItem'
import activityLog from './schemas/activityLog'

const SINGLETON_TYPES = new Set(['homePage'])
// Only one Site Settings document is used by the website; don't offer to create more.
const NO_CREATE_TYPES = new Set(['homePage', 'siteSettings'])

export default defineConfig({
  name: 'default',
  title: 'BTTB Movement CMS',

  projectId: process.env.NEXT_PUBLIC_SANITY_PROJECT_ID!,
  dataset: process.env.NEXT_PUBLIC_SANITY_DATASET!,

  basePath: '/studio',

  plugins: [structureTool({structure})],

  schema: {
    types: [
      blockContent,
      link,
      verse,
      ...sectionTypes,
      siteSettings,
      homePage,
      page,
      project,
      journalEntry,
      albumItem,
      activityLog,
    ],
    templates: (templates) => templates.filter(({schemaType}) => !NO_CREATE_TYPES.has(schemaType)),
  },

  document: {
    actions: (actions, context) =>
      SINGLETON_TYPES.has(context.schemaType)
        ? actions.filter(({action}) => action !== 'duplicate' && action !== 'delete')
        : actions,
  },
})
