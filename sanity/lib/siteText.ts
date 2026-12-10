import {stegaClean} from 'next-sanity'
import {cache} from 'react'
import {SITE_TEXT_DEFAULTS, type SiteText} from '../siteTextFields'
import templeDefaults from '../templeDefaults.json'
import {sanityFetch} from './client'

export type {SiteText}

/** The site's short fixed wording: what the editor wrote in "Site wording", else the starting text. */
export const getSiteText = cache(async (): Promise<SiteText> => {
  let doc: Partial<Record<string, unknown>> | null = null
  try {
    doc = await sanityFetch<Record<string, unknown> | null>({query: `*[_type == "siteText"][0]`})
  } catch (error) {
    console.error('[siteText] fetch failed', error)
  }
  const text = {...SITE_TEXT_DEFAULTS}
  for (const key of Object.keys(text) as Array<keyof SiteText>) {
    const value = doc?.[key]
    if (typeof value === 'string' && value.trim()) text[key] = value
  }
  return text
})

/** The same wording without the Preview's invisible click markers: for browser-tab titles and search descriptions. */
export const getPlainSiteText = cache(async (): Promise<SiteText> => stegaClean(await getSiteText()))

/** Fills the {name} places of a wording template. */
export function fill(template: string, values: Record<string, string | number>) {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) => (key in values ? String(values[key]) : whole))
}

export type DailyVerseWording = {ref: string; refKo?: string | null; kjv?: string | null; ko?: string | null}

/** What the editor changed in "Word for today": wording by verse reference. */
export const getDailyVerseWording = cache(async (): Promise<DailyVerseWording[]> => {
  try {
    const doc = await sanityFetch<{verses?: DailyVerseWording[] | null} | null>({
      query: `*[_type == "dailyVerses"][0]{verses[]{ref, refKo, kjv, ko}}`,
    })
    return (doc?.verses || []).filter((v) => v?.ref)
  } catch (error) {
    console.error('[dailyVerses] fetch failed', error)
    return []
  }
})

export type TempleChapter = {
  _key?: string
  stop: string
  title: string
  eyebrow?: string | null
  lead?: string | null
  body?: string | null
  verse?: {text?: string | null; reference?: string | null} | null
  note?: string | null
}

/** The words of the temple journey: from "Temple journey" in the Studio, else the starting text. */
export const getTempleChapters = cache(async (): Promise<TempleChapter[]> => {
  try {
    const doc = await sanityFetch<{chapters?: TempleChapter[] | null} | null>({
      query: `*[_type == "templeJourney"][0]{chapters[]{_key, stop, title, eyebrow, lead, body, verse, note}}`,
    })
    const list = (doc?.chapters || []).filter((c) => c?.stop && c?.title)
    if (list.length) return list
  } catch (error) {
    console.error('[templeJourney] fetch failed', error)
  }
  return templeDefaults
})
