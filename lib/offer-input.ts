// Validation des offres saisies par l'administrateur (création et modification).
// Une seule source de vérité : les deux routes appliquent exactement les mêmes règles.
import { cleanLine, cleanText, isEmail, safeHttpUrl } from "@/lib/security"
import countries from "@/data/countries_full.json"
import sectors from "@/data/sectors.json"

export const CONTRACT_TYPES = ["CDI", "CDD", "CDDI", "Stage", "Freelance", "Consultant", "Volontariat", "Non precisé"] as const

const COUNTRY_IDS = new Set(countries.map((c) => c.id).filter((id) => id !== "all"))
const SECTOR_IDS = new Set(sectors.map((s) => s.id).filter((id) => id !== "all"))

export type OfferInput = {
  title: string
  company: string
  location: string
  salary: string
  type: string
  sector: string
  description: string
  requirements: string
  expire: Date
  mail: string
  countryId: string
  link: string
}

export type ParseResult = { ok: true; data: OfferInput } | { ok: false; error: string }

const LABELS: Record<string, string> = {
  title: "Titre",
  company: "Entreprise",
  description: "Description",
  expire: "Date limite",
  countryId: "Pays",
  sector: "Secteur",
}

export function parseOfferInput(raw: unknown): ParseResult {
  if (!raw || typeof raw !== "object") return { ok: false, error: "Requête invalide." }
  const data = raw as Record<string, unknown>

  for (const field of Object.keys(LABELS)) {
    if (!cleanText(data[field])) return { ok: false, error: `Le champ « ${LABELS[field]} » est obligatoire.` }
  }

  const countryId = cleanLine(data.countryId, 10)
  if (!COUNTRY_IDS.has(countryId)) return { ok: false, error: "Pays inconnu." }
  const sector = cleanLine(data.sector, 120)
  if (!SECTOR_IDS.has(sector)) return { ok: false, error: "Secteur inconnu." }

  const type = cleanLine(data.type, 60) || "Non precisé"
  if (!(CONTRACT_TYPES as readonly string[]).includes(type)) return { ok: false, error: "Type de contrat inconnu." }

  // Date au format AAAA-MM-JJ (champ date) : fin de journée, heure d'Abidjan (UTC).
  const expireRaw = cleanLine(data.expire, 40)
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(expireRaw)
  const expire = match ? new Date(Date.UTC(+match[1], +match[2] - 1, +match[3], 23, 59, 59)) : new Date(expireRaw)
  if (Number.isNaN(expire.getTime())) return { ok: false, error: "Date limite invalide." }

  const mail = cleanLine(data.mail, 254)
  if (mail && !isEmail(mail)) return { ok: false, error: "Adresse e-mail de candidature invalide." }

  const rawLink = cleanText(data.link, 2000)
  const link = safeHttpUrl(rawLink)
  if (rawLink && !link) return { ok: false, error: "Le lien doit commencer par http:// ou https://." }

  if (!mail && !link) return { ok: false, error: "Indiquez au moins un moyen de postuler : e-mail ou lien." }

  return {
    ok: true,
    data: {
      title: cleanLine(data.title, 200),
      company: cleanLine(data.company, 200),
      location: cleanLine(data.location, 200),
      salary: cleanLine(data.salary, 120),
      type,
      sector,
      description: cleanText(data.description, 10000),
      requirements: cleanText(data.requirements, 10000),
      expire,
      mail,
      countryId,
      link,
    },
  }
}
