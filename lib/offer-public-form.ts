// Annonce collée par un recruteur → champs du formulaire public « Publiez vos offres » (/add-offres).
// Même lecture que l'administration ; une liste reste vide si le texte ne permet pas de choisir.
import { extractOffer, norm } from "./offer-extract"

export type PublicOffer = {
  titre: string; entreprise: string; localisation: string; typePoste: string; domaine: string; niveau: string
  description: string; salaire: string; anneesExperience: string; niveauEtudes: string; mail: string; dateLimite: string
}

const DOMAINS: Record<string, string> = Object.fromEntries(
  Object.entries({
    "Technologie & Informatique": "information_technology software data cybersecurity telecommunications digital",
    "Finance & Comptabilité": "accounting finance banking insurance",
    "Marketing & Communication": "marketing communication events",
    "Stratégie & Management": "consulting",
    "Ressources humaines": "human_resources",
    "Juridique & Droit": "legal",
    "Santé & Médical": "healthcare pharmaceutical",
    "Industrie & Production": "industry hardware automotive engineering mining",
    "BTP & Construction": "construction architecture real_estate",
    "Énergie & Environnement": "energy renewable environment",
    "Transport & Logistique": "logistics supply_chain transport import_export",
    "Commerce & Vente": "commerce sales customer_service",
    "Éducation & Formation": "education training",
    "Art, Design & Médias": "arts design media",
    "Tourisme & Hôtellerie": "hospitality tourism",
    "Agriculture & Agroalimentaire": "agriculture",
    "Fonction publique & Administration": "government administration",
    "Humanitaire & Développement": "ngo",
  }).flatMap(([label, ids]) => ids.split(" ").map((id) => [id, label])),
)

const WORDS: Record<string, number> = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, douze: 12, quinze: 15 }

/** Expérience minimale demandée, en années. null si le texte n'en parle pas. */
export function minimumYears(text: string): number | null {
  const found: number[] = []
  for (const l of norm(text).split(/\n|(?<=[.;])\s/)) {
    if (!/experience|\bans de pratique/.test(l)) continue
    const m = /(\d+|un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|douze|quinze)\s*(?:\(\d+\)\s*)?\+?\s*(?:(?:a|-|–|ou|to)\s*\d+\s*)?(ans?|annees?|mois|years?|months?)\b/.exec(l)
    if (m) found.push((WORDS[m[1]] ?? +m[1]) / (/^mo/.test(m[2]) ? 12 : 1))
  }
  if (found.length) return found[0]
  return /debutants? (?:\S+ )*(?:accept|admis|bienvenu)|ouvert aux debutants|sans experience|aucune experience/.test(norm(text)) ? 0 : null
}
const yearsOption = (y: number) => (y < 2 ? "0-1 an" : y < 4 ? "2-3 ans" : y < 6 ? "4-5 ans" : y <= 10 ? "6-10 ans" : "Plus de 10 ans")

const STUDIES: [string, RegExp][] = [
  ["Aucun diplôme requis", /(aucun|sans|pas besoin de|pas de) diplome/],
  ["BEPC", /\bbepc\b/],
  ["CAP/BEP", /\b(cap|bep)\b/],
  ["Bac", /\bbac(calaureat)?\b(?! ?\+)/],
  ["Bac +2 (BTS, DUT)", /\bbac ?\+ ?2|\bbts\b|\bdut\b|\bdeug\b/],
  ["Bac +3 (Licence, Bachelor)", /\bbac ?\+ ?3|\blicence (?!de conduire)|\blicence\b$|\bbachelor/],
  ["Bac +4", /\bbac ?\+ ?4|\bmaitrise universitaire|master 1/],
  ["Bac +5 (Master, Ingénieur)", /\bbac ?\+ ?5|\bmaster\b(?! 1)|diplome d'ingenieur|\bmba\b/],
  ["Doctorat", /\bdoctorat|\bphd\b/],
]
/** Le niveau le plus bas accepté par l'annonce. */
export const studiesOption = (text: string) => {
  const lines = norm(text).split("\n")
  return STUDIES.find(([, re]) => lines.some((l) => re.test(l)))?.[0] ?? ""
}

function position(title: string, contract: string) {
  const t = norm(title)
  if (contract === "Stage" || /stagiaire|\bstage\b|intern\b/.test(t)) return "Stagiaire"
  if (/directeur general|directrice generale|\b(ceo|cfo|cto|coo|pdg|dg)\b/.test(t)) return "C-Level"
  if (/^(directeur|directrice|director)|directeur·/.test(t)) return "Directeur"
  if (/^(responsable|chef|manager|coordin|coordon|superviseur|gerant|head of)|\bmanager\b/.test(t) && !/community|account/.test(t)) return "Responsable"
  if (/^(technicien|electricien|mecanicien|frigoriste|plombier|soudeur|topographe|electromecanicien|menuisier|macon)/.test(t)) return "Technicien"
  if (/^(ingenieur|cadre|juriste|auditeur|controleur de gestion|consultant|medecin|pharmacien|analyste|business analyst|charge[^ ]* (de projet|d'affaires|d'etudes)|developpeur|architecte|conducteur)/.test(t)) return "Cadre"
  return t ? "Employé" : ""
}

export function readForPublicForm(raw: string, now = new Date()): { values: Partial<PublicOffer>; notes: string[] } {
  const { fields, notes } = extractOffer(raw, now)
  const v = (k: keyof typeof fields) => fields[k]?.value ?? ""
  const profile = v("requirements")
  const years = minimumYears(profile || raw)
  const typePoste = position(v("title"), v("type"))
  const niveau =
    typePoste === "C-Level" ? "Exécutif" : typePoste === "Directeur" ? "Directeur" : typePoste === "Responsable" ? "Manager"
    : typePoste === "Stagiaire" ? "Junior" : years === null ? "" : years < 2 ? "Junior" : years < 6 ? "Intermédiaire" : "Senior"
  const facts = v("type") && !norm(v("description")).includes(norm(v("type"))) ? `Type de contrat : ${v("type")}` : ""
  const list = profile.split("\n").filter(Boolean).map((l) => `• ${l}`).join("\n")
  const link = v("link") && !v("description").includes(v("link")) ? `Lien pour postuler : ${v("link")}` : ""
  const all: PublicOffer = {
    titre: v("title"), entreprise: v("company"), localisation: v("location"), typePoste, niveau,
    domaine: DOMAINS[v("sector")] ?? "",
    description: [v("description"), list && `Profil recherché :\n${list}`, facts, link].filter(Boolean).join("\n\n"),
    salaire: v("salary").slice(0, 120), anneesExperience: years === null ? "" : yearsOption(years), niveauEtudes: studiesOption(profile || raw),
    mail: v("mail"), dateLimite: v("expire") >= now.toISOString().slice(0, 10) ? v("expire") : "",
  }
  return { values: Object.fromEntries(Object.entries(all).filter(([, x]) => x)) as Partial<PublicOffer>, notes }
}
