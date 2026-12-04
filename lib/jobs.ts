// Outils communs aux pages d'offres d'emploi (liste, fiche, extrait de l'accueil).
// Format de GET /api/jobs/get-offers (ne pas le modifier : ArtiVisio Pro V2 le valide) :
// dates « posted » et « expire » en JJ/MM/AAAA (fr-FR), requirements en tableau de chaînes.

import countries from "@/data/countries_full.json"
import sectors from "@/data/sectors.json"

export interface JobOffer {
  id: number
  title: string
  company: string
  location: string
  salary: string
  type: string
  sector: string
  description: string
  requirements: string[]
  posted: string
  countryId: string
  mail?: string | null
  link?: string | null
  expire: string
}

export function slugify(text: string) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
}

export const jobPath = (job: Pick<JobOffer, "id" | "title">) => `/offres-emploi/${job.id}-${slugify(job.title)}`

/** « JJ/MM/AAAA » → Date locale (fin de journée si endOfDay). `new Date("JJ/MM/AAAA")` lit le format américain : ne pas l'utiliser. */
export function parseFrDate(value: string, endOfDay = false): Date | null {
  const [d, m, y] = (value || "").split("/").map(Number)
  if (!d || !m || !y) return null
  return endOfDay ? new Date(y, m - 1, d, 23, 59, 59) : new Date(y, m - 1, d)
}

export function isExpired(job: Pick<JobOffer, "expire">, now = new Date()) {
  const end = parseFrDate(job.expire, true)
  return end ? now > end : false
}

/** Jours avant la clôture (0 = clôture aujourd'hui), null si inconnue ou passée. */
export function daysLeft(job: Pick<JobOffer, "expire">, now = new Date()) {
  const end = parseFrDate(job.expire, true)
  if (!end || now > end) return null
  return Math.floor((end.getTime() - now.getTime()) / 86_400_000)
}

/** Publiée depuis moins de 7 jours. */
export function isNew(job: Pick<JobOffer, "posted">, now = new Date()) {
  const posted = parseFrDate(job.posted)
  return posted ? now.getTime() - posted.getTime() < 7 * 86_400_000 : false
}

export function closingLabel(job: Pick<JobOffer, "expire">, now = new Date()) {
  const left = daysLeft(job, now)
  if (left === null) return isExpired(job, now) ? `Clôturée le ${job.expire}` : "Date limite non précisée"
  if (left === 0) return "Clôture aujourd'hui"
  if (left === 1) return "Clôture demain"
  return `Clôture dans ${left} jours`
}

/** Date ISO (AAAA-MM-JJ) pour les données structurées. */
export function isoDate(value: string) {
  const d = parseFrDate(value)
  if (!d) return undefined
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

export const countryLabel = (id: string) => countries.find((c) => c.id === id && c.id !== "all")?.label ?? ""
export const sectorLabel = (id: string) => sectors.find((s) => s.id === id && s.id !== "all")?.label ?? ""

export function normalizeJobs(data: unknown): JobOffer[] {
  if (!Array.isArray(data)) return []
  return data.map((job: any) => ({
    ...job,
    requirements: (Array.isArray(job.requirements) ? job.requirements : String(job.requirements || "").split("\n"))
      .map((r: string) => String(r).trim())
      .filter(Boolean),
    description: job.description || "",
  }))
}

export async function fetchJobs(): Promise<JobOffer[]> {
  const res = await fetch("/api/jobs/get-offers", { cache: "no-store" })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return normalizeJobs(await res.json())
}

/** Statistiques d'usage (clic sur « Postuler », partage). Silencieux en cas d'échec. */
export function trackEvent(offerId: number, type: "click" | "share") {
  try {
    void fetch("/api/control/authentification/event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: offerId, type }),
      keepalive: true,
    }).catch(() => {})
  } catch {}
}

/** Initiales de l'entreprise, pour le monogramme (aucun logo n'est stocké). */
export function initials(company: string) {
  const words = company.replace(/[^\p{L}\p{N}\s&-]/gu, " ").split(/\s+/).filter(Boolean)
  return (words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? "?").slice(0, 2)).toUpperCase()
}
