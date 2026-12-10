import { loadEntry } from "../../../../lib/bible/load";

/** One Strong's dictionary entry, opened from a cross-reference ("H4872") in the reader's word card. */
export async function GET(_req: Request, ctx: { params: Promise<{ code: string }> }) {
  const { code } = await ctx.params;
  const entry = await loadEntry(code);
  if (!entry) return Response.json({ error: "not found" }, { status: 404 });
  // the dictionary never changes between deploys
  return Response.json(entry, { headers: { "Cache-Control": "public, max-age=86400, s-maxage=31536000" } });
}
