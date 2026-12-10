// Draft preview for the Studio's Presentation tool. Used only while draft mode is on
// (see sanityFetch in ./client); the public site keeps its plain fetch.
import {defineLive} from 'next-sanity/live'
import {client} from './client'

// A read-only (Viewer) token; without it drafts cannot be read and Preview stays off.
const token = process.env.SANITY_API_READ_TOKEN || false

export const {sanityFetch: liveFetch, SanityLive} = defineLive({
  client,
  serverToken: token,
  browserToken: token,
})
