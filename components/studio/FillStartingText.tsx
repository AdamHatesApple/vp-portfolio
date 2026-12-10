'use client'

import {useEffect} from 'react'
import {useClient, type LayoutProps} from 'sanity'
import dailyVerses from '../../sanity/dailyVerseDefaults.json'
import {apiVersion} from '../../sanity/env'
import {DEFAULT_NAV, SETTINGS_DEFAULTS, legacyHome, type RawSettings, type Section} from '../../sanity/lib/site'
import {SITE_TEXT_DEFAULTS} from '../../sanity/siteTextFields'
import templeChapters from '../../sanity/templeDefaults.json'

type Doc = Record<string, unknown> & {_id: string; _type: string}
type Plain = Record<string, unknown>

/** Gives every object in a list a `_key`, and removes empty values, so the Studio accepts it. */
function tidy(value: unknown, path = 'k'): unknown {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item != null)
      .map((item, i) => {
        const next = tidy(item, `${path}${i}`)
        return next && typeof next === 'object' && !Array.isArray(next) && !('_key' in next) ? {_key: `${path}${i}`, ...next} : next
      })
  }
  if (value && typeof value === 'object') {
    const out: Plain = {}
    for (const [k, v] of Object.entries(value as Plain)) if (v != null) out[k] = tidy(v, `${path}${k}`)
    return out
  }
  return value
}

const link = (l: unknown) => ({_type: 'link', ...(l as Plain)})
const block = (text: string) => ({_type: 'block', style: 'normal', markDefs: [], children: [{_type: 'span', marks: [], text}]})

/** The sections the site builds for itself, in the shape the Studio stores. */
function asDocumentSections(sections: Section[]) {
  return tidy(
    sections.map((section) => {
      const s: Plain = {...section}
      if (typeof s.anchor === 'string') s.anchor = {_type: 'slug', current: s.anchor}
      if (Array.isArray(s.plainBody)) s.body = (s.plainBody as string[]).map(block)
      delete s.plainBody
      if (Array.isArray(s.cards)) s.cards = (s.cards as Plain[]).map((c) => ({_type: 'card', ...c, ...(c.link ? {link: link(c.link)} : {})}))
      if (Array.isArray(s.chapters)) {
        s.chapters = (s.chapters as Plain[]).map((c) => ({
          _type: 'arkChapter',
          ...c,
          ...(c.verse ? {verse: {_type: 'verse', ...(c.verse as Plain)}} : {}),
          ...(Array.isArray(c.buttons) ? {buttons: c.buttons.map(link)} : {}),
        }))
      }
      return s
    }),
    's',
  ) as Plain[]
}

/**
 * Text the site shows without it being written in the Studio cannot be clicked in Preview.
 * So when the Studio opens, every such text is written into a DRAFT of its document
 * (never published here): the live site does not change until the editor presses Publish.
 * Only empty places are filled; nothing the editor wrote is touched.
 */
export default function FillStartingText(props: LayoutProps) {
  const client = useClient({apiVersion})
  useEffect(() => {
    let stop = false
    ;(async () => {
      const settings = await client.fetch<Doc | null>(`*[_type == "siteSettings" && !(_id in path("drafts.**"))][0]`)
      const aboutExists = await client.fetch<boolean>(`count(*[_type == "page" && slug.current == "about"]) > 0`)
      const home = asDocumentSections(legacyHome(settings as RawSettings))
      const wanted: Array<{id: string; type: string; value: Plain}> = [
        {id: 'siteText', type: 'siteText', value: SITE_TEXT_DEFAULTS},
        {id: 'templeJourney', type: 'templeJourney', value: {chapters: templeChapters}},
        {id: 'dailyVerses', type: 'dailyVerses', value: {verses: dailyVerses}},
        {id: 'homePage', type: 'homePage', value: {title: 'Home', sections: home}},
      ]
      if (!aboutExists) {
        wanted.push({
          id: 'page-about',
          type: 'page',
          value: {
            title: 'About',
            slug: {_type: 'slug', current: 'about'},
            sections: home.filter((s) => ['about', 'verse', 'contact'].includes(String(s._key))),
          },
        })
      }
      if (settings) {
        wanted.push({
          id: settings._id,
          type: 'siteSettings',
          value: {...SETTINGS_DEFAULTS, navigation: DEFAULT_NAV.map((n, i) => ({_key: `nav${i}`, _type: 'link', ...n}))},
        })
      }

      const ids = wanted.flatMap((w) => [w.id, `drafts.${w.id}`])
      const found = await client.fetch<Doc[]>(`*[_id in $ids]`, {ids})
      const tx = client.transaction()
      let changes = 0
      for (const w of wanted) {
        const published = found.find((d) => d._id === w.id)
        const draft = found.find((d) => d._id === `drafts.${w.id}`)
        const base = draft || published
        const empty = (v: unknown) => v == null || v === '' || (Array.isArray(v) && v.length === 0)
        const missing = Object.fromEntries(Object.entries(w.value).filter(([k]) => empty(base?.[k])))
        if (!Object.keys(missing).length) continue
        if (!draft) {
          const copy: Plain = {...published}
          for (const k of ['_rev', '_updatedAt', '_createdAt']) delete copy[k]
          tx.createIfNotExists({...copy, _id: `drafts.${w.id}`, _type: w.type})
        }
        const blank = Object.keys(missing).filter((k) => base && k in base)
        tx.patch(`drafts.${w.id}`, (p) => (blank.length ? p.unset(blank) : p).setIfMissing(missing))
        changes++
      }
      if (changes && !stop) await tx.commit()
    })().catch((error) => console.error('[studio] could not fill the starting text', error))
    return () => {
      stop = true
    }
  }, [client])
  return props.renderDefault(props)
}
