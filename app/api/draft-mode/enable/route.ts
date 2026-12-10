import { defineEnableDraftMode } from "next-sanity/draft-mode";
import { client } from "../../../../sanity/lib/client";

// Called by the Studio's Preview. It checks a one-time secret with Sanity before it
// switches draft mode on, so a stranger cannot open unpublished drafts with this address.
export const { GET } = defineEnableDraftMode({
  client: client.withConfig({ token: process.env.SANITY_API_READ_TOKEN }),
});
