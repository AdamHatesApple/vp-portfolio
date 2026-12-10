'use client'

import {defineConfig} from 'sanity'
import {defineLocations, presentationTool} from 'sanity/presentation'
import {structureTool} from 'sanity/structure'

import {structure} from './sanity/structure'
import blockContent from './schemas/blockContent'
import siteSettings from './schemas/siteSettings'
import siteText from './schemas/siteText'
import templeJourney from './schemas/templeJourney'
import dailyVerses from './schemas/dailyVerses'
import FillStartingText from './components/studio/FillStartingText'
import homePage from './schemas/homePage'
import page from './schemas/page'
import {link, verse} from './schemas/objects'
import {sectionTypes} from './schemas/sections'
import project from './schemas/project'
import journalEntry from './schemas/journalEntry'
import albumItem from './schemas/albumItem'
import activityLog from './schemas/activityLog'

// Where each kind of document shows on the site: these become "Used on" links above the form
// and tell Preview which page to open.
const locations = {
  homePage: defineLocations({locations: [{title: 'Home', href: '/'}]}),
  siteSettings: defineLocations({
    message: '메뉴와 바닥글은 모든 페이지에 나옵니다.',
    locations: [{title: 'Home', href: '/'}],
  }),
  page: defineLocations({
    select: {title: 'title', slug: 'slug.current'},
    resolve: (doc) => ({locations: doc?.slug ? [{title: doc.title || 'Page', href: `/${doc.slug}`}] : []}),
  }),
  project: defineLocations({
    select: {title: 'title', slug: 'slug.current'},
    resolve: (doc) => ({
      locations: [
        ...(doc?.slug ? [{title: doc.title || 'Work', href: `/projects/${doc.slug}`}] : []),
        {title: 'Works', href: '/works'},
      ],
    }),
  }),
  journalEntry: defineLocations({
    select: {title: 'title', slug: 'slug.current'},
    resolve: (doc) => ({
      locations: [
        ...(doc?.slug ? [{title: doc.title || 'Entry', href: `/journal/${doc.slug}`}] : []),
        {title: 'Journal', href: '/journal'},
      ],
    }),
  }),
  siteText: defineLocations({
    message: '사이트 곳곳의 짧은 문구입니다.',
    locations: [{title: 'Home', href: '/'}, {title: 'Works', href: '/works'}, {title: 'Journal', href: '/journal'}, {title: 'The Bible', href: '/bible'}, {title: 'The Bible · 읽기 화면', href: '/bible/john/1'}, {title: 'My Album', href: '/my-album'}],
  }),
  dailyVerses: defineLocations({locations: [{title: 'The Bible · 오늘의 말씀', href: '/bible'}]}),
  templeJourney: defineLocations({locations: [{title: 'Works · 성전 여정', href: '/works'}]}),
  albumItem: defineLocations({locations: [{title: 'My Album', href: '/my-album'}]}),
}

const SINGLETON_TYPES = new Set(['homePage', 'siteText', 'templeJourney', 'dailyVerses'])
// Only one Site Settings document is used by the website; don't offer to create more.
const NO_CREATE_TYPES = new Set(['homePage', 'siteSettings', 'siteText', 'templeJourney', 'dailyVerses'])

export default defineConfig({
  name: 'default',
  title: 'BTTB Movement CMS',

  projectId: process.env.NEXT_PUBLIC_SANITY_PROJECT_ID!,
  dataset: process.env.NEXT_PUBLIC_SANITY_DATASET!,

  basePath: '/studio',

  // writes the site's starting wording into drafts, so every text can be clicked in Preview
  studio: {components: {layout: FillStartingText}},

  plugins: [
    // "Preview": the site itself beside the form. Click a text or image on the page to open
    // its field; what is typed shows on the page before it is published.
    presentationTool({
      title: 'Preview · 보면서 고치기',
      previewUrl: {initial: '/', previewMode: {enable: '/api/draft-mode/enable'}},
      resolve: {locations},
    }),
    structureTool({title: 'Content · 목록', structure}),
  ],

  schema: {
    types: [
      blockContent,
      link,
      verse,
      ...sectionTypes,
      siteSettings,
      siteText,
      templeJourney,
      dailyVerses,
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
