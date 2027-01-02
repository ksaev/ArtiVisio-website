import { PRO_URL } from "@/lib/site"

/** Prix Premium d'ArtiVisio Pro, prêts à afficher. `usd*` null : cours du dollar indisponible. */
export type ProPrices = { month: string; year: string; usdMonth: string | null; usdYear: string | null }

/** Repli si ArtiVisio Pro ne répond pas : tarifs validés par la direction le 31/12/2026. */
const FALLBACK = { monthXof: 2500, yearXof: 24000 }

const amount = (v: unknown, fallback: number) => (typeof v === "number" && Number.isInteger(v) && v > 0 ? v : fallback)
const fcfa = (n: number) => `${n.toLocaleString("fr-FR")} FCFA`
const dollars = (n: number, rate: number) => `≈\u00a0${(n / rate).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}\u00a0$\u00a0US`

/** Lecture prudente des prix publics : toute valeur absente ou invraisemblable est ignorée. */
export function toProPrices(data: unknown): ProPrices {
  const d = (data ?? {}) as { premium?: { monthXof?: unknown; yearXof?: unknown } | null; xofPerUsd?: unknown }
  const month = amount(d.premium?.monthXof, FALLBACK.monthXof)
  const year = amount(d.premium?.yearXof, FALLBACK.yearXof)
  const rate = typeof d.xofPerUsd === "number" && d.xofPerUsd > 300 && d.xofPerUsd < 1000 ? d.xofPerUsd : null
  return { month: fcfa(month), year: fcfa(year), usdMonth: rate ? dollars(month, rate) : null, usdYear: rate ? dollars(year, rate) : null }
}

export const PRO_PRICES_TAG = "pro-prices"

/** Prix réglés dans l'administration d'ArtiVisio Pro (« Prix et taxes ») : relus à chaque changement, et toutes les 10 minutes par sécurité. */
export async function getProPrices(): Promise<ProPrices> {
  try {
    const res = await fetch(`${PRO_URL}/api/public/prix`, { next: { revalidate: 600, tags: [PRO_PRICES_TAG] }, signal: AbortSignal.timeout(5000) })
    return toProPrices(res.ok ? await res.json() : null)
  } catch {
    return toProPrices(null)
  }
}
