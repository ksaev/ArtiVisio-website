// Tableau de bord : décisions à prendre et intérêt des candidats, calculés sur les offres enregistrées.
import { isDuplicate } from "./offer-review"

export type DecisionOffer = {
  id: number; title: string; company: string; location: string; sector: string; posted: string; expire: string
  mail: string; link: string; clickCount: number | null; description: string; requirements: string
}
export type Decision = {
  kind: "channel" | "duplicate" | "closing" | "quiet" | "incomplete"
  id: number; title: string; company: string; label: string; advice: string; action: string; urgent: boolean
}

const DAY = 86_400_000

/** Une seule décision par offre : la plus urgente. */
export function offerDecisions(offers: DecisionOffer[], now = Date.now()): Decision[] {
  const open = offers.filter((o) => Date.parse(o.expire) >= now)
  const out: (Decision & { rank: number })[] = []
  for (const o of open) {
    const left = Math.ceil((Date.parse(o.expire) - now) / DAY)
    const age = Math.floor((now - Date.parse(o.posted)) / DAY)
    const clicks = o.clickCount ?? 0
    const base = { id: o.id, title: o.title, company: o.company }
    const older = open.find((x) => x.id < o.id && isDuplicate(x, o))
    const gaps = [
      !o.location?.trim() && "ville",
      (!o.requirements?.trim() || o.requirements.trim() === "[]") && "profil",
      (o.description ?? "").trim().length < 200 && "missions détaillées",
    ].filter(Boolean)

    if (!o.mail?.trim() && !o.link?.trim())
      out.push({ ...base, rank: 0, kind: "channel", urgent: true, label: "Sans candidature", advice: "Aucun e-mail ni lien : personne ne peut postuler.", action: "Compléter" })
    else if (older)
      out.push({ ...base, rank: 1, kind: "duplicate", urgent: true, label: "Doublon", advice: "Même poste et même entreprise qu'une autre offre ouverte.", action: "Comparer" })
    else if (left <= 3)
      out.push({ ...base, rank: 2, kind: "closing", urgent: left <= 1, label: left <= 1 ? "Clôture imminente" : `Clôture dans ${left} j`, advice: `${clicks} clic${clicks > 1 ? "s" : ""} « Postuler ». Ne prolongez que si l'employeur a reporté la date.`, action: "Voir" })
    else if (age >= 7 && clicks === 0)
      out.push({ ...base, rank: 3, kind: "quiet", urgent: false, label: "Aucun clic", advice: `En ligne depuis ${age} jours : revoyez l'intitulé ou partagez-la.`, action: "Revoir" })
    else if (gaps.length)
      out.push({ ...base, rank: 4, kind: "incomplete", urgent: false, label: "Incomplète", advice: `À ajouter si l'employeur l'a communiqué : ${gaps.join(", ")}.`, action: "Compléter" })
  }
  return out.sort((a, b) => a.rank - b.rank).map(({ rank: _rank, ...d }) => d)
}

/** Clics moyens par offre et par secteur ; il faut au moins deux offres pour comparer. */
export function sectorYield(offers: DecisionOffer[]) {
  const map = new Map<string, { count: number; clicks: number }>()
  for (const o of offers) {
    const s = map.get(o.sector) ?? { count: 0, clicks: 0 }
    map.set(o.sector, { count: s.count + 1, clicks: s.clicks + (o.clickCount ?? 0) })
  }
  return [...map]
    .filter(([, s]) => s.count >= 2 && s.clicks > 0)
    .map(([sector, s]) => ({ sector, count: s.count, average: s.clicks / s.count }))
    .sort((a, b) => b.average - a.average)
}
