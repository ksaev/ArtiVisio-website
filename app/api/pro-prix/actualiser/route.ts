import { revalidateTag } from "next/cache"
import { PRO_PRICES_TAG } from "@/lib/pro-prices"
import { clientIp, rateLimit } from "@/lib/security"

/**
 * ArtiVisio Pro appelle cette route quand un administrateur change un prix : les pages relisent aussitôt les tarifs.
 * Aucune donnée n'est reçue ni crue : les montants viennent toujours de l'API publique d'ArtiVisio Pro.
 */
export async function POST(req: Request) {
  if (!rateLimit(`pro-prix:${clientIp(req)}`, 30, 60_000)) return Response.json({ error: "Trop de demandes." }, { status: 429 })
  revalidateTag(PRO_PRICES_TAG, { expire: 0 })
  return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } })
}
