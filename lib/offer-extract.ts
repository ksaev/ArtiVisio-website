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
import { ambiguities, classify, flat, HEADINGS, isInfinitive, isStatement, looksLikeNeed, needsReorganizing, readDocuments, readMissions, readProfile, sentences, splitNeeds, splitTasks, type Block } from "./offer-prose"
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
  ["published", /^(date (de )?(publication|parution|mise en ligne)|publiee? le|posted( on)?)$/],
  ["start", /^((date de |date d')?(prise de (poste|fonction|service)|debut|demarrage|embauche)( du contrat| souhaitee?| prevue?)?|disponibilite|start(ing)? date)$/],
  ["expire", /^((date|delai) (limite|de cloture|butoir|d'expiration|de fin)( (de|du|des|pour)( la| les| le)? .{3,40})?|date limite|cloture( des (candidatures|depots))?|delai( de (candidature|rigueur|depot))?|dernier delai|deadline|closing date|application deadline|apply (by|before)|avant le|au plus tard( le)?|limite de candidature|valable jusqu'au|expire le)$/],
  ["title", /^((intitule|titre|nom|denomination)( exact)?( du| de l'| de la)? ?(poste|offre|emploi|fonction|mission)?|poste(\(s\)|s)?( a pourvoir| recherche| propose| ouvert| vacant)?(\(?s?\)?)?|fonction|profil recherche au poste de|recrutement( pour le)? poste( de)?|recrutement|offre d'emploi|offre de (stage|recrutement)|avis de (recrutement|vacance( de poste)?)|appel a candidatures?|job title|position( title)?|job|role|vacancy|metier)$/],
  ["company", /^((nom de )?(l')?(entreprise|societe|employeur|structure|organisation|organisme|institution|compagnie|recruteur|etablissement|association|ong|cabinet)( qui recrute| recruteuse?)?|company( name)?|employer|organi[sz]ation|hiring company)$/],
  ["country", /^(pays|country)$/],
  ["location", /^((lieu|lieux|ville|zone|localite|site|region)( (de|du|d')? ?(travail|poste|affectation|mission|stage|service|emploi|base|exercice|l'emploi|intervention))?(\(s\))?|localisation|localisation du poste|location|duty station|work location|place of work|base a|affectation|lieu et pays)$/],
  ["type", /^((type|nature|forme)( (de|du|d'))? ?(contrat|emploi|engagement|poste)|contrat( propose)?|contract( type)?|employment type|job type|statut( du poste)?|type)$/],
  ["salary", /^((salaire|remuneration|traitement|package|indemnite|gratification|prime|cachet|honoraires)( .{2,40})?|salary( range)?|compensation|pay)$/],
  ["sector", /^((secteur|domaine|branche)( (d'|de l'|de |du )?(activites?|entreprise|intervention|metier))?(\(s\))?|industry|industrie|sector|categorie)$/],
  ["mail", /^(adresse (de|pour la|pour les) candidatures?|(adresse )?(e-?mail|mail|courriel|couriel)( .{2,40})?|email address)$/],
  ["link", /^((lien|url|link)( .{2,40})?|postuler (ici|en ligne|via)( .{0,30})?|apply (here|online|now)|candidature en ligne|formulaire( .{2,30})?)$/],
]

/** Valeur laissée vide par l'auteur : « Non précisé », « À préciser », « N/A »… */
const UNKNOWN = /^(non (precisee?s?|communiquee?s?|renseignee?s?|specifiee?s?|definie?s?)|a (preciser|definir)|n\/?[ac]|confidentiel(le)?|not specified|-+)?[\s.]*$/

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
  const m = /^(.{3,45}?)\s*[:：](?!\/\/)\s*(\S.*)$/.exec(line.text)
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
      if (score >= 10 && readLabel(line)?.key === "expire") score += 5
      if (/\bdu\s*$/.test(before) && k + 1 < dates.length) score -= 6 // « du 3 au 14 novembre »
      if (/\bau\s*$/.test(before)) score += 2
      if (score <= -4) return
      const confidence: Confidence = !d.yearGiven ? "guess" : score >= 8 ? "sure" : score >= 4 ? "probable" : "guess"
      if (!best || score > best.score) best = { score, found: { value: d.iso, confidence, source: d.yearGiven ? cut(line.text) : `Année déduite : ${cut(line.text, 110)}` } }
    })
  })
  if (best) return (best as { found: Found }).found
  for (const line of lines) {
    const m = new RegExp(`(?:avant|jusqu'a|au plus tard|d'ici)(?: la)? fin (?:du mois )?(?:de |d')?(${MONTH_RE})\\b(?: (\\d{4}))?`).exec(line.n)
    if (!m) continue
    const y = m[2] ? +m[2] : guessYear(MONTHS[m[1]], 28, now)
    return { value: new Date(Date.UTC(y, MONTHS[m[1]], 0)).toISOString().slice(0, 10), confidence: "guess", source: `Dernier jour du mois : ${cut(line.text, 110)}` }
  }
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
      if (/^adresse (de|pour) .{0,8}candidatures?/.test(line.n)) score += 10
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
        // Ce qui introduit le lien : la phrase qui le précède, ou la ligne d'avant s'il est seul sur la sienne.
        const lead = norm(line.text.slice(0, m.index).split(/[.!?]\s/).pop() ?? "")
        const ctx = lead.length > 3 ? lead : context(lines, i)
        const applies = /(candidat|postul|\bcv\b|dossier|\bapply|submit|inscri|formulaire|soumett)/.test(ctx)
        if (applies || APPLY.test(ctx) || /\b(lien|link|ici|here|en ligne|online)\b/.test(ctx)) score += 4
        // Vitrine de l'entreprise : reste dans la description, ce n'est pas un moyen de postuler.
        if (!applies && (/(produits?|products?|catalogue|en savoir plus|decouvr|presentation|visite[rz]?|a propos|notre site|site (web|internet|officiel)|learn more|about us)/.test(ctx) || /\/(products?|produits?|about|a-propos|blog|news|actualites?|catalog(ue)?|services?)(\/|$)/i.test(url.pathname))) score -= 9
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
    place = trimValue(place).replace(/[\s.(]+$/, "")
    if (REMOTE.test(n) && !cities.length) {
      // « Afrique francophone, à distance » : la zone est utile au candidat, on la garde.
      const zone = trimValue(place.replace(/[,;/(–—-]*\s*(?:100 ?%\s*)?(?:en )?(?:t[ée]l[ée]travail|[àa] distance|(?:full |100 ?% )?remote|home[- ]?based)(?: possible| complet| total)?\s*\)?/giu, " ").replace(/\s+/g, " ")).replace(/^(?:et|ou|depuis)\s+/i, "")
      place = zone.length > 2 ? `${zone} (à distance)` : "Télétravail"
    }
    // Zone de plusieurs pays ou poste à distance : aucun pays précis à deviner ailleurs dans le texte.
    if (!country && (REMOTE.test(n) || /^(toute l')?(afrique|africa|west africa|monde|worldwide|international|cedeao|uemoa|cemac|sahel|europe)\b/.test(n))) country = { value: "intl", confidence: "probable", source: cut(l.line.text) }
    if (place && place.length <= 90 && !/^(et|ou|&)\b/i.test(place)) location = { value: place, confidence: "sure", source: cut(l.line.text) }
    else if (place && cities[0]) location = { value: cities[0].label, confidence: "sure", source: cut(l.line.text) }
  }
  if (!location) {
    const score = new Map<string, { label: string; id: string; score: number; line: Line }>()
    lines.forEach((line, i) => {
      for (const city of citiesIn(line.n)) {
        const at = new RegExp(`(?:\\ba|base(?:e|\\(e\\))?s? a|poste a|ville de|sur|in|lieu[^a-z]*) (?:${norm(city.label).replace(/[\s-]+/g, "[\\s-]+")})\\b`).test(line.n)
        const s = (at ? 4 : 2) + (i < 4 ? 2 : 0) - (/(siege|universite|adresse|bp |filiale|agences?)/.test(line.n) ? 2 : 0) - (/(habit|resid|domicili|originaire|vivre a)/.test(line.n) ? 5 : 0)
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
  ["Freelance", /\bfree[- ]?lance\b|\bprestataires?\b|auto-?entrepreneur|(agent|agents|commercial|commerciaux|commerciale|vendeur|vendeuse|representant|collaborateur|travailleur|statut|contrat|collaboration|mission|apporteur)( [a-z]+)? independant(e|s|es|\(e\))?\b|independent (contractor|agent|sales)|apporteurs? d'affaires/],
  ["Consultant", /\bconsultants?(·e|\(e\)|e)?\b|\bconsultance\b|\bconsultancy\b/],
]

/** Retire la suite possible du contrat : « renouvelable en CDD », « pouvant déboucher sur un CDI ». */
const withoutSequel = (n: string) => n.replace(/\b(?:renouvelables?|transformables?|convertibles?|evoluti\S+|evolu\S+|debouch\S+|pouvant|possibilites?|perspectives?|suivie?s?|avant|puis|en vue)\b[^.,;]{0,45}?\b(?:cdi|cdd|embauche|duree (?:in)?determinee)\b/g, " ")

function findContract(lines: Line[], label: { value: string; line: Line } | undefined, title: string): Found | null {
  if (label?.value) {
    const n = norm(label.value)
    const hits = CONTRACTS.map(([type, re]) => ({ type, index: re.exec(n)?.index ?? -1 })).filter((h) => h.index >= 0).sort((a, b) => a.index - b.index)
    if (hits[0]) return { value: hits[0].type, confidence: "sure", source: cut(label.line.text) }
    if (UNKNOWN.test(n) && /contrat|contract/.test(label.line.n)) return null // « Contrat : non précisé » : on n'invente pas.
  }
  const t = norm(title)
  for (const [type, re] of CONTRACTS) if ((type === "Stage" || type === "Consultant" || type === "Freelance" || type === "Volontariat") && re.test(t)) return { value: type, confidence: "probable", source: cut(title) }
  // « Le contrat sera un stage de 12 mois renouvelable en CDD » : c'est un stage, le CDD n'est qu'une suite possible.
  for (const line of lines) {
    const m = /(?:\bcontrat\b[^.]{0,30}?\b(?:est|sera|de|d'|:|en)|\b(?:poste|embauche|recrutement|engagement) en|\b(?:proposons|offrons|offre|propose|signera|s'agit d')(?: l')?)\s*(?:une?\s+)?(.{0,60})/.exec(line.n)
    if (!m) continue
    const now_ = withoutSequel(m[1])
    const hit = CONTRACTS.map(([type, re]) => ({ type, index: re.exec(now_)?.index ?? -1 })).filter((h) => h.index >= 0 && h.index < 30).sort((a, b) => a.index - b.index)[0]
    if (hit && !/^(client|partenaire)/.test(now_)) return { value: hit.type, confidence: "probable", source: cut(line.text) }
  }
  for (const line of lines) {
    // CDD / CDI sans ambiguïté ; « stage » et « consultant » seuls apparaissent souvent dans l'expérience demandée.
    for (const [type, re] of CONTRACTS.slice(0, 3)) {
      const direct = withoutSequel(line.n)
      const m = re.exec(direct)
      if (!m) continue
      const other = CONTRACTS.slice(0, 3).filter(([o]) => o !== type).some(([, r]) => r.test(direct))
      return { value: type, confidence: other ? "guess" : "probable", source: cut(line.text) }
    }
  }
  // « Cette collaboration indépendante… » : le statut est dit dans le texte, pas dans une rubrique.
  const free = lines.find((l) => /(collaboration|statut|contrat|mission)( [a-z]+)? independant|independent contractor|sous statut (de )?(freelance|prestataire)/.test(l.n))
  if (free) return { value: "Freelance", confidence: "probable", source: cut(free.text) }
  const offer = lines.slice(0, 6).find((l) => /(offre|avis|contrat|recherche).{0,20}\bstages?\b|\bstagiaires?\b/.test(l.n))
  return offer ? { value: "Stage", confidence: "probable", source: cut(offer.text) } : null
}

const CUR = "(?:f\\.? ?cfa|fcfa|xof|xaf|cfa|francs?(?: cfa)?|eur(?:os?)?|usd|dollars?|€|\\$|mad|dh|f(?![a-z]))"
const NUM = "\\d{1,3}(?:[ .,]\\d{3})+|\\d{4,9}|\\d{2,3} ?k|\\d{2,3} mille"
const AMOUNT = new RegExp(`(?:entre |de |from )?(?:${NUM}) ?(?:${CUR})?(?: ?(?:a|-|–|et|/|to) ?(?:${NUM}))? ?${CUR}(?:\\s?(?:net|brut|nets|bruts))?(?:\\s?(?:/|par|per) ?(?:mois|month|an|jour|heure|semaine))?(?:\\s?(?:net|brut)s?)?(?: mensuels?)?`, "i")

/** « uniquement à la commission… 2 % de la valeur FOB » → « Commission uniquement : 2 % de la valeur FOB ». */
function findCommission(lines: Line[]): Found | null {
  const only = lines.find((l) => /commissions? (uniquement|seulement|seule|only)|(uniquement|exclusivement|seulement|100 ?%) (a la|en|par|sur|sous forme de) commissions?|commission[- ]only|sans (salaire )?fixe.{0,30}commission/.test(l.n))
  if (!only) return null
  let rate = ""
  for (const l of lines) {
    if (!/commission/.test(l.n)) continue
    const m = /(\d+(?:[.,]\d+)?) ?%(\s+(?:de la|de l['’]|du|des|sur (?:le|la|les|chaque))\s*\S+(?:\s+(?!de\b|des\b|du\b|d['’]|sur\b|pour\b|et\b|hors\b|par\b)[^\s.,;]+)?)?/iu.exec(l.text)
    if (m && m[1] !== "100") {
      rate = ` : ${m[1]} %${(m[2] ?? "").replace(/[.,;]+$/, "")}`
      break
    }
  }
  return { value: `Commission uniquement${rate}`, confidence: "probable", source: cut(only.text) }
}

const NOT_PAY = /(frais|chiffre d'affaires|capital|budget|\bca de|caution|subvention|financement|payer|verser|portefeuille|timbre|versement)/

/** Plusieurs montants dans la même phrase : essai puis confirmation, salaire et primes. */
function salarySteps(line: Line): Found | null {
  const f = flat(line.text)
  if (NOT_PAY.test(f) || !/(salaire|remuner|percevr|gratification|indemnit|salary|\bprimes?\b|\bfixe\b|commission)/.test(f)) return null
  const hits = [...f.matchAll(new RegExp(AMOUNT.source, "gi"))]
  if (hits.length < 2 || hits.length > 4) return null
  let plain = true
  const parts = hits.map((m, i) => {
    const amount = trimValue(line.text.slice(m.index!, m.index! + m[0].length)).replace(/^(?:de|from) /i, "")
    const before = f.slice(i ? hits[i - 1].index! + hits[i - 1][0].length : 0, m.index!)
    const rest = line.text.slice(m.index! + m[0].length, hits[i + 1]?.index ?? undefined)
    const when = /^\s*\(?((?:pendant|durant|apr[eè]s|[àa] l['’]issue|au cours|en p[ée]riode|en phase|les \d+ premiers|la premi[eè]re|d[eè]s|[àa] partir|during|after)[^,.;()]{3,45}?)(?=\)|\s+(?:et|puis|selon|avec|en fonction)\b|[,.;]|$)/iu.exec(rest)?.[1]?.trim()
    const bonus = /(primes?(?: d[e'][^,]{0,25})?|indemnites?(?: d[e'][^,]{0,25})?|commissions?|transport)\s*(?:de|d'|:|est de|estimee? a|mensuelle de|jusqu'a)?\s*$/.exec(before)
    const upTo = /(jusqu'a|atteindre|evoluer(?: a| vers| jusqu'a)?|passer a|maximum)\s*$/.test(before) ? "jusqu'à " : ""
    if (when || upTo || (bonus && i)) plain = false
    if (bonus && i) return `+ ${line.text.slice((hits[i - 1].index! + hits[i - 1][0].length) + bonus.index, (hits[i - 1].index! + hits[i - 1][0].length) + bonus.index + bonus[1].length).trim()}${/jusqu'a\s*$/.test(bonus[0]) ? " jusqu'à" : ""} ${amount}`
    return `${i ? (upTo ? ", " : " puis ") : ""}${upTo}${amount}${when ? ` ${when}` : ""}`
  })
  const value = parts.reduce((a, p) => a + (p.startsWith("+") ? ` ${p}` : p), "")
  if (plain) {
    // « Salaire cuisinier 120 000 F, plongeuse 65 000 F » : la phrase dit déjà tout.
    const last = hits[hits.length - 1]
    const said = trimValue(line.text.slice(0, last.index! + last[0].length).replace(/^.*?(?:salaires?|r[ée]mun[ée]rations?)\s*(?::|est de|de|mensuels?)?\s*/i, ""))
    return said.length <= 100 ? { value: said, confidence: "guess", source: cut(line.text) } : null
  }
  return value.length <= 120 ? { value, confidence: "probable", source: cut(line.text) } : null
}

function findSalary(lines: Line[], label: { value: string; line: Line } | undefined): Found | null {
  if (label?.value) {
    if (UNKNOWN.test(norm(label.value))) return findCommission(lines)
    return { value: label.value.replace(/[.\s]+$/, "").slice(0, 120), confidence: "sure", source: cut(label.line.text) }
  }
  const commission = findCommission(lines)
  if (commission) return commission
  for (const line of lines) {
    const steps = salarySteps(line)
    if (steps) return steps
  }
  for (const line of lines) {
    const bare = flat(line.text)
    const m = AMOUNT.exec(bare)
    if (!m) continue
    if (NOT_PAY.test(line.n)) continue
    const paid = /(salaire|remuner|\bnet\b|\bbrut\b|mois|mensuel|salary|month|indemnit|gratification|traitement|prime|paye)/.test(line.n)
    const value = trimValue(line.text.slice(m.index, m.index + m[0].length)).replace(/^(?:de|from) /i, "") + (/tarif horaire|taux horaire/.test(line.n) && !/heure/i.test(m[0]) ? " par heure" : /\btjm\b|tarif journalier/.test(line.n) && !/jour/i.test(m[0]) ? " par jour" : "")
    return { value, confidence: paid ? "probable" : "guess", source: cut(line.text) }
  }
  // Sans monnaie : « 70 mille par mois », « je paie 45 000 ».
  for (const line of lines) {
    const f = flat(line.text)
    if (NOT_PAY.test(line.n) && !/je paie/.test(f)) continue
    const m = /\b\d{2,3}(?:[ .]000|000| ?mille| ?k)\b(?![ .]?\d)(?: ?(?:par|\/) ?(?:mois|jour|semaine|heure))?/.exec(f)
    if (m && (/(?:par|\/) ?(?:mois|jour|semaine|heure)$/.test(m[0]) || /(?:salaire|remuner|\bpaie|\bfixe\b)/.test(f.slice(Math.max(0, m.index - 30), m.index)))) return { value: line.text.slice(m.index, m.index + m[0].length), confidence: "guess", source: cut(line.text) }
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

// Métiers courants : autorise un intitulé sans article (« cherche nounou », « recrute assistant vétérinaire »).
const JOB = /^(?:agents?|assistant|aide|animat|architect|artisan|attache|audit|avocat|baby|barman|boucher|boulanger|caissi|cadre|carreleur|charge|chauffeur|chef|coiffeu|coordin|coordon|commercial|community|commis|comptable|conduct|conseill|consultant|controleu|coursier|coutur|cuisini|decorat|designer|develop|directeur|directrice|docteur|economiste|educat|electric|enseignant|estheticien|expert|femme de|financier|formateur|formatrice|frigoriste|garde|gardien|geometre|gerant|gestionnaire|gouvernant|graphiste|homme|hote|infirmi|informaticien|ingenieur|jardinier|journalist|juriste|laveur|livreur|logisticien|macon|magasini|manager|manoeuvre|manucur|mecanicien|medecin|menager|menuisi|monteur|nounou|nourrice|operat|ouvri|patissi|peintre|pharmacien|plombier|pompist|preparat|professeur|programmeur|receptionniste|redact|representant|responsable|sage-femme|secretaire|serveu|servant|soudeur|stagiaire|supervis|surveillant|technicien|technico|telecons|teleconseill|topographe|traduct|vendeu|vigile|veterinaire|webmaster|accountant|administrator|analyst|cashier|cleaner|cook|driver|engineer|nurse|officer|sales|senior|junior|teacher|waiter)/

const ROLE = "(?:un\\(e\\)|une? ?\\(\\d{1,2}\\)|une?|des|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|douze|quinze|vingt|plusieurs|son|sa|ses|leur|leurs|notre|nos|\\d{1,3}|\\(\\d{1,3}\\)|un\\(e\\)|un·e|une? \\(?\\d{0,2}\\)?)"

function tidyTitle(value: string) {
  let t = trimValue(value)
    .replace(/^["«“]\s*|\s*["»”]$/g, "")
    .replace(/^(?:une?|des|deux|trois|six|sept|huit|neuf|dix|douze|quinze|vingt|un\(e\)|un·e|une?\s*\(\s*0?1\s*\)|l'|le |la )\s+/i, "")
    .replace(/^(?:\(0?\d{1,2}\)|0\d|1)\s+(?=\p{L})/u, "")
    .replace(/^(?:poste(?: de| d'|d’)|recrutement(?: d'une?| d’une?| de)?)\s*/i, "")
    .replace(/\s*(?:[|•]|\p{Extended_Pictographic}).*$/u, "")
    .replace(/\s*\((?:commissions? (?:uniquement|seulement|only)|uniquement à la commission|commission[- ]only|urgent|cdi|cdd|cddi|stage|freelance|à distance|t[ée]l[ée]travail|remote)\)\s*$/i, "")
    .replace(/\s*[.!]+$/, "")
    .trim()
  t = softCase(t)
  return t.charAt(0).toUpperCase() + t.slice(1)
}

function plausibleTitle(t: string) {
  const n = norm(t)
  return t.length >= 3 && t.length <= 130 && !GENERIC.test(n) && !/[@]|https?:|www\./.test(t) && !/^\d+$|\d{5}/.test(t) && !/^(?:mois|ans?|annees?|jours|stage de|emploi|poste|direction$|equipe)\b/.test(n) && !findDates(n, new Date()).length && t.split(/\s+/).length <= 18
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
    .replace(/^(?:La|Le|L['’])\s*(?=(?:Clinique|Polyclinique|Banque|Pharmacie|Soci[ée]t[ée]|Mairie|Fondation|Boulangerie|Direction|Centre|Coll[èe]ge|Lyc[ée]e|Groupe|Cabinet|Restaurant|H[ôo]tel|[ÉE]cole|Universit[ée]|H[ôo]pital|Institut|Association|ONG|Entreprise|Agence|Garage|Supermarch[ée])\s+\p{Lu})/u, "")
    // « Topwork (pour le compte d'un client) » : on garde le recruteur.
    .replace(/\s*\(?\s*pour (?:le compte d|une? |son |ses |l['’]un).*$/i, "")
    .replace(/\s*[.,;!]+$|\s*\([^)]*$/, "")
    .replace(/^(?:la |le |l['’])(?=(?:mairie|commune|pr[ée]fecture|direction|clinique|pharmacie|[ée]cole|banque) )/i, "")
    // « SOTRAL à Lomé »
    .replace(/^(\S+)\s+à\s+(\p{Lu}[\p{L}'-]+)$/u, (m, name, x) => (citiesIn(norm(x)).length ? name : m))
    // « Cabinet Horizon de Bobo-Dioulasso »
    .replace(/^(\S+\s.*\S)\s+(?:de|d['’]|à)\s+(\p{Lu}[\p{L}' -]+)$/u, (m, name, x) => (!/^(?:mairie|universite|port|chambre|ville|commune|district|hopital|chu|lycee|aeroport|ecole|prefecture)\b(?! l(?:es|a|e) )/.test(norm(name)) && citiesIn(norm(x)).some((c) => norm(c.label) === norm(x)) && /^\S+\s.*\p{Lu}/u.test(name) ? name : m))
    .replace(/^\p{Ll}(?=\p{Ll}{3,}\s)/u, (c) => c.toUpperCase())
    // « Hôtel Les Cocotiers (Grand-Bassam) » : la ville a son propre champ.
    .replace(/\s*\(([^()]*)\)$/, (m, x) => (citiesIn(norm(x)).length || countriesIn(norm(x)).length ? "" : m))
    .trim()
}
/** « Société minière », « Entreprise de nettoyage » : une description, pas un nom. */
const unnamed = (c: string) => /^(?:societe|entreprise|compagnie|structure|start-?up|pme|multinationale|particulier|famille|mme|m|mr|mlle|dr|monsieur|madame)\b/.test(norm(c)) && (!/^\S+\s.*(?:\p{Lu}|\d)/u.test(c) || /^(?:mme|m|mr|mlle|dr|monsieur|madame)\b/.test(norm(c)) || /^\S+ (?:btp|it|rh)$/.test(norm(c)))
const plausibleCompany = (c: string) =>
  !unnamed(c) && !/^(?:an?|the) \p{Ll}/iu.test(c) &&
  !/^(?:(?:une?|le|la|l') ?)?(?:grande? |petite? )?(?:restaurant|hotel|boutique|magasin|pharmacie|salon(?: de (?:coiffure|beaute))?|clinique|ecole|maquis|bar|supermarche|garage|societe|cabinet|agence|famille|particulier|couple|atelier|boulangerie|pressing)(?: de la place)?$/.test(norm(c)) && c.length >= 2 && c.length <= 110 && c.split(/\s+/).length <= 13 && !/^((nous|on|vous|urgent|je|une?|notre|non|confidentiel(le)?|anonyme|avis|offres?|recrutement)\b|cabinet de recrutement$|entreprise( privee)?$|(bonjour|bonsoir|salut|hello|cc|slt|bjr|bsr)\b|(mon|ma|mes|our|the client|un client)\b|.*\b(je|nous|on)$)/.test(norm(c)) && !/@|https?:/.test(c)

/** Aligne un nom sur la version la plus lisible (« un nom » → même nom ailleurs dans le texte). */
const same = (a: string, b: string) => {
  const x = norm(a).replace(/[^a-z0-9]/g, "")
  const y = norm(b).replace(/[^a-z0-9]/g, "")
  return x.length > 2 && y.length > 2 && (x.includes(y) || y.includes(x))
}

function findTitleCompany(lines: Line[], labels: Map<LabelKey, { value: string; line: Line }>, mail: string) {
  let title: Found | null = null
  let company: Found | null = null
  const others: string[] = []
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
  const verb = "(?:recrut(?:e|ent|ons)|recherch(?:e|ent|ons)|cherch(?:e|ons)|embauch(?:e|ons)|(?:souhait|voul|veu|desir|désir)\\S* (?:recruter|embaucher|engager)|lance(?:nt|ons)? (?:un |une )?(?:appel à candidatures?|recrutement|avis de recrutement)|offre(?:nt)? (?:un |des )(?:stages?|postes?|emplois?)|needs?|a besoin|avons besoin|ont besoin|proc[èe]de(?:nt)? au recrutement|est à la recherche|sommes à la recherche|is (?:hiring|looking for|recruiting|seeking)|are (?:hiring|looking for|recruiting|seeking))"
  for (const line of head) {
    if (title && company) break
    const m = new RegExp(`^(.{0,140}?)\\s*(?<![dl]['’])\\b${verb}\\b\\s*(?:actuellement|activement|urgemment|pour (?:le compte de|son client|ses besoins|l'un de ses clients)[^,:]*,?|en urgence|immédiatement|currently|(?:pour|dans)\\s[^.:;]{3,80}?(?=\\s(?:une?|des|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|douze|quinze|vingt|un\\(e\\)|un·e|\\(?\\d{1,2}\\)?)\\s)|,)?\\s*:?\\s*(?:d'|d’|de )?\\s*((?:${ROLE}|an?)(?=\\s))?\\s*(.*)$`, "iu").exec(line.text)
    if (!m) continue
    const before = m[1].replace(/^(?:urgent|alerte|avis de recrutement|recrutement|offre d['’]emploi)\s*[!:–-]*\s*/i, "").replace(/^[\p{Lu}\s'’]{5,40}\s[-–—:]\s+/u, "").replace(/^(?:dans le cadre|afin|pour|suite|en vue|depuis|au vu|face|sp[ée]cialis[ée]e?)\b[^,]*,\s*/i, "").split(/,|\s+(?:qui|informe|porte à|situ[ée]e?|bas[ée]{1,2}|leader\b|spécialis|acteur\b|entreprise de\s|société de\s|une? )/i)[0]
    const candidate = tidyCompany(before)
    if (!company && plausibleCompany(candidate) && !/^(we|nous)$/i.test(candidate)) company = { value: candidate, confidence: "probable", source: cut(line.text) }
    if (!title && m[3]) {
      // « … pour son client, une banque de la place, un Chargé d'Affaires » : le poste suit le client.
      const client = /^(?:banque|entreprise|soci[ée]t[ée]|structure|ong|cabinet|groupe|multinationale|filiale|institution|startup|start-up|pme|industrie|usine|[ée]cole|clinique|h[ôo]tel)\b[^,]*,\s*(?:une?|des|un\(e\)|\(?\d{1,2}\)?)\s+(.+)$/i.exec(m[3])
      let t = (client ? client[1] : m[3])
        .split(/\s+(?:partout|en t[ée]l[ée]travail|pour (?!les? (?:jeunes|enfants))|afin|dans le cadre|bas[ée]+|à partir|a partir|qui|capable|connaissant|sachant|parlant|minimum|permis|âg[ée]|ayant|disposant|chez|au sein|en vue|expériment|to join|for our|based|with|à (?=\p{Lu})|en (?:CDI|CDD|stage))/u)[0]
        .split(/[.;:!]\s|\s*,\s*(?=(?:pour|bas|dans|à|afin|en|\d|salaire|pay[ée]|nourri|log[ée]|blanchi|(?:disponible|libre|urgent)\b))/i)[0]
        // « serveuse dynamique et souriante » : les qualités vont au profil, pas dans l'intitulé.
        .replace(/(?<=\p{L}{4})(?:(?:\s*,\s*|\s+et\s+|\s+)(?:(?:tr[èe]s|bien)\s+)?(?:dynamiques?|s[ée]rieu(?:x|ses?)|motiv[ée]e?s?|souriante?s?|ponctuel(?:le)?s?|honn[êe]tes?|courageu(?:x|ses?)|rigoureu(?:x|ses?)|pr[ée]sentables?|respectueu(?:x|ses?)|disponibles?))+\s*$/iu, "")
      // « un réceptionniste, deux femmes de chambre et un cuisinier » : le premier poste, les autres sont signalés.
      const roles = t.split(/(?:\s*,\s*|\s+(?:et|ainsi qu['’])\s*)(?:d['’])?(?=(?:une?|deux|trois|quatre|cinq|six|\d{1,2}|des)\s+\p{L}{4})/iu)
      if (roles.length > 1 && roles.every((r) => r.length < 70 && !/(experience|formation|connaissance|diplome|voiture|moto|salaire|ordinateur|logement)/.test(norm(r)))) {
        t = roles[0]
        others.push(...roles.slice(1).map((r) => tidyTitle(r.replace(/^(?:quatre|cinq|six|\d{1,2})\s+/i, ""))))
      }
      t = tidyTitle(t.replace(/[.:!,;]+$/, ""))
      if ((m[2] || JOB.test(norm(t))) && plausibleTitle(t)) title = { value: t, confidence: "probable", source: cut(line.text) }
    }
  }
  if (!title) {
    // « … pour le recrutement de 15 infirmiers diplômés d'État au profit du CHU de Bouaké »
    for (const line of head) {
      const m = /recrutement\s+(?:de |d['’])\s*((?:\(?\d{1,3}\)?|un\(e\)|une?|des|plusieurs|deux|trois|quatre|cinq|six|dix|quinze|vingt)\s+)(\p{L}.{3,110})$/iu.exec(line.text)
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
      if (t && plausibleTitle(t) && !/^(travail|responsabilite|debutant|direction)/.test(norm(t))) {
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
      if (!plausibleTitle(t) || (looksLikeNeed(t) && !JOB.test(norm(t))) || citiesIn(norm(t)).length === 1 && norm(t).length < 14) continue
      if (split && !company && plausibleCompany(split[1]) && !citiesIn(norm(split[1])).length) company = { value: tidyCompany(split[1]), confidence: "guess", source: cut(line.text) }
      title = { value: t, confidence: "guess", source: cut(line.text) }
      break
    }
  }
  if (!company) {
    for (const line of lines) {
      const m = /(?:\bchez|au sein (?:de la soci[ée]t[ée]|du groupe|du cabinet|de l['’]entreprise|de l['’]ONG|du|de la|de l['’]|de|d['’])|(?:pour le compte|au profit|au b[ée]n[ée]fice) (?:du|de la|de l['’]|de)|[Rr]ejoign(?:ez|ons)(?: l['’][ée]quipe(?: de)?)?|à propos (?:du|de la|de l['’]|de)|join|about)\s*(\p{Lu}[\p{L}\d&'’.-]*(?:\s+(?:\p{Lu}[\p{L}\d&'’.-]*|&|de|du|des|la|d['’]\p{Lu}\p{L}*|et(?= \p{Lu})))*)/u.exec(line.text)
      const owner = !m && /(?:g[ée]rante?|propri[ée]taire|patronn?e?|promot(?:eur|rice)|fondat(?:eur|rice)) (?:du|de la|de l['’])\s*(\p{Ll}+\s+\p{Lu}[\p{L}'’-]*(?:\s+\p{Lu}[\p{L}'’-]*)*)/u.exec(line.text)
      if (owner) {
        company = { value: owner[1].charAt(0).toUpperCase() + owner[1].slice(1), confidence: "probable", source: cut(line.text) }
        break
      }
      const c = m && tidyCompany(m[1].replace(/\s+(?:de|du|des|la|&)$/, "").replace(COMPANY_STOP, ""))
      if (c && plausibleCompany(c) && !citiesIn(norm(c)).some((x) => norm(x.label) === norm(c)) && !countriesIn(norm(c)).length) {
        company = { value: c, confidence: "probable", source: cut(line.text) }
        break
      }
    }
  }
  if (!company && title) {
    // « Transports Faso - Ouagadougou », sous l'intitulé.
    for (const line of lines.slice(0, 4)) {
      const split = splitDash(line.text)
      const n = split && norm(split[1])
      if (!split || !n || same(split[0], title.value) || !plausibleCompany(split[0]) || readLabel(line) || GENERIC.test(norm(split[0]))) continue
      if (citiesIn(n).some((c) => norm(c.label).length >= n.length - 3) || (citiesIn(n).length && countriesIn(n).length)) {
        company = { value: tidyCompany(split[0]), confidence: "probable", source: cut(line.text) }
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
  return { title, company, others }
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
    // Hôtel, clinique, école, banque… : l'activité de l'employeur prime sur le métier.
    if (re.test(C)) add(id, /^(hospitality|healthcare|education|banking|pharmaceutical)$/.test(id) ? 6 : 2.5)
    add(id, Math.min(3, [...body.matchAll(g)].length * 0.6))
  }
  const top = [...score].sort((a, b) => b[1] - a[1])[0]
  if (!top || top[1] < 1.8) return null
  const second = [...score].sort((a, b) => b[1] - a[1])[1]?.[1] ?? 0
  return {
    value: top[0],
    confidence: L && top[1] >= 8 ? "probable" : top[1] >= 5 && top[1] - second >= 2 ? "probable" : "guess",
    source: label ? cut(label.line.text) : "Déduit de l'intitulé, de l'entreprise et des missions",
  }
}

/* ─────────────────────────── Assemblage ─────────────────────────── */

/** Rubriques d'administration : utiles à la saisie, sans intérêt pour le candidat. */
const BANNER = /^(nouvelle offre d'emploi( recue)?|informations? (de|sur) l'(offre|annonce)|details? de l'offre)\s*:?$/
const RECRUITER = /^(informations?|coordonnees|contact)( (du|de la|de l'|sur le|personnelles du))? ?(recruteur|recruteuse|employeur|demandeur|annonceur|deposant)\s*:?$/
const ADMIN_LINE = /^(mise en avant|statut de l'offre|reference interne|date (de )?publication|publiee? le)\s*:/

/** Rubriques courtes du profil : « Années d'expérience : 0-1 an » → « Expérience : 0 à 1 an ». */
function profileFact(line: Line): string | null | undefined {
  const m = /^(annees? d'experience|experience( (requise|souhaitee|minimum|professionnelle))?|niveau d'etudes?( requis| minimum)?|diplome( requis)?|niveau( d'experience| de (responsabilite|seniorite))?|langues?( requises?| parlees?)?|permis)\s*:\s*(.+)$/.exec(line.n)
  if (!m) return undefined
  const value = trimValue(line.text.slice(line.text.indexOf(":") + 1))
  if (UNKNOWN.test(norm(value))) return null
  if (/^annees? d'exp/.test(m[1])) return `Expérience : ${value.replace(/(\d)\s*[-–]\s*(\d)/, "$1 à $2")}`
  if (/^aucun|^sans/.test(norm(value))) return value
  if (/^niveau$|^niveau (d'exp|de)/.test(m[1])) return `Niveau : ${value.charAt(0).toLowerCase() + value.slice(1)}`
  return line.text
}

/** Phrase entière qui décrit le candidat attendu, au milieu d'un paragraphe. */
const PROFILE_SENTENCE = /^((nous (recherchons|exigeons|demandons|attendons)|il faut|we (require|expect)) (une?|des|de l'|de la|a|an)? ?((solide|bonne|premiere|forte|excellente|reelle|parfaite|strong|proven) )?(experience|connaissances?|maitrise|formation|competences?|aisance|diplome|knowledge)|vous (avez|justifiez|possedez|disposez|maitrisez|etes titulaire|parlez|etes diplome)|(le|la|les) candidat.{0,12} (doit|devra|doivent|devront)|une? ((solide|bonne|premiere|forte) )?(experience|connaissance|maitrise|formation) .{3,120}(requise?|exigee?|souhaitee?|demandee?|necessaire|appreciee?|est un (atout|plus)))\b/

const REQUIREMENT = /^(?:etre |avoir |titulaire|bac ?\+|bac\b|bts\b|dut\b|licence|master|diplome|minimum|au moins|justifier|maitris|experience|bonnes? (?:connaissance|maitrise|capacite)|sens d|rigueur|permis|competences?|connaissances?|capacite|aptitude|excellente?|formation (?:en|de|bac)|niveau (?:bac|bts)|\+?\d+ ?(?:ans?|annees?) d'exp|bachelor|degree|proven|strong|fluen|ability|at least)/

const isNeed = (l: string) => REQUIREMENT.test(norm(l)) || looksLikeNeed(l) || (l.length < 160 && splitNeeds(`x, ${l}, ${l}`).length === 3)

/** Texte collé sur une seule ligne : on retrouve les rubriques « Titre : … Entreprise : … ». */
function unfold(text: string) {
  if (text.split("\n").length > 4) return text
  if ((text.match(/\s[•▪●◦]\s/g)?.length ?? 0) >= 3) text = text.replace(/\s+[•▪●◦]\s+/g, "\n• ")
  const label = /\s+(?=(?:Informations (?:de l['’]offre|du recruteur)|(?:Titre|Intitulé|Poste|Entreprise|Société|Employeur|Localisation|Lieu|Ville|Pays|Type de (?:poste|contrat)|Contrat|Domaine|Secteur|Niveau(?: d['’]études)?|Description|Missions?|Profil(?: recherché)?|Salaire|Rémunération|Années d['’]expérience|Expérience|Date (?:limite|publication|de publication)|Mise en avant|Adresse (?:de candidature|mail)|E-?mail|Lien|Nom et prénoms|Numéro de tél)\s?:))/gu
  return (text.match(label)?.length ?? 0) >= 3 ? text.replace(label, "\n") : text
}

/** Range chaque phrase dans sa rubrique ; l'ordre du texte est gardé à l'intérieur de chacune. */
function arrange(lines: Line[], consumed: Set<Line>, title: string) {
  const blocks: Record<Exclude<Block, "profile">, string[]> = { intro: [], missions: [], hours: [], contract: [], benefits: [], other: [], apply: [] }
  const requirements: string[] = []
  const FROM: Record<Section, Block | null> = { intro: null, missions: "missions", profile: "profile", apply: "apply", benefits: "benefits", about: "intro" }
  let current: Block | null = null
  const dot = (s: string) => (/[.!?:…]$/.test(s) ? s : `${s}.`)
  const put = (block: Block, s: string, bullet: boolean) => {
    if (block === "profile") {
      const needs = readProfile(s) ?? splitNeeds(s)
      requirements.push(...(needs.length === 1 && /^nous /i.test(s) ? [s] : needs))
      return
    }
    if (block === "missions") {
      const m = readMissions(s)
      if (m?.under) blocks.missions.push(`${m.under} :`)
      blocks.missions.push(...(m ? m.items : bullet ? [trimValue(s)] : splitTasks(s)).map((x) => `• ${x}`))
      return
    }
    if (block === "apply") {
      const docs = readDocuments(s)
      if (docs) {
        blocks.apply.push("Dossier à fournir :", ...docs.items.map((x) => `• ${x}`))
        if (docs.rest) blocks.apply.push(dot(docs.rest))
        return
      }
    }
    blocks[block].push(bullet && block !== "intro" ? `• ${trimValue(s)}` : s)
  }
  lines.forEach((line, i) => {
    if (consumed.has(line) || ADMIN_LINE.test(line.n) || profileFact(line) !== undefined) return
    const section = readSection(line)
    const label = readLabel(line)
    if (section && !(label?.value && label.key !== "title" && section.section !== "profile")) {
      current = FROM[section.section]
      if (!section.rest) return
      if (/^contacts?\b/.test(line.n)) return put("apply", line.text, false)
      // « Formation : Bac+3 en comptabilité » reste entier ; « Profil : … » est découpé.
      const whole = section.section === "profile" && !/^(profil|exigence|requirement|qualification|competence)/.test(line.n)
      for (const s of whole ? [line.text] : sentences(section.rest)) {
        const kind = classify(s)
        put(kind === "apply" ? "apply" : kind === "missions" && current !== "profile" ? "missions" : kind === "profile" && current !== "missions" ? "profile" : (current ?? kind), s, false)
      }
      return
    }
    if (i < 3 && title && ((GENERIC.test(line.n) && line.text.split(/\s+/).length <= 4) || (norm(line.text).includes(norm(title)) && line.text.length < title.length + 25 && !/[.]$/.test(line.text)))) return
    const kind = classify(line.text)
    // Une puce suit sa rubrique ; une phrase est rangée d'après son sens, sinon là où elle se trouve.
    if (line.bullet && !(kind !== "other" && (/[.]$/.test(line.text) || readMissions(line.text)))) return put(current ?? (REQUIREMENT.test(line.n) ? "profile" : kind === "other" ? "missions" : kind), line.text, true)
    if (kind !== "other") return put(kind === "intro" && current === "profile" ? "profile" : kind, line.text, false)
    // « Notre usine transforme… » au milieu des missions : une présentation, pas une tâche.
    if (current === "missions" && lines.some((l) => sentences(l.text).length && !l.bullet) && isStatement(line.text)) return put(/\b(?:notre|nos|nous|fabrique|leader|fondee?|specialise)/.test(line.n) ? "intro" : "other", line.text, false)
    const started = Object.entries(blocks).some(([k, v]) => k !== "intro" && v.length) || requirements.length > 0
    put(current ?? (started ? "other" : "intro"), line.text, false)
  })
  const description: string[] = []
  if (blocks.intro.length) description.push(blocks.intro.join(" "))
  for (const k of ["missions", "hours", "contract", "benefits", "other", "apply"] as const) if (blocks[k].length) description.push(HEADINGS[k], ...blocks[k])
  return { description, requirements }
}

export function extractOffer(raw: string, now = new Date()): Extraction {
  const text = unfold(cleanPaste(raw))
  const all = text.split("\n").filter((l) => l.trim()).map(toLine).filter((l) => l.text && !BANNER.test(l.n))
  // Coordonnées du recruteur (formulaire « Proposer une offre ») : jamais mélangées à l'annonce publique.
  const cutAt = all.findIndex((l) => RECRUITER.test(l.n))
  let lines = cutAt > 0 ? all.slice(0, cutAt) : all
  // Texte rédigé d'un bloc : une phrase par ligne pour la lecture, puis rubriques à la fin.
  const reorganize = needsReorganizing(lines.map((l) => l.text.replace(/^(?:description|descriptif)[^:]{0,20}:\s*/i, "")), lines.some((l) => !!readSection(l) && !/^(description|descriptif)/.test(l.n)), cutAt <= 0 && cleanPaste(raw).split("\n").some((p) => sentences(p).length >= 4))
  if (reorganize) {
    lines = lines.flatMap((l) => {
      const inline = /^((?:description|descriptif)(?: du poste| de l['’](?:offre|annonce))?)\s*:\s*(\S.*)$/i.exec(l.text)
      if (inline) return [toLine(`${inline[1]} :`), ...sentences(inline[2]).map(toLine)]
      return l.bullet ? [l] : sentences(l.text).map(toLine)
    }).filter((l) => l.text)
  }
  const recruiter = cutAt > 0 ? all.slice(cutAt + 1) : []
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
    if (UNKNOWN.test(norm(value))) {
      if ((l.key === "type" || l.key === "salary") && !labels.has(l.key)) labels.set(l.key, { value, line })
      consumed.add(line)
      if (!l.value) consumed.add(lines[i + 1])
      return
    }
    if (l.key === "title" && isInfinitive(value.split(/\s/)[0]) && value.includes(" ")) return
    // « Poste : » suivi d'une longue phrase, ou « Contrat » dans une phrase : pas une valeur de champ.
    if (l.key !== "salary" && l.key !== "expire" && value.length > 160) return
    if (l.key === "title") titles.push(value)
    if (!labels.has(l.key)) labels.set(l.key, { value, line })
    // Ces lignes ont leur propre champ : inutile de les répéter dans la description.
    const only = value.length < 45
    if (
      ["title", "company", "location", "country", "type", "sector", "salary", "published"].includes(l.key) ||
      (l.key === "expire" && only && findDates(norm(value), now).length === 1) ||
      (l.key === "mail" && /^\S+@\S+$/.test(value)) ||
      (l.key === "link" && /^https?:\/\/\S+$/i.test(value))
    ) {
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
  if (!mail && recruiter.length) {
    const own = findMail(recruiter).best
    if (own) fields.mail = { ...own, confidence: "guess", source: "Adresse personnelle du recruteur : demandez-lui si elle peut être publiée" }
  }
  const link = findLink(lines)
  if (link) fields.link = link

  const { title, company, others } = findTitleCompany(lines, labels, mail?.value ?? "")
  if (others.length && distinct.size < 2) notes.push(`Le texte annonce aussi : ${others.join(", ")}. Publiez une offre par poste.`)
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
  const facts: string[] = []
  const prose: string[] = []
  lines.forEach((original, i) => {
    // « Description : Nous recherchons… » sur la même ligne : seul le texte compte.
    const inline = /^(?:description|descriptif)(?: du poste| de l['’](?:offre|annonce))?\s*:\s*(\S.*)$/i.exec(original.text)
    const line = inline ? toLine(inline[1]) : original
    if (inline) current = "missions"
    if (ADMIN_LINE.test(line.n)) return
    const fact = consumed.has(line) ? undefined : profileFact(line)
    if (fact !== undefined) {
      if (fact) facts.push(fact)
      return
    }
    // « Description : » seul : l'étiquette du formulaire n'apporte rien au candidat.
    if (/^(description|descriptif)( (du poste|de l'offre|de l'annonce))?\s*:?$/.test(line.n)) {
      current = "missions"
      return
    }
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
    if (consumed.has(line)) {
      if (current === "profile" && label && ["expire", "mail", "link", "salary", "published"].includes(label.key)) current = "apply"
      return
    }
    // Une ligne « Date limite : … » ou « Candidature : … » referme la section Profil.
    if (current === "profile" && label && ["expire", "mail", "link", "salary", "start", "published"].includes(label.key)) current = "apply"
    if (current === "profile" && /(envoy|adress|transmett|soumett|merci de|send your|deposer).{0,60}(cv|candidature|dossier|application|resume)|^(nb|n\.b|objet)\b.{0,3}[:.]|^(candidatures?|postul|apply\b|to apply)/.test(line.n)) current = "apply"
    // Après des puces de profil, une phrase sur le contrat, la paie ou le dossier n'est plus une exigence.
    if (current === "profile" && !line.bullet && !label) {
      const kind = classify(line.text)
      if (kind === "apply" || (["contract", "hours", "benefits"].includes(kind) && requirements.length > 0 && lines[i - 1]?.bullet)) current = "apply"
    }
    // Titre déjà repris : la ligne d'accroche identique n'est pas répétée.
    if (i < 3 && title && (GENERIC.test(line.n) || (norm(line.text).includes(norm(title.value)) && line.text.length < title.value.length + 60 && !/[.]$/.test(line.text)))) return
    if (current === "profile") requirements.push(trimValue(line.text))
    else if (/[.!]\s+\p{Lu}/u.test(line.text) || (!line.bullet && /[.!]$/.test(line.text))) {
      const sentences = line.text.split(/(?<=[.!?])\s+(?=\p{Lu})/u)
      const wanted = sentences.filter((x) => PROFILE_SENTENCE.test(norm(x)))
      prose.push(...wanted)
      const rest = sentences.filter((x) => !wanted.includes(x)).join(" ")
      if (rest) description.push(rest)
    } else description.push(line.bullet ? `• ${line.text.replace(/^\d{1,2}[.)]\s+/, "")}` : line.text)
  })
  // Pas de titre « Profil » : les puces qui se lisent comme des exigences y sont déplacées.
  if (!profileExplicit) {
    for (let i = description.length - 1; i >= 0; i--) {
      if (description[i].startsWith("• ") && REQUIREMENT.test(norm(description[i].slice(2)))) requirements.unshift(description.splice(i, 1)[0].slice(2))
    }
  }
  // Exigences écrites à la suite, sans titre ni puce (« Bac+5 en informatique », « Minimum 2 ans d'expérience »…).
  if (!reorganize) {
    const plain = (l: string) => !/^• |[:：]\s*$|@|https?:/.test(l) && l.length < 200 && !/^[^:]{3,40} : /.test(l)
    let at = description.length
    while (at > 0 && (plain(description[at - 1]) || isNeed(description[at - 1]))) at--
    while (at < description.length && !isNeed(description[at])) at++
    const run = description.slice(at)
    if (run.length >= 2 && run.filter(isNeed).length * 2 >= run.length && !run.some((l) => ["apply", "contract"].includes(classify(l)))) {
      requirements.push(...description.splice(at))
      profileExplicit = true
    }
  }
  if (reorganize) {
    const sorted = arrange(lines, consumed, title?.value ?? "")
    description.splice(0, description.length, ...sorted.description)
    requirements.splice(0, requirements.length, ...sorted.requirements)
    prose.length = 0
    if (sorted.requirements.length) profileExplicit = true
  }
  requirements.unshift(...prose)
  requirements.push(...facts)
  if (facts.length || prose.length) profileExplicit = true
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
  const deadlines = new Set(lines.flatMap((l) => (/(date limite|cloture|avant le|au plus tard|dernier delai|deadline)/.test(l.n) ? findDates(l.n, now).slice(-1).map((d) => d.iso) : [])))
  if (deadlines.size > 1) notes.push(`Dates limites différentes dans le texte : ${[...deadlines].map((d) => d.split("-").reverse().join("/")).join(" et ")}.`)
  if (lines.some((l) => /^mise en avant\s*:\s*(oui|yes)/.test(l.n))) notes.push("Le recruteur demande une mise en avant.")
  if (recruiter.length) notes.push(`Coordonnées du recruteur laissées hors de l'annonce : ${recruiter.map((l) => trimValue(l.text.replace(/^[^:]*:/, ""))).filter((x) => !UNKNOWN.test(norm(x))).join(" · ")}.`)
  notes.push(...ambiguities(lines.map((l) => (/[.!?:]$/.test(l.text) ? l.text : `${l.text}.`)).join(" "), { title: fields.title?.value, company: fields.company?.value, mail: fields.mail?.value, type: fields.type?.value }))
  if (expire && expire.value < now.toISOString().slice(0, 10)) notes.push("La date limite trouvée est déjà passée.")
  return { fields, notes }
}
