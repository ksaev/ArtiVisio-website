// Annonce collée par un recruteur → champs du formulaire public (/add-offres).
// Même lecture que l'administration. Chaque champ rempli dit d'où il vient : lu dans le texte, déduit ou proposé.
import countries from "@/data/countries_full.json"
import { extractOffer, norm } from "./offer-extract"

export const UNKNOWN_CHOICE = "Non précisé"
export const TYPES_CONTRAT = ["CDI", "CDD", "CDDI", "Stage", "Freelance", "Consultant", "Volontariat", UNKNOWN_CHOICE]
export const DOMAINES = [
  "Technologie & Informatique", "Finance & Comptabilité", "Marketing & Communication", "Stratégie & Management", "Ressources humaines",
  "Juridique & Droit", "Santé & Médical", "Industrie & Production", "BTP & Construction", "Énergie & Environnement", "Transport & Logistique",
  "Commerce & Vente", "Éducation & Formation", "Art, Design & Médias", "Tourisme & Hôtellerie", "Agriculture & Agroalimentaire",
  "Fonction publique & Administration", "Humanitaire & Développement", "Sécurité & Services",
]
export const TYPES_POSTE = ["C-Level", "VP", "Directeur", "Responsable", "Cadre", "Technicien", "Employé", "Stagiaire"]
export const NIVEAUX = ["Junior", "Intermédiaire", "Senior", "Manager", "Directeur", "Exécutif", UNKNOWN_CHOICE]
export const EXPERIENCES = ["0-1 an", "2-3 ans", "4-5 ans", "6-10 ans", "Plus de 10 ans", UNKNOWN_CHOICE]
export const ETUDES = ["Aucun diplôme requis", "BEPC", "CAP/BEP", "Bac", "Bac +2 (BTS, DUT)", "Bac +3 (Licence, Bachelor)", "Bac +4", "Bac +5 (Master, Ingénieur)", "Doctorat", UNKNOWN_CHOICE]

export type PublicOffer = {
  titre: string; entreprise: string; localisation: string; typeContrat: string; typePoste: string; domaine: string; niveau: string
  description: string; profil: string; salaire: string; anneesExperience: string; niveauEtudes: string
  /** E-mail, lien ou numéro où envoyer les candidatures. */
  candidature: string
  dateLimite: string
}
export type PublicContact = { noms: string; mailpro: string; numero: string }
/** « lu » : écrit dans l'annonce ; « deduit » : conclu d'un indice ; « propose » : suggestion à valider. */
export type Origin = { kind: "lu" | "deduit" | "propose"; why: string }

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
    "Sécurité & Services": "security luxury",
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

function position(title: string, contract: string): [value: string, why: string] {
  const t = norm(title)
  if (contract === "Stage" || /stagiaire|\bstage\b|intern\b/.test(t)) return ["Stagiaire", "C'est un stage."]
  const why = `D'après l'intitulé « ${title} ».`
  if (/directeur general|directrice generale|\b(ceo|cfo|cto|coo|pdg|dg)\b/.test(t)) return ["C-Level", why]
  if (/^(directeur|directrice|director)|directeur·/.test(t)) return ["Directeur", why]
  if (/^(responsable|chef|manager|coordin|coordon|superviseur|gerant|head of)|\bmanager\b/.test(t) && !/community|account/.test(t)) return ["Responsable", why]
  if (/^(technicien|electricien|mecanicien|frigoriste|plombier|soudeur|topographe|electromecanicien|menuisier|macon)/.test(t)) return ["Technicien", why]
  if (/^(ingenieur|cadre|juriste|auditeur|controleur de gestion|consultant|medecin|pharmacien|analyste|business analyst|charge[^ ]* (de projet|d'affaires|d'etudes)|developpeur|architecte|conducteur de travaux)/.test(t)) return ["Cadre", why]
  return [t ? "Employé" : "", why]
}

/** Métier absent des secteurs du site : domaine déduit de l'intitulé, sinon des tâches les plus citées. */
const TITLE_DOMAINS: [string, RegExp][] = [
  ["Sécurité & Services", /gardien|vigile|securite|nounou|nourrice|menage|menagere|entretien|nettoyage|coiffeu|estheti|manucur|gouvernante|concierge|baby|pressing|couturi/],
  ["Santé & Médical", /sante|infirm|soignant|medical|laborantin/],
  ["Finance & Comptabilité", /finance|financ|compta|caisse centrale|fiscal|treasury/],
  ["Commerce & Vente", /commerc|vend|vente|caissi|boutique|magasin|client|sales/],
  ["Transport & Logistique", /chauffeur|livreur|conducteur|operations manager|coursier|logisti/],
  ["Fonction publique & Administration", /secretaire|assistant|administrat|bureautique|saisie|receptionn/],
]
const TASK_DOMAINS: [string, RegExp][] = [
  ["Commerce & Vente", /\b(?:client\w*|vente\w*|vendre|stocks?|marchandises?|caisse|commandes?|livraisons?)\b/g],
  ["Finance & Comptabilité", /\b(?:factur\w*|comptab\w*|bancaires?|rapports? financiers?|declarations?|tresorerie)\b/g],
  ["Fonction publique & Administration", /\b(?:courriers?|dossiers?|archives?|secretariat|appels|agenda|classe(?:r|ment))\b/g],
  ["Tourisme & Hôtellerie", /\b(?:cuisine|plats|chambres?|restaurant|service en salle)\b/g],
  ["Transport & Logistique", /\b(?:vehicules?|chargement|entrepot|itineraires?)\b/g],
]
function guessDomain(title: string, missions: string): [string, string] | null {
  const t = norm(title)
  const byTitle = TITLE_DOMAINS.find(([, re]) => re.test(t))
  if (byTitle) return [byTitle[0], `D'après l'intitulé « ${title} ».`]
  const m = norm(missions)
  const best = TASK_DOMAINS.map(([d, re]) => [d, m.match(re) ?? []] as const).sort((a, b) => b[1].length - a[1].length)[0]
  return best[1].length >= 2 ? [best[0], `D'après les tâches citées : ${[...new Set(best[1])].slice(0, 3).join(", ")}.`] : null
}

/** Numéro donné pour être contacté. Un numéro masqué ou un montant n'en est pas un. */
export function findPhone(raw: string): string {
  for (const line of raw.split(/\n|(?<=[.!?])\s/)) {
    const m = /(?:\+|00)?\d(?:[\s.\-()]?\d){7,14}/.exec(line)
    if (!m || /fcfa|\bf\b|cfa|euros?/i.test(line.slice(m.index + m[0].length, m.index + m[0].length + 8))) continue
    if (/^(?:19|20)\d\d|\d{2}[.\-]\d{2}[.\-]20\d\d/.test(m[0])) continue
    if (/tel|appel|whats|contact|numero|infoline|joindre|joignez|☎|📞|📲|\bau\s*$|:\s*$/i.test(norm(line.slice(0, m.index)) + line.slice(0, m.index).slice(-3)) || line.trim() === m[0]) return m[0].trim()
  }
  return ""
}

const COUNTRY = new Map((countries as { id: string; label: string }[]).map((c) => [c.id, c.label]))
const short = (s: string) => (s.length > 110 ? `${s.slice(0, 107).trimEnd()}…` : s)

export type PublicReading = {
  values: Partial<PublicOffer>
  origins: Partial<Record<keyof PublicOffer, Origin>>
  contact: Partial<PublicContact>
  notes: string[]
}

export function readForPublicForm(raw: string, now = new Date()): PublicReading {
  const { fields, notes } = extractOffer(raw, now)
  const values: Partial<PublicOffer> = {}
  const origins: PublicReading["origins"] = {}
  const set = (k: keyof PublicOffer, value: string, kind: Origin["kind"], why: string) => {
    if (!value) return
    values[k] = value
    origins[k] = { kind, why: short(why) }
  }
  const v = (k: keyof typeof fields) => fields[k]?.value ?? ""
  const from = (k: keyof PublicOffer, f: keyof typeof fields, value = v(f)) => set(k, value, fields[f]?.confidence === "guess" ? "deduit" : "lu", fields[f]?.source ?? "")

  from("titre", "title")
  from("entreprise", "company")
  const country = COUNTRY.get(v("countryId")) ?? ""
  if (v("location")) from("localisation", "location", country && v("countryId") !== "intl" && !norm(v("location")).includes(norm(country)) ? `${v("location")}, ${country}` : v("location"))
  else if (country) set("localisation", country, "deduit", fields.countryId?.source ?? "")
  from("description", "description")
  from("profil", "requirements")
  from("salaire", "salary", v("salary").slice(0, 120))

  if (v("type")) from("typeContrat", "type")
  else if (values.titre) set("typeContrat", UNKNOWN_CHOICE, "deduit", "L'annonce ne dit pas quel contrat est proposé.")

  const [post, postWhy] = position(v("title"), v("type"))
  set("typePoste", post, "deduit", postWhy)

  const known = DOMAINS[v("sector")]
  const guess = known ? null : guessDomain(v("title"), v("description"))
  if (known) set("domaine", known, "deduit", "D'après le métier et l'activité décrits.")
  else if (guess) set("domaine", guess[0], "deduit", guess[1])

  const text = v("requirements") || raw
  const years = minimumYears(text)
  const studies = studiesOption(text)
  if (values.titre || values.profil) {
    if (years !== null) set("anneesExperience", yearsOption(years), "lu", "Expérience minimale demandée dans l'annonce.")
    else set("anneesExperience", UNKNOWN_CHOICE, "deduit", "L'annonce ne parle pas d'expérience.")
    if (studies) set("niveauEtudes", studies, "lu", "Niveau le plus bas accepté par l'annonce.")
    else set("niveauEtudes", UNKNOWN_CHOICE, "deduit", "L'annonce ne parle pas de diplôme.")
    const byPost: Record<string, string> = { "C-Level": "Exécutif", Directeur: "Directeur", Responsable: "Manager", Stagiaire: "Junior" }
    if (byPost[post]) set("niveau", byPost[post], "deduit", postWhy)
    else if (years !== null) set("niveau", years < 2 ? "Junior" : years < 6 ? "Intermédiaire" : "Senior", "deduit", "D'après l'expérience demandée.")
    else set("niveau", UNKNOWN_CHOICE, "deduit", "Ni l'intitulé ni l'expérience ne permettent de le dire.")
  }

  const today = now.toISOString().slice(0, 10)
  if (v("expire") >= today) from("dateLimite", "expire")
  else if (values.titre) set("dateLimite", new Date(now.getTime() + 30 * 86_400_000).toISOString().slice(0, 10), "propose", v("expire") ? "La date de l'annonce est passée : nous proposons 30 jours." : "Aucune date dans l'annonce : nous proposons 30 jours.")

  const phone = findPhone(raw)
  if (v("mail")) from("candidature", "mail")
  else if (v("link") && !/wa\.me/.test(v("link"))) from("candidature", "link")
  else if (phone) set("candidature", phone, "lu", "Numéro donné dans l'annonce.")
  else {
    const place = raw.split(/\n|(?<=[.!?])\s/).find((l) => /^(?:se presenter|depot des|a deposer|passez|venez|deposer)\b/.test(norm(l)) && l.length <= 200)
    if (place) set("candidature", place.trim(), "lu", "Candidature sur place.")
  }

  const contact: PublicReading["contact"] = {}
  if (v("mail")) contact.mailpro = v("mail")
  if (phone) contact.numero = phone
  const who = /(?:appel(?:ez|er)|contact(?:ez|er)|joindre|[ée]cri(?:vez|re) [àa]|demandez)\s+((?:M\.|Mr|Mme|Mlle|Monsieur|Madame)?\s?\p{Lu}[\p{L}'-]+(?:\s+\p{Lu}[\p{L}'-]+)?)\s+(?:au|sur|par)\b/u.exec(raw)?.[1] ?? /(?:^|[.\n]\s*)((?:Mme|M\.|Mr|Mlle)\s\p{Lu}[\p{L}'-]+(?:\s+\p{Lu}[\p{L}'-]+)?)\s*,/u.exec(raw)?.[1]
  if (who) contact.noms = who.trim()
  return { values, origins, contact, notes: notes.filter((n) => !/^Aucun e-mail ni site/.test(n)) }
}

/** Où envoyer les candidatures : e-mail, lien ou téléphone, quel que soit ce qui est saisi. */
export function readChannel(value: string): { mail: string; lien: string; tel: string; surPlace: string } {
  const s = value.trim()
  const mail = /[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}/.exec(s)?.[0] ?? ""
  const link = mail ? "" : (/https?:\/\/\S+/i.exec(s)?.[0] ?? (/^(?:www\.)?[\w-]+(?:\.[\w-]+)+(?:\/\S*)?$/i.test(s) && /[a-z]{2,}(?:\/|$)/i.test(s) ? `https://${s}` : ""))
  const tel = !mail && !link && !/[a-z]{4}/i.test(s.replace(/whats?app|tel|telephone|t[ée]l[ée]phone|appel(?:er|ez)?|mobile/gi, "")) && s.replace(/\D/g, "").length >= 8 ? s : ""
  return { mail, lien: link, tel, surPlace: mail || link || tel ? "" : s }
}
