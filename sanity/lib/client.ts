import {createClient} from 'next-sanity'
import {apiVersion, dataset, projectId} from '../env'

/**
 * Text fields that are shown on the site as plain text. In the Studio's "Preview" (draft mode
 * only) these carry an invisible marker, so a click on the text opens its field. Everything
 * else (links, options, slugs, dates) is left untouched, so comparisons in the code keep working.
 */
const CLICK_TO_EDIT = new Set([
  'title', 'subtitle', 'eyebrow', 'heading', 'label', 'body', 'text', 'intro', 'lead', 'description',
  'summary', 'excerpt', 'quote', 'caption', 'note', 'tagline', 'footerNote', 'siteTitle', 'finaleTitle',
  'finaleText', 'reference', 'overview', 'contribution', 'approach', 'role', 'format', 'pipeline',
  'boardCaption', 'boardLabel', 'kicker', 'buttonLabel', 'tags',
])

// Documents that hold nothing but wording: every field is click-to-edit
const TEXT_DOCUMENTS = new Set(['siteText', 'templeJourney', 'dailyVerses'])

export const client = createClient({
  projectId,
  dataset,
  apiVersion,
  useCdn: false,
  stega: {
    studioUrl: '/studio',
    filter: (props) => {
      // the field's own name: the last name in the path (a list of plain words ends in a position)
      const last = props.sourcePath.findLast((part) => typeof part === 'string')
      if (typeof last !== 'string' || last === 'stop' || last === 'ref') return false
      const wholeDoc = TEXT_DOCUMENTS.has(props.sourceDocument._type)
      return (wholeDoc || CLICK_TO_EDIT.has(last)) && props.filterDefault(props)
    },
  },
})

export async function sanityFetch<T>({
  query,
  params = {},
  revalidate = 0,
}: {
  query: string
  params?: Record<string, unknown>
  revalidate?: number
}): Promise<T> {
  // Inside the Studio's Preview: unpublished drafts, refreshed as the editor types.
  let preview = false
  try {
    // loaded here, not at the top: this file is also pulled into browser bundles (image helpers)
    const {draftMode} = await import('next/headers')
    preview = (await draftMode()).isEnabled
  } catch {
    // outside a request (the sitemap, build-time calls): published content only
  }
  if (preview) {
    const {liveFetch} = await import('./live')
    const {data} = await liveFetch({query, params})
    return data as T
  }

  return client.fetch<T>(query, params, {
    next: {
      revalidate,
    },
  })
}
