import {sanityFetch} from './client'

/* ------------------------------------------------------------------ */
/* Types for the new site                                              */
/* ------------------------------------------------------------------ */

export type Link = {label?: string | null; href?: string | null}

export type SanityImage = {
  url?: string | null
  alt?: string | null
  lqip?: string | null
  width?: number | null
  height?: number | null
} | null

export type Settings = {
  siteTitle: string
  tagline: string
  seoDescription: string
  navigation: Array<{label: string; href: string}>
  email: string
  instagramPrimary: string
  instagramSecondary: string
  footerNote: string
}

type Base = {_key: string; _type: string}

export type HeroSectionData = Base & {
  _type: 'heroSection'
  eyebrow?: string | null
  title?: string | null
  subtitle?: string | null
  verse?: {text?: string | null; reference?: string | null} | null
  scene?: 'ark' | 'word' | 'none' | null
  image?: SanityImage
  buttons?: Link[] | null
}
export type TextSectionData = Base & {
  _type: 'textSection'
  label?: string | null
  heading?: string | null
  body?: unknown[] | null
  /** Plain text fallback used when content comes from legacy settings. */
  plainBody?: string[] | null
  tags?: string[] | null
  anchor?: string | null
}
export type VerseSectionData = Base & {
  _type: 'verseSection'
  text?: string | null
  reference?: string | null
  note?: string | null
}
export type FeaturedWorksSectionData = Base & {
  _type: 'featuredWorksSection'
  label?: string | null
  heading?: string | null
  intro?: string | null
  limit?: number | null
  buttonLabel?: string | null
}
export type FeaturedJournalSectionData = Base & {
  _type: 'featuredJournalSection'
  label?: string | null
  heading?: string | null
  intro?: string | null
  limit?: number | null
  buttonLabel?: string | null
}
export type CardGridSectionData = Base & {
  _type: 'cardGridSection'
  label?: string | null
  heading?: string | null
  intro?: string | null
  anchor?: string | null
  cards?: Array<{
    _key: string
    kicker?: string | null
    title?: string | null
    description?: string | null
    image?: SanityImage
    link?: Link | null
  }> | null
}
export type ImageSectionData = Base & {
  _type: 'imageSection'
  image?: SanityImage
  alt?: string | null
  caption?: string | null
  width?: 'narrow' | 'wide' | null
}
export type ContactSectionData = Base & {
  _type: 'contactSection'
  label?: string | null
  heading?: string | null
  body?: string | null
  anchor?: string | null
}

export type Section =
  | HeroSectionData
  | TextSectionData
  | VerseSectionData
  | FeaturedWorksSectionData
  | FeaturedJournalSectionData
  | CardGridSectionData
  | ImageSectionData
  | ContactSectionData

export type PageData = {
  title?: string | null
  intro?: string | null
  seoDescription?: string | null
  sections?: Section[] | null
}

/* ------------------------------------------------------------------ */
/* Queries                                                             */
/* ------------------------------------------------------------------ */

const IMAGE = `{
  "url": asset->url,
  "lqip": asset->metadata.lqip,
  "width": asset->metadata.dimensions.width,
  "height": asset->metadata.dimensions.height
}`

const SECTIONS = `sections[]{
  ...,
  "anchor": anchor.current,
  _type == "heroSection" => { image${IMAGE} },
  _type == "textSection" => { body[]{..., _type == "image" => {..., asset->}} },
  _type == "imageSection" => { image${IMAGE} },
  _type == "cardGridSection" => { cards[]{ ..., image${IMAGE} } }
}`

const SETTINGS_QUERY = `*[_type == "siteSettings" && !(_id in path("drafts.**"))][0]{
  siteTitle, tagline, seoDescription, navigation, email,
  instagramPrimary, instagramSecondary, footerNote,
  hero, about, bibleGateway, contact
}`

const HOME_QUERY = `*[_id == "homePage"][0]{ title, seoDescription, ${SECTIONS} }`

const PAGE_QUERY = `*[_type == "page" && slug.current == $slug && !(_id in path("drafts.**"))][0]{
  title, intro, seoDescription, ${SECTIONS}
}`

export const PAGE_SLUGS_QUERY = `*[_type == "page" && defined(slug.current) && !(_id in path("drafts.**"))]{ "slug": slug.current, _updatedAt }`

/* ------------------------------------------------------------------ */
/* Legacy content (from the previous design) used as a fallback        */
/* ------------------------------------------------------------------ */

type LegacyText = string | null | undefined
type RawSettings = {
  siteTitle?: LegacyText
  tagline?: LegacyText
  seoDescription?: LegacyText
  navigation?: Link[] | null
  email?: LegacyText
  instagramPrimary?: LegacyText
  instagramSecondary?: LegacyText
  footerNote?: LegacyText
  hero?: {roleLine?: LegacyText; headline?: LegacyText; intro?: LegacyText} | null
  about?: {
    sectionLabel?: LegacyText
    title?: LegacyText
    body?: LegacyText
    secondaryBody?: LegacyText
    focusTags?: string[] | null
  } | null
  bibleGateway?: {title?: LegacyText; description?: LegacyText} | null
  contact?: {sectionLabel?: LegacyText; title?: LegacyText; body?: LegacyText} | null
} | null

const DEFAULT_NAV = [
  {label: 'The Bible', href: '/bible'},
  {label: 'Works', href: '/works'},
  {label: 'Journal', href: '/journal'},
  {label: 'About', href: '/about'},
  {label: 'Contact', href: '/#contact'},
]

const clean = (v: LegacyText) => (typeof v === 'string' && v.trim() ? v.trim() : '')

async function getRawSettings() {
  try {
    return await sanityFetch<RawSettings>({query: SETTINGS_QUERY})
  } catch (error) {
    console.error('[site] settings fetch failed', error)
    return null
  }
}

export async function getSettings(): Promise<Settings> {
  const raw = await getRawSettings()
  const navigation = (raw?.navigation || [])
    .filter((item): item is {label: string; href: string} => Boolean(item?.label && item?.href))
  return {
    siteTitle: clean(raw?.siteTitle) || 'BTTB MOVEMENT',
    tagline: clean(raw?.tagline) || 'Back to the Bible Movement',
    seoDescription:
      clean(raw?.seoDescription) ||
      'A founder-led visual theology project exploring Reformed theology through cinematic storytelling.',
    navigation: navigation.length ? navigation : DEFAULT_NAV,
    email: clean(raw?.email) || 'bttbmovement@gmail.com',
    instagramPrimary: clean(raw?.instagramPrimary),
    instagramSecondary: clean(raw?.instagramSecondary),
    footerNote: clean(raw?.footerNote),
  }
}

/** Builds a home page from the old Site Settings text until "Home Page" is filled in Studio. */
function legacyHome(raw: RawSettings): Section[] {
  const about = raw?.about
  const bible = raw?.bibleGateway
  const contact = raw?.contact
  const aboutBody = [clean(about?.body), clean(about?.secondaryBody)].filter(Boolean)

  const sections: Section[] = [
    {
      _key: 'hero',
      _type: 'heroSection',
      eyebrow: clean(raw?.hero?.roleLine) || 'Back to the Bible Movement',
      title: clean(raw?.hero?.headline) || 'To find truly biblical art, we must be back to the Bible.',
      subtitle:
        clean(raw?.hero?.intro) ||
        'A founder-led visual theology project exploring Reformed theology through cinematic storytelling.',
      verse: {
        text: 'And God saw every thing that he had made, and, behold, it was very good.',
        reference: 'Genesis 1:31',
      },
      buttons: [
        {label: 'Enter the Works', href: '/works'},
        {label: 'Read the Journal', href: '/journal'},
      ],
    },
    {
      _key: 'about',
      _type: 'textSection',
      label: clean(about?.sectionLabel) || 'About',
      heading: clean(about?.title) || 'Ministry through art, rooted in the Reformed faith.',
      plainBody: aboutBody.length
        ? aboutBody
        : ['BTTB MOVEMENT is currently led by a single founder, but built with a collective vision.'],
      tags: about?.focusTags?.length ? about.focusTags : null,
      anchor: 'about',
    },
    {
      _key: 'verse',
      _type: 'verseSection',
      text: clean(bible?.description) ||
        'Step into the living world of the first century, where the words of Scripture were heard, spoken, and remembered.',
      reference: clean(bible?.title) || 'ad fontes',
    },
    {
      _key: 'gateways',
      _type: 'cardGridSection',
      label: 'Enter',
      heading: 'Ways into the work',
      cards: [
        {_key: 'bible', kicker: 'I', title: 'The Bible', description: 'A way into the Greek New Testament. ad fontes.', link: {label: 'Enter', href: '/bible'}},
        {_key: 'works', kicker: 'II', title: 'Typology', description: 'Reformed Christian film and visual studies.', link: {label: 'Enter', href: '/works'}},
        {_key: 'journal', kicker: 'III', title: 'Journal', description: 'My Logos: essays, notes and reflections.', link: {label: 'Enter', href: '/journal'}},
        {_key: 'greek', kicker: 'IV', title: 'Greek Letter Game', description: 'A little forest where Greek letters come to life.', link: {label: 'Play', href: '/greek-letter-game'}},
      ],
    },
    {
      _key: 'works',
      _type: 'featuredWorksSection',
      label: 'Works',
      heading: 'Recent works',
      limit: 4,
      buttonLabel: 'All works',
    },
    {
      _key: 'journal',
      _type: 'featuredJournalSection',
      label: 'Journal',
      heading: 'From the journal',
      limit: 3,
      buttonLabel: 'All entries',
    },
    {
      _key: 'contact',
      _type: 'contactSection',
      label: clean(contact?.sectionLabel) || 'Contact',
      heading: clean(contact?.title) || 'Ready for BTTB MOVEMENT',
      body:
        clean(contact?.body) ||
        'Artists, actors, creators and cultural groups are welcome to reach out.',
      anchor: 'contact',
    },
  ]
  return sections
}

export async function getHomePage(): Promise<PageData & {fromLegacy: boolean}> {
  let home: PageData | null = null
  try {
    home = await sanityFetch<PageData | null>({query: HOME_QUERY})
  } catch (error) {
    console.error('[site] home fetch failed', error)
  }
  if (home?.sections?.length) return {...home, fromLegacy: false}
  const raw = await getRawSettings()
  return {title: 'Home', seoDescription: home?.seoDescription, sections: legacyHome(raw), fromLegacy: true}
}

export async function getPage(slug: string): Promise<PageData | null> {
  try {
    return await sanityFetch<PageData | null>({query: PAGE_QUERY, params: {slug}})
  } catch (error) {
    console.error('[site] page fetch failed', error)
    return null
  }
}

/** Default About page built from the old Site Settings text, used until a page with address "about" exists. */
export async function getLegacyAbout(): Promise<PageData> {
  const raw = await getRawSettings()
  const sections = legacyHome(raw).filter((s) => s._key === 'about' || s._key === 'verse' || s._key === 'contact')
  return {title: 'About', intro: clean(raw?.hero?.intro) || null, sections}
}

/** Sanity CDN image URL with resizing and modern format. */
export function sizedImage(url: string | null | undefined, width: number) {
  if (!url) return undefined
  const sep = url.includes('?') ? '&' : '?'
  return `${url}${sep}w=${width}&auto=format&fit=max&q=78`
}
