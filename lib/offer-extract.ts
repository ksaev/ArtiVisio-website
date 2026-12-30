// Analyse d'une annonce collée (WhatsApp, LinkedIn, e-mail, PDF…) → champs du formulaire.
//
// Règles :
// - rien n'est inventé : un champ absent du texte reste vide ;
// - chaque valeur porte un niveau de confiance et l'extrait du texte dont elle vient ;
// - aucune ligne n'est perdue : ce qui n'est pas reconnu reste dans la description.
//
// Fonction pure, sans réseau : elle s'exécute dans le navigateur dès le collage. L'analyse IA
// (lib/offer-ai.ts) vient ensuite compléter, jamais contredire ce qui est écrit noir sur blanc.
import countries from "../data/countries_full.json"
import sectors from "../data/sectors.json"
import { AFRICAN_CITIES, COUNTRY_ALIASES, PHONE_PREFIXES, SECTOR_KEYWORDS, SECTOR_LABEL_HINTS } from "./offer-lexicon"

export type OfferField =
  | "title" | "company" | "location" | "countryId" | "salary" | "type"
  | "sector" | "expire" | "mail" | "link" | "description" | "requirements"

/** sure : écrit explicitement ; probable : reconnu par le contexte ; guess : déduit, à vérifier. */
export type Confidence = "sure" | "probable" | "guess"
export type Found = { value: string; confidence: Confidence; source: string; by?: "ia"; alt?: string }
export type Extraction = { fields: Partial<Record<OfferField, Found>>; notes: string[] }

/* ─────────────────────────── Texte ─────────────────────────── */

/** Minuscules, sans accents, apostrophes et espaces unifiés. */
export const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[’‘`´]/g, "'")
    .replace(/œ/gi, "oe")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()

/** Texte copié-collé remis à plat : gras « Unicode », caractères invisibles, mise en forme WhatsApp. */
export function cleanPaste(raw: string) {
  return raw
    .replace(/\r\n?/g, "\n")
    // Lettres stylisées (𝗥𝗲𝗰𝗿𝘂𝘁𝗲𝗺𝗲𝗻𝘁) → lettres ordinaires, sans toucher au reste du texte.
    .replace(/[\u{1D400}-\u{1D7FF}\uFF01-\uFF5E]+/gu, (m) => m.normalize("NFKC"))
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060\uFEFF\u00AD]/g, "")
    .replace(/[\u00A0\u202F\u2007\u2009\t]/g, " ")
    .replace(/(^|[\s(])[*_~]{1,2}(?=\S)([^*_~\n]+?)[*_~]{1,2}(?=$|[\s).,:;!?])/gm, "$1$2")
    .replace(/^#{1,4}\s+/gm, "")
    .replace(/ {2,}/g, " ")
    .split("\n")
    .map((l) => l.trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
}

const DECOR = /^(?:[\p{Extended_Pictographic}\p{Emoji_Modifier}\uFE0F\u20E3\u200D]|[•▪▫◦●○■□◆◇►▶➤➢➔→✓✔✅★☆–—*·‣⁃-]|\s)+/u
const BULLET = /^\s*(?:[•▪▫◦●○■□◆◇►▶➤➢➔→✓✔✅‣⁃*·]|[-–—](?=\s?\S)|\d{1,2}[.)]\s|[a-z]\)\s)/iu

type Line = { raw: string; text: string; n: string; bullet: boolean }
const toLine = (raw: string): Line => {
  const text = raw.replace(DECOR, "").replace(/\s*[\p{Extended_Pictographic}\uFE0F]+\s*$/u, "").trim()
  return { raw, text, n: norm(text), bullet: BULLET.test(raw) }
}

const cut = (s: string, max = 140) => (s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s)
const trimValue = (s: string) => s.replace(DECOR, "").replace(/^[\s:–—-]+|[\s,;:–—-]+$/g, "").trim()

/* ─────────────────────────── Étiquettes « Champ : valeur » ─────────────────────────── */

type LabelKey = "title" | "company" | "location" | "country" | "type" | "salary" | "sector" | "expire" | "mail" | "link" | "start" | "published"

const LABELS: [LabelKey, RegExp][] = [
  ["published", /^(date de (publication|parution|mise en ligne)|publiee? le|posted( on)?)$/],
  ["start", /^((date de |date d')?(prise de (poste|fonction|service)|debut|demarrage|embauche)( du contrat| souhaitee?| prevue?)?|disponibilite|start(ing)? date)$/],
  ["expire", /^((date|delai) (limite|de cloture|butoir|d'expiration|de fin)( (de|du|des|pour)( la| les| le)? .{3,40})?|date limite|cloture( des (candidatures|depots))?|delai( de (candidature|rigueur|depot))?|dernier delai|deadline|closing date|application deadline|apply (by|before)|avant le|au plus tard( le)?|limite de candidature|valable jusqu'au|expire le)$/],
  ["title", /^((intitule|titre|nom|denomination)( exact)?( du| de l'| de la)? ?(poste|offre|emploi|fonction|mission)?|poste(\(s\)|s)?( a pourvoir| recherche| propose| ouvert| vacant)?(\(?s?\)?)?|fonction|profil recherche au poste de|recrutement( pour le)? poste( de)?|recrutement|offre d'emploi|offre de (stage|recrutement)|avis de (recrutement|vacance( de poste)?)|appel a candidatures?|job title|position( title)?|job|role|vacancy|metier)$/],
  ["company", /^((nom de )?(l')?(entreprise|societe|employeur|structure|organisation|organisme|institution|compagnie|recruteur|etablissement|association|ong|cabinet)( qui recrute| recruteuse?)?|company( name)?|employer|organi[sz]ation|hiring company)$/],
  ["country", /^(pays|country)$/],
  ["location", /^((lieu|lieux|ville|zone|localite|site|region)( (de|du|d')? ?(travail|poste|affectation|mission|stage|service|emploi|base|exercice|l'emploi|intervention))?(\(s\))?|localisation|localisation du poste|location|duty station|work location|place of work|base a|affectation|lieu et pays)$/],
  ["type", /^((type|nature|forme)( (de|du|d'))? ?(contrat|emploi|engagement|poste)|contrat( propose)?|contract( type)?|employment type|job type|statut( du poste)?|type)$/],
  ["salary", /^((salaire|remuneration|traitement|package|indemnite|gratification|prime|cachet|honoraires)( .{2,40})?|salary( range)?|compensation|pay)$/],
  ["sector", /^((secteur|domaine|branche)( (d'|de l'|de |du )?(activites?|entreprise|intervention|metier))?(\(s\))?|industry|industrie|sector|categorie)$/],
  ["mail", /^((adresse )?(e-?mail|mail|courriel|couriel)( .{2,40})?|email address)$/],
  ["link", /^((lien|url|link)( .{2,40})?|postuler (ici|en ligne|via)( .{0,30})?|apply (here|online|now)|candidature en ligne|formulaire( .{2,30})?)$/],
]

function readLabel(line: Line): { key: LabelKey; value: string } | null {
  const m = /^(.{2,60}?)\s*(?::|=|：)\s*(.*)$/.exec(line.text) ?? /^(.{2,40}?)\s+[–—-]\s+(.+)$/.exec(line.text)
  if (!m) return null
  const label = norm(m[1]).replace(/^(la|le|les|votre|notre) /, "").replace(/\s*\(.*\)$/, "")
  for (const [key, re] of LABELS) if (re.test(label)) return { key, value: trimValue(m[2]) }
  return null
}

/* ─────────────────────────── Sections ─────────────────────────── */

type Section = "intro" | "missions" | "profile" | "apply" | "benefits" | "about"

const SECTIONS: [Section, RegExp][] = [
  ["apply", /^(comment (postuler|candidater)|pour postuler|(modalites|procedure|conditions|depot|dossiers?|pieces|constitution)( .{0,20})?(candidatures?|dossiers?|a fournir)( .{0,30})?|candidatures?|postuler|how to apply|to apply|application( process| procedure)?|interesse(e|s|\(e\)|·e)*|contacts?|pieces a (fournir|joindre))$/],
  ["benefits", /^((les |nos |vos )?avantages( .{0,30})?|(ce que )?nous (vous )?(offrons|proposons)|(ce que )?(l'entreprise|on) (vous )?(offre|propose)|benefits|what we offer|conditions( de travail| proposees| et avantages)?|pourquoi nous rejoindre)$/],
  ["profile", /^((le |votre |notre )?profil( .{0,40})?|(les )?(exigences?|qualifications?|prerequis|pre-requis|competences|aptitudes|qualites|criteres|requirements?|diplomes?)( .{0,40})?|(formation|experience|niveau)( (et|&|\/|d'etudes?|requis|exige|academique).{0,40})?|conditions requises|qui (etes-vous|recherchons-nous)|vous (etes|avez|possedez|justifiez)|(required |key )?(skills|qualifications|education)( .{0,30})?|(your|the|candidate) profile|who you are|what you bring|conditions? (a remplir|d'eligibilite))$/],
  ["missions", /^((les |vos |ses |principales |missions? |les principales )?(missions?|responsabilites?|taches|attributions|activites|roles?)( .{0,40})?|(description|descriptif|resume|objectifs?|contexte|details?)( .{0,30})?|(job |role )?(description|summary|purpose)|(main |key )?(duties|responsibilities|tasks|accountabilities)( .{0,30})?|(ce que vous ferez|what you('ll| will) do)|(postes?|specialites?|profils) (ouverts?|recherche(e|s|es)?|a pourvoir|disponibles?))$/],
  ["about", /^((a propos|qui sommes-nous|presentation)( .{0,60})?|about( .{0,40})?|l'entreprise|the company)$/],
]

/** Un titre de section : seul sur sa ligne, ou suivi de « : » puis d'un contenu. */
function readSection(line: Line): { section: Section; rest: string } | null {
  const whole = line.n.replace(/\s*[:：?!.]+$/, "")
  if (whole.length > 1 && whole.length <= 60) {
    const heading = /[:：?]\s*$/.test(line.text) || line.text.split(/\s+/).length <= 6
    if (heading) for (const [section, re] of SECTIONS) if (re.test(whole)) return { section, rest: "" }
  }
  const m = /^(.{3,45}?)\s*[:：]\s*(\S.*)$/.exec(line.text)
  if (m) {
    const label = norm(m[1])
    for (const [section, re] of SECTIONS) if (re.test(label)) return { section, rest: m[2].trim() }
  }
  return null
}

/* ─────────────────────────── Dates ─────────────────────────── */

const MONTHS: Record<string, number> = {
  janvier: 1, janv: 1, jan: 1, january: 1, fevrier: 2, fevr: 2, fev: 2, february: 2, feb: 2, mars: 3, march: 3, mar: 3,
  avril: 4, avr: 4, april: 4, apr: 4, mai: 5, may: 5, juin: 6, june: 6, jun: 6, juillet: 7, juil: 7, july: 7, jul: 7,
  aout: 8, august: 8, aug: 8, septembre: 9, sept: 9, sep: 9, september: 9, octobre: 10, oct: 10, october: 10,
  novembre: 11, nov: 11, november: 11, decembre: 12, dec: 12, december: 12,
}
const MONTH_RE = Object.keys(MONTHS).sort((a, b) => b.length - a.length).join("|")

type FoundDate = { iso: string; index: number; text: string; yearGiven: boolean }

function isoDate(y: number, m: number, d: number) {
  const date = new Date(Date.UTC(y, m - 1, d))
  if (y < 2000 || y > 2100 || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null
  return date.toISOString().slice(0, 10)
}

/** Année absente : la date la plus proche, en acceptant qu'elle soit passée depuis moins de 60 jours. */
function guessYear(m: number, d: number, now: Date) {
  const y = now.getUTCFullYear()
  const age = (now.getTime() - Date.UTC(y, m - 1, d)) / 86_400_000
  if (age > 60) return y + 1
  if (age < -305) return y - 1
  return y
}

/** Toutes les dates d'un texte normalisé, dans l'ordre. */
export function findDates(n: string, now: Date): FoundDate[] {
  const out: FoundDate[] = []
  const push = (iso: string | null, index: number, text: string, yearGiven: boolean) => {
    if (iso && !out.some((d) => Math.abs(d.index - index) < 4)) out.push({ iso, index, text, yearGiven })
  }
  for (const m of n.matchAll(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/g)) push(isoDate(+m[1], +m[2], +m[3]), m.index!, m[0], true)
  for (const m of n.matchAll(/\b(\d{1,2})\s?[/.-]\s?(\d{1,2})\s?[/.-]\s?(\d{4}|\d{2})\b/g)) {
    push(isoDate(+m[3] < 100 ? 2000 + +m[3] : +m[3], +m[2], +m[1]), m.index!, m[0], true)
  }
  for (const m of n.matchAll(new RegExp(`\\b(\\d{1,2})\\s?(?:er|st|nd|rd|th|e)?(?:\\s+(?:de|of))?[\\s.-]+(${MONTH_RE})\\b\\.?(?:[\\s,.-]+(\\d{4})\\b)?`, "g"))) {
    const mo = MONTHS[m[2]]
    push(isoDate(m[3] ? +m[3] : guessYear(mo, +m[1], now), mo, +m[1]), m.index!, m[0].trim(), !!m[3])
  }
  for (const m of n.matchAll(new RegExp(`\\b(${MONTH_RE})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?!\\s*(?:mois|ans|h\\b))(?:[\\s,]+(\\d{4})\\b)?`, "g"))) {
    // « novembre 2025 » n'est pas un jour : on exige 1 à 2 chiffres isolés.
    const mo = MONTHS[m[1]]
    push(isoDate(m[3] ? +m[3] : guessYear(mo, +m[2], now), mo, +m[2]), m.index!, m[0].trim(), !!m[3])
  }
  for (const m of n.matchAll(/\b(\d{1,2})\/(\d{1,2})\b(?![/\d])/g)) {
    if (+m[2] >= 1 && +m[2] <= 12 && +m[1] > 5) push(isoDate(guessYear(+m[2], +m[1], now), +m[2], +m[1]), m.index!, m[0], false)
  }
  return out.sort((a, b) => a.index - b.index)
}

const DEADLINE = /(limite|deadline|cloture|closing|avant le|avant fin|au plus tard|jusqu'au|jusqu'a|dernier delai|delai|no later than|apply (by|before)|\bby\b|until|expire|envoy|candidat|postul|depot|dossier)/
const NOT_DEADLINE = /(publi|prise de (poste|fonction|service)|debut|demarr|a partir du|a compter du|a pourvoir (le|des|au)|entretien|test (ecrit|de)|session|cree(e|s)? (en|le)|fond(e|ee) (en|le)|\bne\(?e?\)? le|start(ing)? (date|on)|du \d(?!.*\bau\b)|naissance|disponib)/

function findDeadline(lines: Line[], now: Date): Found | null {
  let best: { score: number; found: Found } | null = null
  lines.forEach((line, i) => {
    const dates = findDates(line.n, now)
    dates.forEach((d, k) => {
      const before = line.n.slice(Math.max(0, d.index - 90), d.index)
      const previous = i > 0 && lines[i - 1].text.length < 70 ? lines[i - 1].n : ""
      let score = 0
      if (/(limite|deadline|cloture|closing|avant le|au plus tard|jusqu'au|dernier delai|delai|no later than|apply (by|before)|until|expire)/.test(before)) score += 10
      else if (DEADLINE.test(before)) score += 4
      else if (/(limite|deadline|cloture|closing|dernier delai|delai)/.test(previous)) score += 8
      if (NOT_DEADLINE.test(before) && !/(limite|deadline|cloture|avant le|au plus tard|jusqu'au)/.test(before)) score -= 12
      if (/\bdu\s*$/.test(before) && k + 1 < dates.length) score -= 6 // « du 3 au 14 novembre »
      if (/\bau\s*$/.test(before)) score += 2
      if (score <= -4) return
      const confidence: Confidence = !d.yearGiven ? "guess" : score >= 8 ? "sure" : score >= 4 ? "probable" : "guess"
      if (!best || score > best.score) best = { score, found: { value: d.iso, confidence, source: d.yearGiven ? cut(line.text) : `Année déduite : ${cut(line.text, 110)}` } }
    })
  })
  if (best) return (best as { found: Found }).found
  for (const line of lines) {
    const m = /(?:sous|dans (?:les|un delai de)|d'ici|within)\s+(\d{1,2})\s*(?:jours|days)/.exec(line.n)
    if (m && DEADLINE.test(line.n)) {
      return { value: new Date(now.getTime() + +m[1] * 86_400_000).toISOString().slice(0, 10), confidence: "guess", source: cut(line.text) }
    }
  }
  return null
}

/* ─────────────────────────── Moyens de postuler ─────────────────────────── */

const APPLY = /(candidat|postul|cv\b|envoy|adress|transmett|soumett|dossier|recrut|apply|send|submit|resume|interess|deposer|inscri|formulaire)/
const SOCIAL = /(facebook\.com|instagram\.com|twitter\.com|x\.com|tiktok\.com|youtube\.com|youtu\.be|linkedin\.com\/(company|in|feed|posts)|chat\.whatsapp\.com|whatsapp\.com\/channel|t\.me)/i
const FORMS = /(forms\.gle|docs\.google\.com\/forms|forms\.office\.com|typeform|jotform|tally\.so|airtable|smartrecruiters|workable|greenhouse|lever\.co|oraclecloud|taleo|workday|successfactors|bamboohr|linkedin\.com\/jobs|lnkd\.in|\/(careers?|carrieres?|jobs?|recrutement|recrute|offres?|postuler|apply)\b|^https?:\/\/(careers?|carrieres?|jobs?|recrutement|recrute|emploi|talents?)\.)/i

export const FREE_MAIL = /^(gmail|googlemail|yahoo|ymail|outlook|hotmail|live|msn|icloud|me|aol|gmx|proton|protonmail|yandex|mail|zoho)\./i

function context(lines: Line[], i: number) {
  return [lines[i - 1]?.n ?? "", lines[i].n].join(" ")
}

function findMail(lines: Line[]): { best: Found | null; all: string[] } {
  const all: { value: string; score: number; i: number }[] = []
  lines.forEach((line, i) => {
    const text = line.text
      .replace(/mailto:/gi, "")
      .replace(/\s*[[({]\s*(?:at|arobase|a)\s*[\])}]\s*/gi, "@")
      .replace(/\s*[[({]\s*(?:dot|point)\s*[\])}]\s*/gi, ".")
      .replace(/([a-z0-9._-])\s+@\s*([a-z0-9-])/gi, "$1@$2")
      .replace(/@\s+([a-z0-9-])/gi, "@$1")
      .replace(/(@[a-z0-9-]+)\s*\.\s+(com|ci|sn|fr|net|org|bf|ml|bj|tg|cm)\b/gi, "$1.$2")
    for (const m of text.matchAll(/[A-Z0-9][A-Z0-9._%+-]*@[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?(?:\.[A-Z0-9-]+)*\.[A-Z]{2,24}/gi)) {
      const value = m[0].replace(/\.$/, "")
      const ctx = context(lines, i)
      let score = APPLY.test(ctx) ? 5 : 0
      if (/^(recru|rh|hr|job|jobs|emploi|cv|career|carriere|talent|candidat|drh|drop)|recrut|\brh\b|candidature/i.test(value.split("@")[0])) score += 4
      if (/(copie|\bcc\b|en copie|renseignement|information|support|question)/.test(ctx)) score -= 3
      if (/artivisio\.com$/i.test(value)) score -= 20
      if (!all.some((a) => a.value.toLowerCase() === value.toLowerCase())) all.push({ value, score, i })
    }
  })
  const usable = all.filter((a) => a.score > -10).sort((a, b) => b.score - a.score || a.i - b.i)
  const top = usable[0]
  return {
    all: usable.map((a) => a.value),
    best: top ? { value: top.value, confidence: top.score >= 4 ? "sure" : /(renseignement|information)/.test(lines[top.i].n) ? "guess" : "probable", source: cut(lines[top.i].text) } : null,
  }
}

function findLink(lines: Line[]): Found | null {
  const all: { value: string; score: number; i: number }[] = []
  lines.forEach((line, i) => {
    const re = /\bhttps?:\/\/[^\s<>"'«»]+|(?<![@\w.-])(?:www\.[a-z0-9-]+(?:\.[a-z0-9-]+)+|(?:bit\.ly|forms\.gle|lnkd\.in|tinyurl\.com|cutt\.ly|wa\.me|docs\.google\.com|forms\.office\.com)\/)[^\s<>"'«»]*/gi
    for (const m of line.text.matchAll(re)) {
      let value = m[0].replace(/[.,;:!?…*_]+$/, "")
      if (value.endsWith(")") && !value.includes("(")) value = value.slice(0, -1)
      if (!/^https?:/i.test(value)) value = `https://${value}`
      try {
        const url = new URL(value)
        let score = 0
        const ctx = context(lines, i)
        if (APPLY.test(ctx) || /(lien|link|ici|here|en ligne|online)/.test(ctx)) score += 4
        if (FORMS.test(value)) score += 5
        if (SOCIAL.test(value)) score -= 8
        if (url.pathname === "/" && !url.search && !FORMS.test(value)) score -= /(site|web)/.test(ctx) && !/(postul|candidat|apply)/.test(ctx) ? 6 : 2
        if (/artivisio\.com$/i.test(url.hostname)) score -= 20
        if (!all.some((a) => a.value === value)) all.push({ value, score, i })
      } catch {}
    }
  })
  const top = all.sort((a, b) => b.score - a.score || a.i - b.i)[0]
  if (!top || top.score < 0) return null
  return { value: top.value, confidence: top.score >= 4 ? "sure" : "guess", source: cut(lines[top.i].text) }
}

/** Numéro WhatsApp donné pour postuler → lien wa.me (seulement s'il n'existe aucun autre moyen). */
function findWhatsApp(lines: Line[], countryId: string): Found | null {
  for (let i = 0; i < lines.length; i++) {
    if (!/whats?app|\bwhat sapp/.test(context(lines, i))) continue
    const m = /(?:\+|00)?\d[\d\s().-]{6,18}\d/.exec(lines[i].text)
    if (!m) continue
    const international = /^(\+|00)/.test(m[0])
    let digits = m[0].replace(/\D/g, "").replace(/^00/, "")
    if (!international) {
      const known = Object.values(PHONE_PREFIXES).some((p) => digits.startsWith(p) && digits.length >= 11)
      const prefix = PHONE_PREFIXES[countryId]
      if (!known && !prefix) continue
      if (!known) digits = prefix + digits
    }
    if (digits.length < 10 || digits.length > 15) continue
    return { value: `https://wa.me/${digits}`, confidence: "guess", source: cut(lines[i].text) }
  }
  return null
}

/* ─────────────────────────── Lieu et pays ─────────────────────────── */

const wordRe = (phrase: string) => new RegExp(`(?<![a-z0-9])${phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/[\s-]+/g, "[\\s-]+")}(?![a-z0-9])`)
const COUNTRY_NAMES = [
  ...countries.filter((c) => c.id !== "all" && c.id !== "intl").map((c) => ({ id: c.id, name: norm(c.label) })),
  ...Object.entries(COUNTRY_ALIASES).flatMap(([id, names]) => names.map((name) => ({ id, name }))),
]
  // Le nom le plus long d'abord : Nigeria avant Niger, Guinée-Bissau avant Guinée.
  .sort((a, b) => b.name.length - a.name.length)
  .map((c) => ({ ...c, re: wordRe(c.name) }))
const CITIES = AFRICAN_CITIES.map(([label, id]) => ({ label, id, re: wordRe(norm(label)) })).sort((a, b) => b.label.length - a.label.length)

function countriesIn(n: string) {
  let rest = n
  const found: { id: string; index: number }[] = []
  for (const c of COUNTRY_NAMES) {
    const m = c.re.exec(rest)
    if (!m) continue
    if (!found.some((f) => f.id === c.id)) found.push({ id: c.id, index: m.index })
    rest = rest.slice(0, m.index) + " ".repeat(m[0].length) + rest.slice(m.index + m[0].length)
  }
  return found.sort((a, b) => a.index - b.index).map((f) => f.id)
}
function citiesIn(n: string) {
  let rest = n
  const found: { label: string; id: string; index: number }[] = []
  for (const c of CITIES) {
    const m = c.re.exec(rest)
    if (!m) continue
    found.push({ label: c.label, id: c.id, index: m.index })
    rest = rest.slice(0, m.index) + " ".repeat(m[0].length) + rest.slice(m.index + m[0].length)
  }
  return found.sort((a, b) => a.index - b.index)
}
const countryName = (id: string) => countries.find((c) => c.id === id)?.label ?? ""

const REMOTE = /(teletravail|a distance|full remote|100 ?% remote|\bremote\b|home[- ]?based)/

function findPlace(lines: Line[], labels: Map<LabelKey, { value: string; line: Line }>, mail: string, company: string) {
  let location: Found | null = null
  let country: Found | null = null
  const l = labels.get("location")
  const c = labels.get("country")

  if (c) {
    const id = countriesIn(norm(c.value))[0]
    if (id) country = { value: id, confidence: "sure", source: cut(c.line.text) }
  }
  if (l?.value) {
    const n = norm(l.value)
    const ids = countriesIn(n)
    const cities = citiesIn(n)
    if (!country && (ids[0] || cities[0])) country = { value: ids[0] ?? cities[0].id, confidence: "sure", source: cut(l.line.text) }
    // Le pays a son propre champ : « Abidjan, Côte d'Ivoire » → « Abidjan ».
    let place = l.value
    for (const id of ids) {
      for (const name of [countryName(id), ...(COUNTRY_ALIASES[id] ?? [])]) {
        const re = new RegExp(`\\s*[,(/–—-]*\\s*(?:en |au |aux |du )?${norm(name).replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/[\s'-]+/g, "[\\s'’-]+")}\\s*\\)?`, "i")
        const bare = place.normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/[’‘]/g, "'")
        const m = bare.length === place.length ? re.exec(bare) : null
        if (m) place = place.slice(0, m.index) + place.slice(m.index + m[0].length)
      }
    }
    place = trimValue(place).replace(/\($/, "").trim()
    if (REMOTE.test(n) && !cities.length) place = "Télétravail"
    if (place && place.length <= 90 && !/^(et|ou|&)\b/i.test(place)) location = { value: place, confidence: "sure", source: cut(l.line.text) }
    else if (place && cities[0]) location = { value: cities[0].label, confidence: "sure", source: cut(l.line.text) }
  }
  if (!location) {
    const score = new Map<string, { label: string; id: string; score: number; line: Line }>()
    lines.forEach((line, i) => {
      for (const city of citiesIn(line.n)) {
        const at = new RegExp(`(?:\\ba|base(?:e|\\(e\\))?s? a|poste a|ville de|sur|in|lieu[^a-z]*) (?:${norm(city.label).replace(/[\s-]+/g, "[\\s-]+")})\\b`).test(line.n)
        const s = (at ? 4 : 2) + (i < 4 ? 2 : 0) - (/(siege|universite|adresse|bp |filiale|agences?)/.test(line.n) ? 2 : 0)
        const prev = score.get(city.label)
        if (!prev || prev.score < s) score.set(city.label, { label: city.label, id: city.id, score: (prev?.score ?? 0) + s, line })
      }
    })
    const top = [...score.values()].sort((a, b) => b.score - a.score)[0]
    if (top) {
      location = { value: top.label, confidence: top.score >= 4 ? "probable" : "guess", source: cut(top.line.text) }
      if (!country) country = { value: top.id, confidence: top.score >= 4 ? "probable" : "guess", source: cut(top.line.text) }
    }
  }
  if (!country) {
    const count = new Map<string, { n: number; line: Line }>()
    for (const line of lines) for (const id of countriesIn(line.n)) count.set(id, { n: (count.get(id)?.n ?? 0) + 1, line: count.get(id)?.line ?? line })
    const top = [...count].sort((a, b) => b[1].n - a[1].n)[0]
    if (top) country = { value: top[0], confidence: count.size === 1 ? "probable" : "guess", source: cut(top[1].line.text) }
  }
  const all = lines.map((x) => x.n).join("\n")
  if (!country && REMOTE.test(all)) {
    const line = lines.find((x) => REMOTE.test(x.n))!
    country = { value: "intl", confidence: "probable", source: cut(line.text) }
    location ??= { value: "Télétravail", confidence: "probable", source: cut(line.text) }
  }
  if (!country) {
    const phone = Object.entries(PHONE_PREFIXES).find(([, p]) => new RegExp(`(?:\\+|\\b00)\\s?${p}(?=[\\s(.\\d-])`).test(all))
    const tld = /\.([a-z]{2})$/i.exec(mail)?.[1]?.toLowerCase()
    const suffix = /\b(ci|sn|bf|ml|bj|tg|cm)$/i.exec(company)?.[1]?.toLowerCase()
    const id = phone?.[0] ?? [tld, suffix].find((x) => x && x !== "me" && countries.some((k) => k.id === x))
    if (id) country = { value: id, confidence: "guess", source: phone ? `Indicatif téléphonique +${phone[1]}` : tld === id ? mail : company }
  }
  return { location, country }
}

/* ─────────────────────────── Contrat et rémunération ─────────────────────────── */

const CONTRACTS: [string, RegExp][] = [
  ["CDDI", /\bcddi\b/],
  ["CDD", /\bc\.?d\.?d\b\.?|(contrat )?(a )?duree determinee|fixed[- ]term|temporary (contract|appointment)/],
  ["CDI", /\bc\.?d\.?i\b\.?|(contrat )?(a )?duree indeterminee|permanent (contract|position)|open[- ]ended/],
  ["Stage", /\bstages?\b|\bstagiaires?\b|\bintern(ship)?s?\b/],
  ["Volontariat", /\bvolontariat\b|\bvolontaires?\b|\bbenevol(e|es|at)\b|service civique|\bvolunteers?\b/],
  ["Freelance", /\bfree[- ]?lance\b|\bprestataires?\b|auto-?entrepreneur/],
  ["Consultant", /\bconsultants?(·e|\(e\)|e)?\b|\bconsultance\b|\bconsultancy\b/],
]

function findContract(lines: Line[], label: { value: string; line: Line } | undefined, title: string): Found | null {
  if (label?.value) {
    const n = norm(label.value)
    const hits = CONTRACTS.map(([type, re]) => ({ type, index: re.exec(n)?.index ?? -1 })).filter((h) => h.index >= 0).sort((a, b) => a.index - b.index)
    if (hits[0]) return { value: hits[0].type, confidence: "sure", source: cut(label.line.text) }
    return null // « Non précisé », « Temps plein »… : on n'invente pas.
  }
  const t = norm(title)
  for (const [type, re] of CONTRACTS) if ((type === "Stage" || type === "Consultant" || type === "Freelance" || type === "Volontariat") && re.test(t)) return { value: type, confidence: "probable", source: cut(title) }
  for (const line of lines) {
    // CDD / CDI sans ambiguïté ; « stage » et « consultant » seuls apparaissent souvent dans l'expérience demandée.
    for (const [type, re] of CONTRACTS.slice(0, 3)) {
      const m = re.exec(line.n)
      if (!m) continue
      const other = CONTRACTS.slice(0, 3).filter(([o]) => o !== type).some(([, r]) => r.test(line.n))
      return { value: type, confidence: other ? "guess" : "probable", source: cut(line.text) }
    }
  }
  const offer = lines.slice(0, 6).find((l) => /(offre|avis|contrat|recherche).{0,20}\bstages?\b|\bstagiaires?\b/.test(l.n))
  return offer ? { value: "Stage", confidence: "probable", source: cut(offer.text) } : null
}

const CUR = "(?:f\\.? ?cfa|fcfa|xof|xaf|cfa|francs?(?: cfa)?|eur(?:os?)?|usd|dollars?|€|\\$|mad|dh)"
const NUM = "\\d{1,3}(?:[ .,]\\d{3})+|\\d{4,9}|\\d{2,3} ?k"
const AMOUNT = new RegExp(`(?:entre |de |from )?(?:${NUM}) ?(?:${CUR})?(?: ?(?:a|-|–|et|/|to) ?(?:${NUM}))? ?${CUR}(?:\\s?(?:net|brut|nets|bruts))?(?:\\s?(?:/|par|per) ?(?:mois|month|an|jour|heure|semaine))?(?:\\s?(?:net|brut)s?)?(?: mensuels?)?`, "i")

function findSalary(lines: Line[], label: { value: string; line: Line } | undefined): Found | null {
  if (label?.value) {
    if (/^(non (precise|communique|renseigne)|nc|n\/a|confidentiel|-)/.test(norm(label.value))) return null
    return { value: label.value.replace(/[.\s]+$/, "").slice(0, 120), confidence: "sure", source: cut(label.line.text) }
  }
  for (const line of lines) {
    const bare = line.text.normalize("NFD").replace(/\p{Diacritic}/gu, "")
    const m = AMOUNT.exec(bare)
    if (!m) continue
    if (/(frais|chiffre d'affaires|capital|budget|ca de|caution|subvention|financement|payer|verser|portefeuille|timbre)/.test(line.n)) continue
    const paid = /(salaire|remuner|\bnet\b|\bbrut\b|mois|mensuel|salary|month|indemnit|gratification|traitement|prime|paye)/.test(line.n)
    return { value: trimValue(m[0]).replace(/^de /i, ""), confidence: paid ? "probable" : "guess", source: cut(line.text) }
  }
  return null
}

/* ─────────────────────────── Titre et entreprise ─────────────────────────── */

const ACRONYMS = new Set("RH IT SI BTP QHSE HSE RSE SEO PME PMI DAF RAF DG DGA DRH DSI CRM ERP SAP TP VIP VRP UX UI CNPS OHADA BNI NSIA UBA SGCI ONG ONU SA SARL SAS SUV PL VL CEO CFO CTO B2B B2C H/F F/H H-F SIG GPS CVC SMQ ISO TIC NTIC IA AI".split(" "))
const SMALL = new Set("de du des la le les et en au aux à a ou d l pour sur of and the in".split(" "))

/** « COMPTABLE SENIOR (H/F) » → « Comptable senior (H/F) » ; un titre déjà en casse normale n'est pas touché. */
export function softCase(s: string) {
  const letters = s.replace(/[^\p{L}]/gu, "")
  if (letters.length < 6 || letters !== letters.toUpperCase()) return s
  let first = true
  return s.replace(/[\p{L}/&.-]+/gu, (w) => {
    if (ACRONYMS.has(w)) return ((first = false), w)
    const low = w.toLowerCase()
    if (first) return ((first = false), low.charAt(0).toUpperCase() + low.slice(1))
    return SMALL.has(low) ? low : low
  })
}

const GENERIC = /^(offres? d'emplois?|offres? de (stage|recrutement|poste)|avis (de|d')\s?(recrutement|vacance.*|appel.*)|avis|recrutement|nous recrutons|on recrute|we('re| are) hiring|hiring|urgent.*|opportunites?( d'emploi| de carriere)?|appel a candidatures?|job (offer|alert|opportunity)|annonce|alerte (emploi|job)|emploi|rejoignez.*|bonjour.*|hello.*|salut.*|communique.*|nouvelle opportunite|termes? de reference|tdr|fiche de poste|stage|cdi|cdd|a la une|transfere)[\s!.:]*$/

const ROLE = "(?:un\\(e\\)|une? ?\\(\\d{1,2}\\)|une?|des|deux|trois|quatre|cinq|plusieurs|son|sa|ses|leur|leurs|notre|nos|\\d{1,3}|\\(\\d{1,3}\\)|un\\(e\\)|un·e|une? \\(?\\d{0,2}\\)?)"

function tidyTitle(value: string) {
  let t = trimValue(value)
    .replace(/^["«“]\s*|\s*["»”]$/g, "")
    .replace(/^(?:une?|des|deux|trois|un\(e\)|un·e|une?\s*\(\s*0?1\s*\)|l'|le |la )\s+/i, "")
    .replace(/^(?:\(0?\d{1,2}\)|0\d|1)\s+(?=\p{L})/u, "")
    .replace(/^(?:poste(?: de| d'|d’)|recrutement(?: d'une?| d’une?| de)?)\s*/i, "")
    .replace(/\s*[|•].*$/, "")
    .replace(/\s*[.!]+$/, "")
    .trim()
  t = softCase(t)
  return t.charAt(0).toUpperCase() + t.slice(1)
}

function plausibleTitle(t: string) {
  const n = norm(t)
  return t.length >= 3 && t.length <= 130 && !GENERIC.test(n) && !/[@]|https?:|www\./.test(t) && !/^\d+$/.test(t) && !findDates(n, new Date()).length && t.split(/\s+/).length <= 18
}

/** « Comptable – Halcyon Agri » : poste et entreprise séparés par un tiret. */
function splitDash(t: string): [string, string] | null {
  const m = /^(.{3,120})\s+[–—|-]\s+(.{2,90})$/.exec(t)
  return m ? [m[1].trim(), m[2].trim()] : null
}

const COMPANY_STOP = /\s+(?:recrute|recherche|recherchons|lance|souhaite|est a la|cherche|embauche|propose|ouvre|is (?:hiring|looking|recruiting))\b/i

function tidyCompany(value: string) {
  return trimValue(value)
    .replace(/^["«“]\s*|\s*["»”]$/g, "")
    .replace(/^(?:la societe|la société|l'entreprise|l’entreprise|le cabinet|la structure|the company|le groupe(?= \p{Lu}{2,}))\s+/iu, "")
    .replace(/^(?:la|le|les|l'|l’)\s*(?=\p{Lu})/u, "")
    // « Topwork (pour le compte d'un client) » : on garde le recruteur.
    .replace(/\s*\(?\s*pour (?:le compte d|une? |son |ses |l['’]un).*$/i, "")
    .replace(/\s*[.,;!]+$/, "")
    .trim()
}
const plausibleCompany = (c: string) =>
  c.length >= 2 && c.length <= 110 && c.split(/\s+/).length <= 13 && !/^((nous|on|vous|urgent|je|une?|notre|non|confidentiel(le)?|anonyme|avis|offres?|recrutement)\b|cabinet de recrutement$|entreprise( privee)?$)/.test(norm(c)) && !/@|https?:/.test(c)

/** Aligne un nom sur la version la plus lisible (« un nom » → même nom ailleurs dans le texte). */
const same = (a: string, b: string) => {
  const x = norm(a).replace(/[^a-z0-9]/g, "")
  const y = norm(b).replace(/[^a-z0-9]/g, "")
  return x.length > 2 && y.length > 2 && (x.includes(y) || y.includes(x))
}

function findTitleCompany(lines: Line[], labels: Map<LabelKey, { value: string; line: Line }>, mail: string) {
  let title: Found | null = null
  let company: Found | null = null
  const lc = labels.get("company")
  if (lc && plausibleCompany(tidyCompany(lc.value))) company = { value: tidyCompany(lc.value), confidence: "sure", source: cut(lc.line.text) }

  const lt = labels.get("title")
  if (lt?.value) {
    const split = splitDash(lt.value)
    let value = lt.value
    if (split) {
      const [left, right] = split
      const isCompany = company ? same(right, company.value) : !/(h\/f|f\/h|junior|senior|confirme|debutant|abidjan|dakar|cdi|cdd|stage|urgent)/.test(norm(right)) && !citiesIn(norm(right)).length
      if (isCompany) {
        value = left
        if (plausibleCompany(right)) company = company ?? { value: tidyCompany(right), confidence: "probable", source: cut(lt.line.text) }
      } else if (citiesIn(norm(right)).length || /^(cdi|cdd|urgent)$/.test(norm(right))) value = left
    }
    if (plausibleTitle(tidyTitle(value))) title = { value: tidyTitle(value), confidence: "sure", source: cut(lt.line.text) }
  }

  const profileAt = lines.findIndex((l) => readSection(l)?.section === "profile")
  const head = lines.slice(0, profileAt >= 0 ? Math.min(25, profileAt) : 25)
  // « X recrute un(e) Y » ; « Nous recherchons un Y » ; « est à la recherche d'un Y »
  const verb = "(?:recrut(?:e|ent|ons)|recherch(?:e|ent|ons)|cherch(?:e|ons)|embauch(?:e|ons)|souhaite recruter|souhaitons recruter|est à la recherche|sommes à la recherche|is (?:hiring|looking for|recruiting|seeking)|are (?:hiring|looking for|recruiting|seeking))"
  for (const line of head) {
    if (title && company) break
    const m = new RegExp(`^(.{0,140}?)\\s*\\b${verb}\\b\\s*(?:actuellement|activement|urgemment|pour (?:le compte de|son client|ses besoins|l'un de ses clients)[^,:]*,?|en urgence|immédiatement|currently|,)?\\s*:?\\s*(?:d'|d’|de )?\\s*(${ROLE}|an?)?\\s*(.*)$`, "iu").exec(line.text)
    if (!m) continue
    const before = m[1].replace(/^(?:urgent|alerte|avis de recrutement|recrutement|offre d['’]emploi)\s*[!:–-]*\s*/i, "").replace(/^(?:dans le cadre|afin|pour|suite|en vue|depuis|au vu|face|sp[ée]cialis[ée]e?)\b[^,]*,\s*/i, "").split(/,|\s+(?:qui|leader|spécialis|acteur|entreprise de|société de|une? )/i)[0]
    const candidate = tidyCompany(before)
    if (!company && plausibleCompany(candidate) && !/^(we|nous)$/i.test(candidate)) company = { value: candidate, confidence: "probable", source: cut(line.text) }
    if (!title && m[3]) {
      // « … pour son client, une banque de la place, un Chargé d'Affaires » : le poste suit le client.
      const client = /^(?:banque|entreprise|soci[ée]t[ée]|structure|ong|cabinet|groupe|multinationale|filiale|institution|startup|start-up|pme|industrie|usine|[ée]cole|clinique|h[ôo]tel)\b[^,]*,\s*(?:une?|des|un\(e\)|\(?\d{1,2}\)?)\s+(.+)$/i.exec(m[3])
      let t = (client ? client[1] : m[3])
        .split(/\s+(?:pour (?!les? (?:jeunes|enfants))|afin|dans le cadre|bas[ée]+|à partir|a partir|qui (?:sera|aura)|capable|ayant|disposant|chez|au sein|en vue|expériment|to join|for our|based|with|à (?=\p{Lu})|en (?:CDI|CDD|stage))/u)[0]
        .split(/[.;:!]\s|\s*,\s*(?=(?:pour|bas|dans|à|afin|en))/)[0]
      t = tidyTitle(t.replace(/[.:!,;]+$/, ""))
      if (m[2] && plausibleTitle(t)) title = { value: t, confidence: "probable", source: cut(line.text) }
    }
  }
  if (!title) {
    // « … pour le recrutement de 15 infirmiers diplômés d'État au profit du CHU de Bouaké »
    for (const line of head) {
      const m = /recrutement\s+(?:de |d['’])\s*((?:\(?\d{1,3}\)?|une?|des|plusieurs)\s+)(\p{L}.{3,110})$/iu.exec(line.text)
      const t = m && tidyTitle(m[2].split(/\s+(?:pour|au profit|au sein|au b[ée]n[ée]fice|dans le cadre|bas[ée]|chez|à (?=\p{Lu}))|[.;:]\s/iu)[0])
      if (t && plausibleTitle(t)) {
        title = { value: t, confidence: "probable", source: cut(line.text) }
        break
      }
    }
  }
  if (!title) {
    for (const line of head) {
      const m = /(?:poste|fonction|position|role|r[ôo]le) (?:de |d'|d’|du |of )\s*(?:une? )?(["«“]?\s*[\p{L}(][^.,;:!\n]{3,90})/iu.exec(line.text)
      const t = m && tidyTitle(m[1].split(/\s+(?:pour|bas[ée]|à|au sein|chez|dans|est|sont|en (?:CDI|CDD))\s/iu)[0])
      if (t && plausibleTitle(t) && !/^(travail|responsabilite|debutant)/.test(norm(t))) {
        title = { value: t, confidence: "probable", source: cut(line.text) }
        break
      }
    }
  }
  if (!title) {
    for (const line of head.slice(0, 8)) {
      if (REQUIREMENT.test(line.n) || /^artivisio relaie/.test(line.n) || readLabel(line) || readSection(line) || line.text.length > 110 || /[.!?]$/.test(line.text)) continue
      const text = line.text.replace(/^(?:offre d['’]emploi|recrutement|avis de recrutement|urgent|job|hiring)\s*[!:–—|-]+\s*/i, "")
      if (company && same(text, company.value)) continue
      const split = splitDash(text)
      const t = tidyTitle(split && (!company || same(split[1], company.value) || citiesIn(norm(split[1])).length) ? split[0] : text)
      if (!plausibleTitle(t) || citiesIn(norm(t)).length === 1 && norm(t).length < 14) continue
      if (split && !company && plausibleCompany(split[1]) && !citiesIn(norm(split[1])).length) company = { value: tidyCompany(split[1]), confidence: "guess", source: cut(line.text) }
      title = { value: t, confidence: "guess", source: cut(line.text) }
      break
    }
  }
  if (!company) {
    for (const line of lines) {
      const m = /(?:\bchez|au sein (?:de la soci[ée]t[ée]|du groupe|du cabinet|de l['’]entreprise|de l['’]ONG|du|de la|de l['’]|de|d['’])|(?:pour le compte|au profit|au b[ée]n[ée]fice) (?:du|de la|de l['’]|de)|rejoignez|à propos (?:du|de la|de l['’]|de)|join|about)\s*(\p{Lu}[\p{L}\d&'’.-]*(?:\s+(?:\p{Lu}[\p{L}\d&'’.-]*|&|de|du|des|la|d['’]\p{Lu}\p{L}*|et(?= \p{Lu})))*)/u.exec(line.text)
      const c = m && tidyCompany(m[1].replace(/\s+(?:de|du|des|la|&)$/, "").replace(COMPANY_STOP, ""))
      if (c && plausibleCompany(c) && !citiesIn(norm(c)).some((x) => norm(x.label) === norm(c)) && !countriesIn(norm(c)).length) {
        company = { value: c, confidence: "probable", source: cut(line.text) }
        break
      }
    }
  }
  if (!company && mail) {
    const domain = mail.split("@")[1] ?? ""
    if (domain && !FREE_MAIL.test(domain)) {
      const name = domain.split(".").slice(-2)[0].replace(/-/g, " ")
      // On reprend l'écriture du texte si le nom y figure, sinon le domaine tel quel, à vérifier.
      const text = lines.map((l) => l.text.replace(mail, "").replace(/https?:\S+/g, "")).join(" ")
      const written = new RegExp(`(?<![\\p{L}])${name.replace(/\s/g, "[\\s-]?")}(?![\\p{L}])`, "iu").exec(text)?.[0]
      company = { value: written ?? name.charAt(0).toUpperCase() + name.slice(1), confidence: "guess", source: `Déduit de l'adresse ${mail}` }
    }
  }
  // Le nom de l'entreprise n'a rien à faire dans l'intitulé.
  if (title && company) {
    const split = splitDash(title.value)
    if (split && same(split[1], company.value) && plausibleTitle(split[0])) title = { ...title, value: split[0] }
  }
  return { title, company }
}

function listedPositions(lines: Line[]) {
  // « 02 CAISSIÈRES » / « 01 GÉRANT DE MAGASIN » : un effectif sur deux chiffres devant chaque poste.
  const counted = lines.filter((l) => /^\(?0\d\)?\s+\p{L}{3}/u.test(l.text) && l.text.length < 90 && !/\b(ans?|annees?|mois|jours|copies?|photos?|exemplaires?)\b/.test(l.n))
  if (counted.length > 1) return counted
  const at = lines.findIndex((l) => /^(les )?postes? (ouverts?|a pourvoir|disponibles?|recherches?|vacants?)\s*:?$/.test(l.n))
  if (at < 0) return []
  const out: Line[] = []
  for (const line of lines.slice(at + 1, at + 16)) {
    if (!line.bullet || readSection(line) || !plausibleTitle(line.text)) break
    out.push(line)
  }
  return out
}

/* ─────────────────────────── Secteur ─────────────────────────── */

function findSector(title: string, company: string, label: { value: string; line: Line } | undefined, text: string): Found | null {
  const score = new Map<string, number>()
  const add = (id: string, n: number) => score.set(id, (score.get(id) ?? 0) + n)
  const L = label ? norm(label.value) : ""
  const T = norm(title)
  const C = norm(company)
  const body = norm(text)
  if (L) {
    const parts = L.split(/[/,;&]| et /).map((p) => p.trim()).filter(Boolean)
    parts.forEach((part, i) => {
      for (const [id, re] of SECTOR_LABEL_HINTS) if (re.test(part)) add(id, i === 0 ? 6 : i === 1 ? 4 : 3)
      const exact = sectors.find((s) => s.id !== "all" && norm(s.label).split("/").some((x) => x.trim() === part))
      if (exact) add(exact.id, 1)
    })
  }
  for (const [id, re] of SECTOR_KEYWORDS) {
    const g = new RegExp(re.source, "g")
    if (re.test(T)) add(id, 5)
    if (re.test(C)) add(id, 2.5)
    add(id, Math.min(3, [...body.matchAll(g)].length * 0.6))
  }
  const top = [...score].sort((a, b) => b[1] - a[1])[0]
  if (!top || top[1] < 2.4) return null
  const second = [...score].sort((a, b) => b[1] - a[1])[1]?.[1] ?? 0
  return {
    value: top[0],
    confidence: L && top[1] >= 8 ? "probable" : top[1] >= 5 && top[1] - second >= 2 ? "probable" : "guess",
    source: label ? cut(label.line.text) : "Déduit de l'intitulé, de l'entreprise et des missions",
  }
}

/* ─────────────────────────── Assemblage ─────────────────────────── */

const REQUIREMENT = /^(?:etre |avoir |titulaire|bac ?\+|bac\b|bts\b|dut\b|licence|master|diplome|minimum|au moins|justifier|maitris|experience|bonnes? (?:connaissance|maitrise|capacite)|sens d|rigueur|permis|competences?|connaissances?|capacite|aptitude|excellente?|formation (?:en|de|bac)|niveau (?:bac|bts)|\+?\d+ ?(?:ans?|annees?) d'exp|bachelor|degree|proven|strong|fluen|ability|at least)/

export function extractOffer(raw: string, now = new Date()): Extraction {
  const text = cleanPaste(raw)
  const lines = text.split("\n").filter((l) => l.trim()).map(toLine).filter((l) => l.text)
  const fields: Extraction["fields"] = {}
  const notes: string[] = []
  if (!lines.length) return { fields, notes }

  /* 1. Étiquettes ; la première occurrence gagne, une étiquette vide prend la ligne suivante. */
  const labels = new Map<LabelKey, { value: string; line: Line }>()
  const consumed = new Set<Line>()
  const titles: string[] = []
  lines.forEach((line, i) => {
    const l = readLabel(line)
    if (!l) return
    let value = l.value
    if (!value) {
      const next = lines[i + 1]
      if (!next || next.text.length > 90 || readLabel(next) || readSection(next)) return
      value = trimValue(next.text)
    }
    // « Poste : » suivi d'une longue phrase, ou « Contrat » dans une phrase : pas une valeur de champ.
    if (l.key !== "salary" && l.key !== "expire" && value.length > 160) return
    if (l.key === "title") titles.push(value)
    if (!labels.has(l.key)) labels.set(l.key, { value, line })
    // Ces lignes ont leur propre champ : inutile de les répéter dans la description.
    if (["title", "company", "location", "country", "type", "sector"].includes(l.key)) {
      consumed.add(line)
      if (!l.value) consumed.add(lines[i + 1])
    }
  })
  // « Postes ouverts : » suivi d'une liste : le premier sert de titre, les autres sont signalés.
  const openings = listedPositions(lines)
  const announced = labels.get("title")
  if (openings.length && (!announced || (openings.length > 1 && /^(avis de )?recrutement/.test(announced.line.n)))) {
    const first = openings[0]
    if (openings.length > 1 || !lines.slice(0, 3).some((l) => norm(l.text).includes(norm(tidyTitle(first.text))))) labels.set("title", { value: first.text, line: first })
  }
  const distinct = new Set([...titles, ...openings.map((o) => o.text)].map((t) => norm(tidyTitle(t))).filter((t) => plausibleTitle(t)))
  if (distinct.size > 1) notes.push(`Le texte semble contenir ${distinct.size} postes différents. Publiez une offre par poste.`)

  /* 2. Faits. */
  const { best: mail, all: mails } = findMail(lines)
  if (mail) fields.mail = mail
  if (mails.length > 1) notes.push(`Plusieurs e-mails trouvés : ${mails.join(", ")}.`)
  const link = findLink(lines)
  if (link) fields.link = link

  const { title, company } = findTitleCompany(lines, labels, mail?.value ?? "")
  if (title) fields.title = title
  if (company) fields.company = company

  const { location, country } = findPlace(lines, labels, mail?.value ?? "", company?.value ?? "")
  if (location) fields.location = location
  if (country) fields.countryId = country

  if (!fields.mail && !fields.link) {
    const wa = findWhatsApp(lines, country?.value ?? "")
    if (wa) {
      fields.link = wa
      notes.push("Aucun e-mail ni site : le lien proposé ouvre la conversation WhatsApp indiquée dans l'annonce.")
    }
  }

  const expire = findDeadline(lines, now)
  if (expire) fields.expire = expire
  const type = findContract(lines, labels.get("type"), title?.value ?? "")
  if (type) fields.type = type
  const salary = findSalary(lines, labels.get("salary"))
  if (salary) fields.salary = salary

  /* 3. Contenu : missions d'un côté, profil de l'autre. */
  const description: string[] = []
  const requirements: string[] = []
  let current: Section = "intro"
  let profileExplicit = false
  lines.forEach((line, i) => {
    const section = consumed.has(line) ? null : readSection(line)
    const label = readLabel(line)
    if (section && !(label && label.value && label.key !== "title" && section.section !== "profile")) {
      current = section.section
      if (current === "profile") {
        profileExplicit = true
        // « Formation : Bac+3 en comptabilité » est une exigence complète.
        if (section.rest) requirements.push(/^(profil|exigence|requirement|qualification)/.test(line.n) ? section.rest : line.text)
      } else description.push(line.text)
      return
    }
    if (consumed.has(line)) return
    // Une ligne « Date limite : … » ou « Candidature : … » referme la section Profil.
    if (current === "profile" && label && ["expire", "mail", "link", "salary", "start", "published"].includes(label.key)) current = "apply"
    if (current === "profile" && /(envoy|adress|transmett|soumett|merci de|send your|deposer).{0,60}(cv|candidature|dossier|application|resume)|^(nb|n\.b|objet)\b.{0,3}[:.]|^(candidatures?|postul)/.test(line.n)) current = "apply"
    // Titre déjà repris : la ligne d'accroche identique n'est pas répétée.
    if (i < 3 && title && (GENERIC.test(line.n) || (norm(line.text).includes(norm(title.value)) && line.text.length < title.value.length + 60 && !/[.]$/.test(line.text)))) return
    if (current === "profile") requirements.push(trimValue(line.text))
    else description.push(line.bullet ? `• ${line.text.replace(/^\d{1,2}[.)]\s+/, "")}` : line.text)
  })
  // Pas de titre « Profil » : les puces qui se lisent comme des exigences y sont déplacées.
  if (!profileExplicit) {
    for (let i = description.length - 1; i >= 0; i--) {
      if (description[i].startsWith("• ") && REQUIREMENT.test(norm(description[i].slice(2)))) requirements.unshift(description.splice(i, 1)[0].slice(2))
    }
  }
  // Un titre de section resté sans contenu n'est pas affiché.
  const body = description.filter((l, i) => !(/[:：]\s*$/.test(l) && (i === description.length - 1 || /[:：]\s*$/.test(description[i + 1]) )))
  if (body.length) fields.description = { value: body.join("\n").slice(0, 10000), confidence: "probable", source: `${body.length} ligne(s) reprises du texte` }
  if (requirements.length) {
    const unique = [...new Set(requirements.map((r) => r.replace(/^[•\s]+/, "").replace(/[;,]$/, "").trim()).filter(Boolean))]
    fields.requirements = { value: unique.join("\n").slice(0, 10000), confidence: profileExplicit ? "sure" : "guess", source: `${unique.length} exigence(s) trouvée(s)` }
  }

  const sector = findSector(title?.value ?? "", company?.value ?? "", labels.get("sector"), text)
  if (sector) fields.sector = sector

  /* 4. Avertissements utiles à la relecture. */
  if (expire && expire.value < now.toISOString().slice(0, 10)) notes.push("La date limite trouvée est déjà passée.")
  return { fields, notes }
}
