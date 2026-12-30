// Contrôle d'une offre avant publication : ce qui bloque, ce qui présente un risque, ce qui peut être amélioré.
// Chaque point est justifié en clair ; la décision reste à l'administrateur.
import { weeklyHours } from "./offer-prose"
import { FREE_MAIL, norm, type OfferField } from "./offer-extract"

export type ReviewLevel = "block" | "risk" | "improve"
export type ReviewItem = { code: string; level: ReviewLevel; text: string; field?: OfferField; href?: string }
export type Verdict = "blocked" | "check" | "ready"
export type Review = { verdict: Verdict; items: ReviewItem[] }

export type ReviewValues = Record<OfferField, string>
export type ExistingOffer = { id: number; title: string; company: string; expire: string }

const MONEY = [
  /frais (de |d')?(dossier|inscription|candidature|recrutement|formation|traitement|visite|badge|tenue)/,
  /(payer|verser|regler|transferer|deposer) (une somme|un montant|des frais|la somme|le montant|une caution|\d)/,
  /(caution|contribution|participation) (obligatoire|financiere|de \d)/,
  /formation (obligatoire et )?payante/,
]
const NEGATED = /\b(aucun|aucune|sans|gratuit|gratuite|jamais|ne (demande|exige|percoi)|n'est (exige|demande|percu)|pas de|no fees?)\b/
const SENSITIVE = /(numero de carte|code (secret|pin)|mot de passe|releve bancaire|photo (en pied|en maillot|du corps|entiere|integrale|de plain[- ]pied|corps entier))/
const IDENTITY = /\b(cni|carte (nationale )?d'identite|passeport|extrait (d'acte )?de naissance|acte de naissance|piece d'identite)\b/
const NO_PROMISE = /\b(sans|ni|aucuns?|pas de|non)\b[^.]{0,40}revenus? (garantis?|fixes?)/
const TOO_GOOD = /(gagnez jusqu'a|revenus? garantis?|argent facile|sans (diplome|experience) .{0,30}(gagn|salaire)|embauche immediate sans entretien)/
const CRITERIA = /(de sexe (masculin|feminin)|sexe ?: ?(masculin|feminin|homme|femme)|jeunes? (femmes?|filles?|hommes?)|hommes? uniquement|femmes? uniquement|celibataire|bonne presentation physique|agee?s? de (moins|plus|\d)|age (maximum|limite)|moins de \d\d ans|\d\d ans (maximum|au plus))/
const SHORT_LINK = /^https?:\/\/(www\.)?(bit\.ly|tinyurl\.com|t\.co|goo\.gl|cutt\.ly|rb\.gy|is\.gd|shorturl\.at|lnkd\.in)\//i
const CHAT_LINK = /^https?:\/\/(wa\.me|api\.whatsapp\.com|chat\.whatsapp\.com|t\.me|m\.me)\//i

const key = (s: string) =>
  norm(s).replace(/\((h ?\/ ?f|f ?\/ ?h|e|ne|se|trice)\)|\bh ?\/ ?f\b|·\w+/g, "").replace(/[^a-z0-9]/g, "")

/** Même poste dans la même entreprise. */
export const isDuplicate = (a: { title: string; company: string }, b: { title: string; company: string }) =>
  key(a.title).length > 3 && key(a.title) === key(b.title) && (key(a.company) === key(b.company) || (key(a.company).length > 3 && key(b.company).includes(key(a.company))) || (key(b.company).length > 3 && key(a.company).includes(key(b.company))))

export function reviewOffer(v: ReviewValues, opts: { mode: "create" | "edit"; id?: number; existing?: ExistingOffer[]; now?: Date }): Review {
  const now = opts.now ?? new Date()
  const today = now.toISOString().slice(0, 10)
  const items: ReviewItem[] = []
  const add = (level: ReviewLevel, code: string, text: string, field?: OfferField, href?: string) => items.push({ level, code, text, field, href })

  /* Ce qui empêche la publication (mêmes règles que le serveur). */
  if (!v.title.trim()) add("block", "title", "Intitulé du poste manquant", "title")
  if (!v.company.trim()) add("block", "company", "Entreprise manquante", "company")
  if (!v.sector) add("block", "sector", "Secteur à choisir", "sector")
  if (!v.countryId) add("block", "country", "Pays à choisir", "countryId")
  if (!v.expire) add("block", "expire", "Date limite manquante", "expire")
  else if (opts.mode === "create" && v.expire < today) add("block", "expired", "Date limite déjà passée", "expire")
  if (!v.description.trim()) add("block", "description", "Description manquante", "description")
  if (!v.mail.trim() && !v.link.trim()) add("block", "channel", "Aucun moyen de postuler : e-mail ou lien", "mail")
  if (v.mail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.mail.trim())) add("block", "mail", "Adresse e-mail invalide", "mail")
  if (v.link.trim() && !/^https?:\/\/\S+$/i.test(v.link.trim())) add("block", "link", "Le lien doit commencer par https://", "link")

  /* Risques pour les candidats ou pour le site. */
  const lines = `${v.title}\n${v.description}\n${v.requirements}\n${v.salary}`.split(/\n|(?<=[.!?])\s/).map(norm)
  if (lines.some((l) => MONEY.some((re) => re.test(l)) && !NEGATED.test(l))) add("risk", "money", "Le texte semble demander de l'argent au candidat : signe fréquent d'arnaque", "description")
  if (lines.some((l) => SENSITIVE.test(l))) add("risk", "sensitive", "Données sensibles demandées au candidat", "description")
  if (lines.some((l) => TOO_GOOD.test(l) && !NO_PROMISE.test(l))) add("risk", "promise", "Promesse de gain ou d'embauche peu crédible", "description")
  // Pièces d'identité dès la candidature : utiles à l'embauche seulement, risque d'usurpation si l'annonce est fausse.
  if (lines.some((l) => IDENTITY.test(l) && !/titulaire|etre muni|se presenter/.test(l))) add("risk", "identity", "Pièces d'identité demandées dès la candidature : à réserver aux candidats retenus", "description")
  const hours = v.description.split(/\n|(?<=[.!?])\s/).map(weeklyHours).find((h) => h !== null)
  if (hours && hours > 48) add("risk", "hours", `Horaires annoncés d'environ ${String(hours).replace(".", ",")} h par semaine, pauses comprises : à vérifier avec l'employeur`, "description")
  const criteria = lines.map((l) => CRITERIA.exec(l)?.[0]).find(Boolean)
  if (criteria) add("risk", "criteria", `Critère d'âge, de sexe ou de situation (« ${criteria} ») : potentiellement discriminatoire`, "requirements")
  if (SHORT_LINK.test(v.link)) add("risk", "short", "Lien raccourci : ouvrez-le et remplacez-le par l'adresse finale", "link")
  if (CHAT_LINK.test(v.link) && !v.mail.trim()) add("risk", "chat", "Candidature uniquement par messagerie : vérifiez l'employeur", "link")
  if (FREE_MAIL.test(v.mail.split("@")[1] ?? "")) add("risk", "webmail", "Adresse de messagerie gratuite : vérifiez qu'elle appartient bien à l'employeur", "mail")
  const twin = (opts.existing ?? []).find((o) => o.id !== opts.id && o.expire.slice(0, 10) >= today && isDuplicate(o, v))
  if (twin) add("risk", "duplicate", `Une offre ouverte existe déjà pour ce poste chez ${twin.company}`, "title", `/admin/dashboard/offres/${twin.id}`)

  /* Ce qui rendrait l'offre plus utile. */
  const days = v.expire ? Math.round((Date.parse(v.expire) - Date.parse(today)) / 86_400_000) : null
  if (days !== null && days >= 0 && days <= 2) add("improve", "soon", days === 0 ? "Clôture aujourd'hui : très peu de temps pour postuler" : `Clôture dans ${days} jour${days > 1 ? "s" : ""} : très peu de temps pour postuler`, "expire")
  if (days !== null && days > 120) add("improve", "far", "Date limite dans plus de 4 mois : vérifiez l'année", "expire")
  if (!v.location.trim()) add("improve", "location", "Ville non précisée", "location")
  if (!v.type) add("improve", "type", "Type de contrat non précisé", "type")
  if (!v.requirements.trim()) add("improve", "requirements", "Profil recherché non précisé", "requirements")
  if (v.description.trim() && v.description.trim().length < 200) add("improve", "short-description", "Description courte : ajoutez les missions si vous les avez", "description")
  if (/commissions? (uniquement|seulement|only)|(uniquement|exclusivement) (a la|en) commission/.test(lines.join("\n")) && !/commission/i.test(v.salary)) add("improve", "commission", "Payé uniquement à la commission : indiquez-le dans la rémunération", "salary")
  if (v.title.length > 90) add("improve", "long-title", "Intitulé long : gardez le nom du poste", "title")

  const verdict: Verdict = items.some((i) => i.level === "block") ? "blocked" : items.some((i) => i.level === "risk") ? "check" : "ready"
  return { verdict, items }
}
