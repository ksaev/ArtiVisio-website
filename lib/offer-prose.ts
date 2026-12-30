// Annonce rédigée d'un bloc → missions, profil, horaires, rémunération et dossier séparés (sans IA, sans réseau).
//
// Règles : chaque phrase est rangée une seule fois, aucune n'est supprimée, et seuls le sujet et le verbe
// d'introduction (« La personne recrutée sera chargée de… ») disparaissent quand la phrase devient une liste.

/** Minuscules sans accents, de MÊME longueur que l'original : les positions trouvées valent pour les deux textes. */
export const flat = (s: string) =>
  [...s.normalize("NFC")]
    .map((c) => {
      const b = c.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase()
      return /[’‘`´]/.test(c) ? "'" : b.length === c.length ? b : b.length > c.length ? b.slice(0, c.length) : c
    })
    .join("")

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const clean = (s: string) => capital(s.replace(/[\s\p{Extended_Pictographic}\uFE0F]+$/u, "").replace(/^[\s,;:•–—-]+|[\s,;.:!]+$/g, "").trim())

/* ─────────────────────────── Phrases ─────────────────────────── */

const ABBREVIATION = /(?:^|[\s(])(?:m|mr|mme|mlle|dr|pr|me|ets|ste|st|no|n|art|env|ex|cf|max|min|tel|av|bd|bp|resp|dept|etc|s\.a|s\.a\.r\.l|n\.b|p\.s|c\.v|b\.t\.p)\.$/

/** Découpe en phrases sans couper « M. Koné », « S.A.R.L. », un nombre, une adresse ou un site. */
export function sentences(text: string): string[] {
  const casual = (text.match(/[.!?]\s+\p{Ll}/gu)?.length ?? 0) >= 2 // message sans majuscules
  const out: string[] = []
  let from = 0
  for (const m of text.matchAll(/[.!?…]+(?=\s|\p{Lu}\p{Ll})\s*/gu)) {
    const end = m.index! + m[0].length
    const before = text.slice(from, m.index! + m[0].trimEnd().length)
    const next = text.slice(end)
    if (!next) break
    const glued = !/\s$/.test(m[0])
    if (glued && /\S*[@/]\S*$|www\S*$/.test(before)) continue
    if (!/^["«“(]?\s*[\p{Lu}\d+]/u.test(next) && !casual) continue
    if (/^\.$/.test(m[0].trim()) && ABBREVIATION.test(flat(before)) && !/etc\.$/i.test(before)) continue
    out.push(before.trim())
    from = end
  }
  out.push(text.slice(from).trim())
  return out.filter(Boolean).map(capital)
}

/* ─────────────────────────── Verbes ─────────────────────────── */

const NOT_VERBS = new Set(
  ("papier atelier chantier courrier dossier metier premier premiere dernier caissier cuisinier fer mer hier particulier financier immobilier hotelier hospitalier " +
    "courtier quartier cahier calendrier clavier escalier fichier foyer hiver janvier fevrier loyer mobilier olivier ouvrier panier passager policier pompier poster routier " +
    "saisonnier sentier singulier tablier terrier tiers usager banquier boulanger cancer danger etranger leader manager designer freezer charter ticketing volontiers plancher rocher verger " +
    "cuir loisir avenir plaisir desir soupir devenir souvenir noir soir espoir miroir couloir tiroir trottoir laminoir super hyper inter cher fier entier regulier mensuer reporter laser " +
    "infirmier jardinier plombier serrurier tolier magasinier conseiller chevalier gibier levier palier pilier poirier senior junior").split(" "),
)
const RE_VERBS = /(?:faire|plaire|traire|[eè]ndre|ondre|[ae]indre|joindre|perdre|ordre|mordre|coudre|soudre|mettre|battre|ettre|crire|lire|dire|uire|suivre|vivre|boire|croire|naitre|clore|clure|etre|rompre|vaincre)$/

export function isInfinitive(word: string) {
  const w = flat(word).replace(/^(?:s'|se )/, "")
  if (w.length < 3 || NOT_VERBS.has(w)) return false
  if (/^(?:ordre|desordre|cendre|gendre|encre|maire|affaire|horaire)$/.test(w)) return false
  return /(?:er|ir)$/.test(w) || RE_VERBS.test(w)
}

/** « gérerez », « gérera », « gérez » → « gérer ». null si la conversion n'est pas sûre. */
export function toInfinitive(word: string): string | null {
  const w = word.toLowerCase().normalize("NFC")
  const f = flat(w)
  const fixed: Record<string, string> = { etes: "être", faites: "faire", avez: "avoir", allez: "aller", savez: "savoir", devez: "devoir", pouvez: "pouvoir", voulez: "vouloir", recevez: "recevoir", suivez: "suivre", servez: "servir", connaissez: "connaître", lisez: "lire", voyez: "voir" }
  if (fixed[f]) return fixed[f]
  if (/^(?:chez|assez|nez|rez)$/.test(f)) return null
  const future = /^(.+r)(?:ez|a|ont)$/.exec(w)
  if (future && (/(?:a|ont)$/.test(w) || /[eéèi]r$|[^aeiouyéè]r$/.test(future[1])) && !/^(?:g[ée]r|assur|op[ée]r|pr[ée]par|am[ée]lior|administr|enregistr|montr|entr|rencontr|livr|factur|d[ée]clar|r[ée]par|encadr|inspir|coop[ée]r|collabor|[ée]labor|param[ée]tr|mesur|explor|procur|structur|filtr|centr|intégr|tir|retir|démontr|illustr|offr|ouvr|couvr|découvr|assur|rassur)ez$/.test(w)) {
    const stem = future[1]
    const odd: Record<string, string> = { ser: "être", aur: "avoir", fer: "faire", ir: "aller", devr: "devoir", pourr: "pouvoir", saur: "savoir", verr: "voir", enverr: "envoyer", recevr: "recevoir", percevr: "percevoir", voudr: "vouloir", faudr: "falloir" }
    if (odd[flat(stem)]) return odd[flat(stem)]
    if (/cueiller$/.test(stem)) return stem.replace(/er$/, "ir")
    if (/iendr$/.test(stem)) return stem.replace(/iendr$/, "enir")
    if (/(?:uir|crir|^lir)$/.test(stem)) return `${stem}e`
    if (/[ou]ier$/.test(stem) && /(?:oier|puier|ssuier|nuier)$/.test(stem)) return stem.replace(/ier$/, "yer")
    if (/èr?ner$/.test(stem)) return stem.replace(/è(?=ner$)/, "e")
    if (/èrer$/.test(stem)) return stem.replace(/èrer$/, "érer")
    if (/[eéi]r$/.test(stem)) return stem
    return `${stem}e`
  }
  const m = /^(.+)ez$/.exec(w)
  if (!m) return null
  const s = m[1]
  if (/(?:ten|ven)$/.test(s)) return `${s}ir`
  if (/pren$/.test(s)) return `${s}dre`
  if (/(?:mett|batt|(?<!dem|comm|recomm)(?:end|ond|erd|ord))$/.test(s) && !/(?:recommand|command|accord|abord|bord)$/.test(s)) return `${s}re`
  if (/(?:condu|produ|tradu|rédu|constru|instru|introdu)is$/.test(s)) return s.replace(/s$/, "re")
  if (/criv$/.test(s)) return s.replace(/v$/, "re")
  if (/iss$/.test(s) && !/[aeo]iss$/.test(s)) return s.replace(/ss$/, "r")
  if (/(?:ouvr|offr|cueill)$/.test(s)) return `${s}ir`
  return `${s}er`
}

const PRESENT = new Map<string, string>()
for (const v of ("accompagner accueillir administrer aider analyser animer appliquer apporter assister assurer calculer classer collaborer collecter concevoir conduire conseiller contribuer contrôler coordonner créer définir développer diriger distribuer effectuer élaborer encadrer encaisser enregistrer entretenir établir évaluer exécuter faire former garantir gérer identifier installer livrer maintenir mener mettre négocier nettoyer optimiser organiser participer piloter planifier préparer prendre produire promouvoir proposer prospecter réaliser recevoir rédiger rendre réparer répondre représenter saisir servir suivre superviser signaler respecter surveiller tenir traiter transmettre vendre veiller vérifier").split(" ")) {
  const odd: Record<string, string[]> = {
    accueillir: ["accueille", "accueillent"], concevoir: ["conçoit", "conçoivent"], conduire: ["conduit", "conduisent"], produire: ["produit", "produisent"], faire: ["fait", "font"], mettre: ["met", "mettent"], transmettre: ["transmet", "transmettent"],
    tenir: ["tient", "tiennent"], maintenir: ["maintient", "maintiennent"], entretenir: ["entretient", "entretiennent"], prendre: ["prend", "prennent"], rendre: ["rend", "rendent"], vendre: ["vend", "vendent"], répondre: ["répond", "répondent"],
    recevoir: ["reçoit", "reçoivent"], promouvoir: ["promeut", "promeuvent"], servir: ["sert", "servent"], suivre: ["suit", "suivent"], gérer: ["gère", "gèrent"], mener: ["mène", "mènent"], nettoyer: ["nettoie", "nettoient"],
  }
  const forms = odd[v] ?? (v.endsWith("ir") ? [v.replace(/r$/, "t"), v.replace(/r$/, "ssent")] : [v.replace(/r$/, ""), v.replace(/r$/, "nt")])
  for (const f of forms) PRESENT.set(f, v)
}
const startsPresent = (s: string) => PRESENT.has(firstWord(s).toLowerCase())

/** Décrit la personne, pas une tâche : « être », « savoir », « habiter »… */
const STATE = /^(?:etre|avoir|savoir|posseder|disposer|justifier|maitriser|parler|connaitre|habiter|resider|pouvoir|accepter|aimer|detenir|s'exprimer|faire (?:preuve|montre)|presenter (?:un|une|de)|remplir les conditions|vouloir)\b/
const startsState = (s: string) => STATE.test(flat(s.replace(PARTICLE, "")))
const APPLYING = /^(?:envoyer|deposer|fournir|transmettre|postuler|adresser|soumettre|joindre|faire parvenir|se presenter)\b/

/* ─────────────────────────── Énumérations ─────────────────────────── */

const PARTICLE = /^\s*(?:de\s+|d['’]\s*|à\s+|également\s+|aussi\s+|enfin\s+|notamment\s+|occasionnellement\s+|parfois\s+)*/iu
const SEPARATOR = /\s*[,;]\s*(?:et\s+|puis\s+|ainsi\s+que\s+|ou\s+)?|\s+(?:et|puis|ainsi\s+qu['’]|ainsi\s+que)\s+/giu

/** Coupe aux séparateurs dont la suite satisfait `starts`. Un verbe seul reste avec le suivant (« nettoyer et ranger les bureaux »). */
function splitWhere(text: string, starts: (rest: string) => boolean) {
  const parts: string[] = []
  let from = 0
  for (const m of text.matchAll(SEPARATOR)) {
    const end = m.index! + m[0].length
    if (!starts(text.slice(end))) continue
    const part = text.slice(from, m.index!)
    if (!/\S\s+\S/.test(part.replace(PARTICLE, "").trim())) continue // un seul mot : on attend son complément
    parts.push(part)
    from = end
  }
  parts.push(text.slice(from))
  return parts.map((p) => p.trim()).filter(Boolean)
}

const firstWord = (s: string) => /^(?:s['’]|se\s+)?[\p{L}-]+/iu.exec(s.replace(PARTICLE, ""))?.[0] ?? ""
const startsInfinitive = (s: string) => isInfinitive(firstWord(s))
const infinitives = (tail: string) => splitWhere(tail, startsInfinitive).map((p) => clean(p.replace(/^(?:de\s+|d['’]\s*|à\s+)/iu, "")))

const ACTION_NOUN = /^(?:\S*(?:tion|sion|ment|age|ance|ture)s?|suivi|accueil|ventes?|tenue|saisie|mise|prise|controle|entretien|relances?|conseil|recherche|soins?|paie|caisse|reporting|maintenance|encaissements?|commandes?|inventaires?|planification|montage|organisation|promotion|recouvrement|redaction|veille|supervision|coordination|conduite|livraisons?|tri|reception|pointage|aide|appui|support|diagnostic|analyses?|etudes?|elaboration|developpement|usinage|encadrement|service|preparation|collecte|visites?|depots?|remise|elevage|cuisson|pose|reparations?|dressage|decoupe)\b/
const ARTICLE = /^(?:de\s+la\s+|de\s+l['’]\s*|du\s+|des\s+|de\s+|d['’]\s*|la\s+|le\s+|les\s+|l['’]\s*)/iu
const startsNoun = (s: string) => ARTICLE.test(s) && ACTION_NOUN.test(flat(s.replace(ARTICLE, "")))

const startsConjugated = (s: string) => {
  const w = firstWord(s.replace(/^(?:vous|il|elle|ils|elles)\s+/i, ""))
  return /(?:ez|faites|êtes)$/i.test(w) ? toInfinitive(w) !== null : /r(?:a|ont)$/i.test(w) && w.length > 4
}
function conjugated(tail: string): string[] | null {
  const parts = splitWhere(tail, startsConjugated)
  const out: string[] = []
  for (const part of parts) {
    const p = part.replace(/^(?:vous|il|elle|ils|elles)\s+/i, "")
    const reflexive = /^(?:vous|se|s['’])\s*(?=\p{L})/iu.exec(p)
    const rest = reflexive ? p.slice(reflexive[0].length) : p
    const w = /^[\p{L}-]+/u.exec(rest)?.[0] ?? ""
    const inf = toInfinitive(w)
    if (!inf) return null
    const tail2 = rest.slice(w.length).replace(/^(\s+(?:et|puis|ou)\s+)([\p{L}-]+)(?=\s)/iu, (m, link, verb) => (startsConjugated(verb) ? `${link}${toInfinitive(verb) ?? verb}` : m))
    out.push(clean(`${reflexive ? (/^[aeiouhéèê]/i.test(inf) ? "s'" : "se ") : ""}${inf}${tail2}`))
  }
  return out
}

/* ─────────────────────────── Missions ─────────────────────────── */

/** « accueillir les clients, tenir la caisse… » ou « accueil, tenue de caisse, relances », après un titre « Missions : ». */
export function splitTasks(text: string): string[] {
  const s = text.replace(/[.!]+$/, "")
  if (startsInfinitive(s)) return infinitives(s)
  if (startsNoun(s)) return splitWhere(s, startsNoun).map((p) => clean(p.replace(ARTICLE, "")))
  const bare = s.split(/\s*[,;]\s*(?:et\s+)?/)
  return bare.length >= 3 && !/\(/.test(s) && bare.every((p) => ACTION_NOUN.test(flat(p.replace(ARTICLE, "")))) ? bare.map((p) => clean(p.replace(ARTICLE, ""))) : [clean(s)]
}

const WHO = "(?:il|elle|ils|elles|vous|candidat\\S*(?:\\s+(?:retenu|selectionne|recrute|choisi)\\S*)?|personnes?(?:\\s+\\S+)?|titulaire(?: du poste)?|recrue|agents?|employe\\S*|stagiaires?|collaborat\\S*|postulant\\S*|l'interesse\\S*|profil(?:\\s+(?:retenu|recherche))?)"
const EN_VERB = /^(?:and\s+)?(?:manag|plan|report|prepar|support|lead|develop|ensur|coordinat|monitor|maintain|provid|assist|handl|supervis|conduct|creat|writ|analy[sz]|implement|overs|train|build|deliver|control|organi[sz]|sell|driv|process|review|track|design|mentor|run|keep|serve|answer|contribut|collaborat|draft|prospect|negotiat|test|deploy|clean|cook|welcom|teach)\w*/i
const LEADS = [
  /\b(?:votre|vos|son|sa|ses) (?:roles?|missions?|taches?|travail)\s*:\s*/,
  /\b(?:sera|seront|serez|est|etes|seras)\s+(?:(?:aussi|egalement|notamment|principalement|directement)\s+)?(?:charge\S*|responsables?|amene\S*|appele\S*|en charge)\s+(?:(?:notamment|principalement|entre autres)\s+)?(?=de\b|d'|du\b|des\b|a\b)/,
  /\b(?:aura|auront|aurez|a|avez)\s+(?:(?:notamment|principalement)\s+)?pour\s+(?:principales?\s+)?(?:missions?|taches?|roles?|responsabilites?|objectifs?|fonctions?)(?:\s+(?:principales?|essentielles?))?\s*[:,]?\s*/,
  /\b(?:missions?|taches?|responsabilites?|attributions|activites|roles?|travail|poste)\b[^.:]{0,40}?\s+(?:sont|seront|consistent|consistera|consisteront|consiste|comprennent|incluent|comprend|inclut)\s*(?:(?:notamment|principalement)\s+)?(?:a\s+(?=\S+(?:er|ir|re)\b))?:?\s*/,
  /\b(?:aura|aurez|auront)\s+(?:la charge|la responsabilite|en charge)\s+(?=de\b|d'|du\b|des\b|la |les? |l')/,
  /\bil s'agi(?:t|ra)\s+(?:notamment\s+)?(?=de\b|d')/,
  new RegExp(`\\b${WHO}\\s+(?:devra|devront|devrez|doit|doivent|devez|va|vont|allez|aura a|auront a|aurez a)\\s+(?:(?:notamment|egalement|aussi)\\s+)?`),
]
const TRIVIAL_PREFIX = /^(?:au quotidien|a ce (?:titre|poste)|dans ce cadre|en tant que [^,]{2,60}|ainsi|concretement|chaque jour|le|la|les|l'|une?|et|enfin|egalement|a cet effet|il\/elle|il ou elle|il|elle|ils|elles|vous)?[\s,]*$/

export type Missions = { items: string[]; under: string }

export function readMissions(sentence: string): Missions | null {
  const s = sentence.replace(/[.!]+$/, "")
  const f = flat(s)
  if (/\?$/.test(s)) return null
  const done = (items: string[] | null, prefix: string): Missions | null => {
    if (!items?.length || items.some((i) => i.length < 4)) return null
    const under = TRIVIAL_PREFIX.test(flat(prefix)) || /^\s*(?:le|la|les|l'|une?|nos?|vos|votre|ses|sa|son)\b[^,]*$/.test(flat(prefix)) ? "" : clean(prefix.replace(/[,\s]+(?:le|la|les|l['’]|il\/elle|il ou elle|il|elle|vous)?\s*$/iu, ""))
    return { items, under }
  }
  for (const lead of LEADS) {
    const m = lead.exec(f)
    if (!m) continue
    const tail = s.slice(m.index + m[0].length).trim()
    const prefix = s.slice(0, m.index)
    if (!tail) continue
    const bare = flat(tail.replace(/^(?:de\s+|d['’]\s*|à\s+)/iu, ""))
    if (startsInfinitive(tail)) return STATE.test(bare) || APPLYING.test(bare) ? null : done(infinitives(tail), prefix)
    if (startsNoun(tail) || /^(?:du|des|de la|de l'|la|le|les|l')/.test(flat(tail))) {
      const items = splitWhere(tail, startsNoun)
      if (items.length >= 2 || startsNoun(tail)) return done(items.map((p) => clean(p.replace(ARTICLE, ""))), prefix)
    }
  }
  // « Vous assurerez l'accueil, tiendrez la caisse… » ; « Il assurera… »
  const c = /(?:^|,\s*|\s)(vous|il|elle|ils|elles)\s+(?=(vous\s+)?([\p{L}-]+))/iu.exec(s) ?? /^((?:les?|la)\s+(?:stagiaires?|agents?|candidate?s?|titulaire|recrues?|employée?s?|équipes?)(?:\s+(?:du poste|retenue?s?|recrutée?s?))?)\s+(?=()?([\p{L}-]+r(?:a|ont)(?=\s)))/iu.exec(s)
  if (c && !/(?:\bqu['e]|\bsi|\bdont|\bou|\bquand|\blorsqu['e]|https?:\S*.*)\s*$/.test(flat(s.slice(0, c.index))) && (/ez$|^faites$/i.test(c[3]) ? /^vous$/i.test(c[1]) : /r(?:a|ont)$/i.test(c[3]) && !/^vous$/i.test(c[1]))) {
    const inf = toInfinitive(c[3])
    if (inf && !STATE.test(flat(inf)) && !/^(?:beneficier|percevoir|recevoir|rejoindre|integrer|postuler|envoyer|travailler|souhaiter|aimer|chercher|rechercher|devoir|evoluer|etes|toucher|gagner|adresser|deposer|contacter|falloir)$/.test(flat(inf))) {
      return done(conjugated(s.slice(c.index + c[0].length)), s.slice(0, c.index))
    }
  }
  // « Le titulaire du poste définit la stratégie, anime le réseau et négocie les contrats »
  for (const p of f.matchAll(/(?:^|,\s*)(?:(?:le|la|l')\s*(?!societe|entreprise|clinique|groupe|cabinet|structure|direction|banque|ecole|mairie|ong|hotel|restaurant|projet|formation)[^\s,]+|il\/elle|il ou elle|il|elle)\s+(?=[a-z])/g)) {
    let tail = s.slice(p.index + p[0].length)
    // Le verbe suit le sujet de près : « Le titulaire du poste définit… »
    for (let k = 0; k < 4 && !startsPresent(tail) && /^[^\s,]+\s/.test(tail); k++) tail = tail.replace(/^\S+\s+/, "")
    if (!startsPresent(tail)) continue
    const parts = splitWhere(tail, startsPresent)
    if (parts.length >= 2) return done(parts.map((x) => clean(x.replace(/^[\p{L}]+/u, (w) => PRESENT.get(w.toLowerCase()) ?? w))), s.slice(0, p.index))
  }
  // « You will be responsible for supervising…, planning… and reporting… »
  const en = /\b(?:you|he\/she|she\/he|the (?:[\w-]+ ){1,4}?)\s*(?:will|shall|'ll) (?:be (?:responsible for|in charge of)\s+)?|\bresponsible for\s+|\b(?:duties|responsibilities|tasks) (?:include|are)\s*:?\s*/i.exec(s)

  if (en) {
    const tail = s.slice(en.index + en[0].length)
    const parts = tail.split(/\s*,\s*(?:and\s+)?|\s+and\s+/i)
    const items: string[] = []
    for (const p of parts) EN_VERB.test(p) || !items.length ? items.push(p) : (items[items.length - 1] += `, ${p}`)
    if (EN_VERB.test(tail)) return done(items.map(clean), "")
  }
  return null
}

/* ─────────────────────────── Profil ─────────────────────────── */

const TRAIT = "rigueur|autonomie|dynamisme|polyvalence|creativite|leadership|discretion|ponctualite|honnetete|integrite|reactivite|organisation|adaptabilite|disponibilite|mobilite|motivation|presentation (?:soignee|impeccable)|bon relationnel|aisance|sens (?:de|du|des|d')|esprit (?:de|d')|force de|gout du"
const NEED_LINE = new RegExp(
  "^(?:ou |et )?(?:(?:tres )?(?:bonnes?|bon|excellente?s?|solides?|parfaite|forte|premiere|minimum|une?|la|le)\\s+){0,3}(?:" +
    "bac\\b|bepc\\b|bts\\b|dut\\b|cap\\b|bep\\b|licence\\b|master\\b|diplomee?s?\\b|etudes (?:secondaires|superieures|univ)|ingenieure? (?:en|de)\\b|niveau (?:avance|bac|bepc|bts|d'etudes|licence|master|minimum|\\d)|" +
    "(?:\\+?\\d+|un|deux|trois|quatre|cinq|six|sept|huit|dix) (?:a \\d+ )?(?:ans?|annees?|mois) (?:minimum )?d'exp|\\d+ ans? minimum|(?:au )?minimum \\d+ (?:ans?|annees?|mois)|au moins (?:un|\\d|le |la |bac)|" +
    "experiences?\\b|formation (?:en|de|initiale|superieure|specialisee|technique|bac|minimum|universitaire)\\b|certification (?:en|\\S+ :)|maitrise\\b|connaissances?\\b|notions?\\b|competences?\\b|capacites?\\b|aptitudes?\\b|" +
    "avoir (?:une?|le|la|l'|des|au|de|entre|deja|\\d)|savoir |maitriser |parler |posseder |justifier |disposer |aucun diplome|pas besoin de diplome|sans diplome|secouriste\\b|esprit [a-z]+ique|\\d+\\+ years|good knowledge|fluent|" +
    "gestion (?:des priorites|du (?:stress|temps))|base technique|permis (?:de conduire|[a-e]\\b)|etre (?!paye|remuner|contact|recrut)|titulaires?\\b|adhesion aux valeurs|succes demontre|qualites? ?:|" + TRAIT + ")",
)
/** « Bac+2 en informatique », « Minimum 3 ans d'expérience », « Rigueur, autonomie » : une exigence écrite sans verbe. */
export function looksLikeNeed(sentence: string) {
  const f = flat(sentence).replace(/^[^a-z0-9+]+/, "")
  if (f.length > 190 || !NEED_LINE.test(f) || /(?:assuree|offerte|gratuite|prise en charge|\bfcfa\b)/.test(f)) return false
  return !/^(?:organisation|la |le |une? )/.test(f) || new RegExp(`(?:${QUALITY})|^organisation, |^une? (?:bonne|solide|excellente|parfaite|premiere) `).test(f)
}

const QUALITY = "souhait|exig|obligatoire|requis|atout|avantage|un plus|necessaire|indispensable|appreci|minimum|demand|facultati|imperati|privilegi|prefer|mandatory|required|an asset"
const PROFILE = [
  /^(?:les?|la|l')\s*\S+(?:\s+\S+){0,3}\s+(?:doit|doivent|devra|devront)\s+(?:avoir|etre|savoir|maitriser|justifier|posseder|parler|connaitre|disposer)\b/,
  new RegExp(`^(?:etre |avoir |une? |la |le |l'|les |des )?(?:(?:tres )?(?:premiere|solide|bonnes?|parfaite|excellente?|forte|minimum)\\s+)?(?:experiences?|maitrise|connaissances?|diplome|formation en|niveau|bac\\b|bepc|bts\\b|licence|master|permis|titulaire|anglais|francais|langue|notions?|aisance|knowledge|fluency|degree)\\b.*(?:${QUALITY})`),
  /^(?:titulaires?|diplomee?s?|agee?s?|dotee?s?|detenteurs?|detentrice|de formation|de niveau|issue?s? d)\b/,
  /^(?:il (?:faut|faudra|est (?:imperatif|necessaire|indispensable|souhaitable|obligatoire))|vous (?:etes|avez|justifiez|possedez|disposez|maitrisez|parlez|savez|connaissez|aimez))\b/,
  new RegExp(`\\b${WHO}(?:[^.,]{0,40})?\\s+(?:doit|doivent|devra|devront|devrez|devez|must|should)\\b`),
  /(?:ouvert (?:aux|a tous)|debutants? (?:(?:sont |seront |egalement )*accept|bienvenu|peuvent|admis)|(?:the )?(?:ideal |successful )?candidate (?:must|should|has|will have))/,
  /^nous (?:recherchons|cherchons|voulons|attendons|exigeons|demandons) (?:une? )?(?:personnes?|quelqu'un|profils?|candidats?|des personnes|experience|une experience|une maitrise)\b/,
  /^(?:bonnes? |excellentes? |parfaite |solides? )?(?:maitrise|connaissances?|capacites?|aptitudes?|sens d|rigueur|esprit d|competences?|experience d|qualites?)\b/,
  /^(?:sexe|age|nationalite|langues?|permis|qualites?|savoir-etre)\b/,
]
const NEED = /^(?:bac\b|bepc|bts|dut|licence|master|diplome|cap\b|bep\b|minimum|au moins|\d+ (?:ans?|annees?|mois|years?)|permis|maitrise|connaissances?|bonnes?|excellente?|solide|parfaite|sens d|esprit d|experience|une? (?:bonne|solide|premiere|parfaite|excellente|experience|maitrise|connaissance|diplome|permis|niveau)|anglais|francais|langue|at least|strong|good|proven|a (?:degree|bachelor|master|valid)|fluen|knowledge|rigueur|capacite|aptitude|disponib|mobilite|autonom|ponctu|dynami)/

const tidyNeed = (s: string) => {
  const t = s.replace(/^(?:de\s+|d['’]\s*|à\s+)/iu, "")
  if (/^avoir (?:déjà|\S+ \S+$)/i.test(t)) return clean(t)
  const m = /^(?:avoir|posséder|disposer d['’]|justifier d['’])\s*(?:(?:de\s+)?(une?|des|le|la|les|l['’])\s*)?(?=\p{L}|\d)/iu.exec(t)
  // « avoir des connaissances en… » → « Connaissances en… » ; « avoir entre 25 et 35 ans » reste tel quel.
  if (m && !/^(?:entre|moins|plus|\d+ ans\b(?! d))/.test(flat(t.slice(m[0].length)))) return clean(t.slice(m[0].length))
  return clean(t)
}

export function readProfile(sentence: string): string[] | null {
  const s = sentence.replace(/[.!]+$/, "")
  const f = flat(s)
  if (/\?$/.test(s) || !PROFILE.some((re) => re.test(f))) return null
  const lead = new RegExp(`^(?:[^,]{0,60}?\\b${WHO}(?:[^,]{0,30})?\\s+(?:doit|doivent|devra|devront|devrez|devez)|il (?:faut|faudra)|il est (?:imperatif|necessaire|indispensable|obligatoire) d['e])\\s*`).exec(f)
  if (lead) {
    const tail = s.slice(lead[0].length)
    if (APPLYING.test(flat(tail))) return null
    if (startsInfinitive(tail)) return splitWhere(tail, startsState).flatMap((x) => x.split(/\s+et\s+(?:d['’]\s*|de\s+)?(?=(?:au moins|une? exp[ée]rience|\d+ ans)\b)/i)).map(tidyNeed)
  }
  const en = /^(?:the )?(?:ideal |successful )?candidate (?:must|should|will)? ?(?:have|has|hold)\s+/i.exec(s)
  if (en) return splitNeeds(s.slice(en[0].length).replace(/\s+and\s+(?=be |strong|good|proven|at least|a |fluen|knowledge)/gi, ", "))
  // « Titulaire d'un diplôme d'ingénieur, il/elle justifie de 5 ans d'expérience »
  const third = /,\s*(?:il\/elle|il ou elle|il|elle|le candidat|la candidate)\s+(?:justifie|dispose|poss[èe]de|a|b[ée]n[ée]ficie)\s+(?:de\s+|d['’]\s*)?/iu.exec(s)
  if (third) return [clean(s.slice(0, third.index)), tidyNeed(s.slice(third.index + third[0].length))]
  // « Titulaire d'un BTS, vous justifiez de 2 ans d'expérience et maîtrisez Excel »
  const c = /(?:^|,\s*)vous\s+(?=[\p{L}-]+ez\b|êtes\b)/iu.exec(s)
  if (c) {
    const items = conjugated(s.slice(c.index + c[0].length))
    if (items) return [clean(s.slice(0, c.index)), ...items.map(tidyNeed)].filter(Boolean)
  }
  return splitNeeds(s)
}

/** « Bac+3 en génie civil, 5 ans d'expérience, permis B » : une exigence par ligne, si chaque morceau en est une. */
export function splitNeeds(s: string): string[] {
  if (startsInfinitive(s)) {
    const verbs = splitWhere(s.replace(/[.]+$/, ""), startsState)
    if (verbs.length >= 2) return verbs.map(tidyNeed)
  }
  const parts = s.split(/\s*[,;]\s*(?:et\s+)?/)
  const few = parts.slice(1).filter((p) => NEED.test(flat(p))).length
  return parts.length >= 3 && parts.every((p) => p.length <= 75 && !/[()]/.test(p)) && few * 2 >= parts.length - 1 && !/^(?:les?|la|l'|nous|vous|ils?|elles?|une?)\b/.test(flat(s)) ? parts.map(clean) : [clean(s)]
}

/* ─────────────────────────── Dossier de candidature ─────────────────────────── */

const DOCUMENT = /\b(?:cv|curriculum|lettres?|lm|copies?|diplomes?|cni|carte|extrait|photos?|certificats?|attestations?|casier|passeport|permis|releves?|portfolio|book|references?|demande|pieces?|enveloppe|justificatifs?|acte|cover letter|resume)\b/
const CHANNEL = /\s*,?\s*(?:\bau numero\b|\ba l'adresse\b|\bpar (?:mail|e-?mail|whats?app|courriel|courrier)\b|\bsur (?:whats?app|le|notre)\b|\bvia\b|\bau plus tard\b|\bavant\b|\bau siege\b|\ba l'accueil\b|\ba la (?=gare|reception|direction|boutique|mairie|pharmacie|clinique|librairie|caisse)|\baupres\b|\bau secretariat\b|\ba envoyer\b|\ba deposer\b|\ba transmettre\b|\bou (?:deposer|envoyer|par)\b|\ba\s+(?=\S+@)|\ba\s*:|:\s*(?=\S+@))/

export function readDocuments(sentence: string): { items: string[]; rest: string } | null {
  const s = sentence.replace(/[.!]+$/, "")
  const f = flat(s)
  const verb = /\b(?:envoye[rz]|transmett\S+|adresse[rz]|faire parvenir|depose[rz]|fournir|soumett\S+|compren\S+|compose\S* (?:de|d')|constitue\S* (?:de|d'|des)|comport\S+|contenir|joindre|contient)\s*:?\s*|\b(?:dossiers?(?: de candidature)?|pieces a fournir)\s*:\s*/.exec(f)
  if (!verb) return null
  const from = verb.index + verb[0].length
  const channel = CHANNEL.exec(f.slice(from))
  const list = s.slice(from, channel ? from + channel.index : undefined).replace(/^(?:votre |vos |le |un |les )?dossiers?[^(:,]{0,25}[(:]\s*/i, "").replace(/\)\s*$/, "")
  const items = list.split(/\s*[,;+]\s*(?:et\s+)?|\s+et\s+(?=(?:une?|des?|les?|la|votre|vos|l['’]|d['’])\s?)/iu).map((p) => p.trim()).filter(Boolean)
  if (items.length < 3 || !items.every((p) => DOCUMENT.test(flat(p)))) return null
  const tail = channel ? s.slice(from + channel.index).replace(/^[\s,]+/, "") : ""
  return {
    items: items.map((p) => clean(p.replace(/^(?:(?:une?|des|les?|la|votre|vos|de\s+la|du|d['’]une?)\s+|(?:de\s+)?l['’]\s*)/iu, "").replace(/^(?:d['’]|de )/iu, ""))),
    rest: tail ? `${/^à (?:envoyer|déposer|transmettre)/i.test(tail) ? "Dossier" : "Envoyer le dossier"} ${tail}` : "",
  }
}

/* ─────────────────────────── Classement ─────────────────────────── */

export type Block = "intro" | "missions" | "profile" | "hours" | "contract" | "benefits" | "apply" | "other"

const APPLY = /(?:(?:envoy|adress|transmett|parvenir|depos|soumett|ecrire|ecrivez|contact)\S*.{0,90}(?:\bcv\b|candidature|dossier|lettre|mail|whats?app|@|https?:|numero|adresse|siege|reception)|\bpostule|^pour postuler|^candidatures? (?:a|par|sur|au|en ligne)\b|dossiers?(?: de candidature)? (?:doit|devra|est|sera|compos|constitu|compren|compor|:)|candidatures? .{0,40}(?:accept|recevable|recu|trait|envoy|par |ouverte|spontan)|^contacts?\s*:|\bcv\b.{0,20}(?:\ba\b|:|@)|date limite|dernier delai|^avant le|depot des|pour (?:toute|plus d)\S* information|to apply|send your|apply (?:by|before|to|online|at|via|now|here)|fin des candidatures|^depot (?:au|a|des)\b|^(?:appele[rz]|infoline|inscription|joindre|joignez|ecrire|ecrivez|contacte[rz])\b|se presenter (?:a|au|aux|dans|avec)\b|^(?:venez|passez)\b|\bappelez\b|^tel\b|^a (?:deposer|envoyer|transmettre)\b|applications? (?:should|must|to be)|candidatures? feminine|call |(?:aucun|sans|pas de) (?:frais|paiement)|seul\S* .{0,30}(?:retenu|contact|selectionn))/
const PAY = /(?:salaire|remuner|percevr|\bsalary\b|gratification|indemnit|\bprimes?\b|\bcommissions?\b|\btarif\b|\btjm\b|traitement (?:selon|mensuel|de base)|^paie\b|^paiement\b|\bje paie\b|\bpourboires?\b|^fixe\b|\d ?(?:mille|000) (?:par|\/) ?mois|\bfcfa\b.{0,20}(?:mois|net|brut)|smig)/
const CONTRACT = /(?:\bcontrat\b|\bcdi\b|\bcdd\b|\bcddi\b|\bstage\b|periode d'essai|permanent position|fixed[- ]term|poste a pourvoir|prise de (?:poste|service|fonction)|possibilite d'embauche|date de debut|\brenouvelable)/
const HOURS = /(?:\bhoraires?\b|du (?:lundi|mardi|mercredi|jeudi|vendredi|samedi) au|travail (?:se fait|de|en) (?:\d|equipe|nuit|jour)|de \d{1,2} ?h(?:\d\d)? a \d|gardes? de|\bastreintes?|week-ends?\b|rotation|commence a \d|(?:hybride|remote|teletravail)|temps (?:plein|partiel)|jours? de repos|working hours|full[- ]time|part[- ]time)/
const BENEFITS = /(?:\boffrons|\bproposons|\boffre (?:une?|des|a ses)|beneficie|avantages?\b|assurance|\blogement|transport (?:assure|pris)|formation (?:est |sera )?(?:assuree|continue|offerte|interne|gratuite)|we offer|\bevolution\b|restauration|nourri|repas (?:offert|assure|fourni))/

export function classify(sentence: string): Block {
  const f = flat(sentence)
  if (/\?$/.test(sentence)) return "intro"
  if (/^(?:une? |l')?(?:premiere |solide |bonne )?(?:experience|formation)\b/.test(f) && readProfile(sentence)) return "profile"
  if (looksLikeNeed(sentence) && !APPLY.test(f) && !PAY.test(f)) return "profile"
  if (readDocuments(sentence)) return "apply"
  if (readMissions(sentence)) return "missions"
  if (APPLY.test(f)) return "apply"
  // « … recrute un comptable en CDI à Dakar » : la phrase d'accroche reste entière.
  if (/\b(?:recrut(?:e|ent|ons)|recherch(?:e|ent|ons)|cherch(?:e|ons)|embauch(?:e|ons)|is (?:looking|hiring|seeking|recruiting))\b/.test(f) && !readProfile(sentence)) return "intro"
  if ((readProfile(sentence) || looksLikeNeed(sentence)) && !PAY.test(f)) return "profile"
  if (PAY.test(f) || CONTRACT.test(f)) return "contract"
  if (HOURS.test(f)) return "hours"
  if (BENEFITS.test(f)) return "benefits"
  return "other"
}

export const HEADINGS: Record<Exclude<Block, "profile" | "intro">, string> = {
  missions: "Missions :",
  hours: "Horaires :",
  contract: "Contrat et rémunération :",
  benefits: "Avantages :",
  other: "À savoir :",
  apply: "Pour postuler :",
}

/** Texte rédigé qui mérite d'être réorganisé : une vraie énumération de tâches, ou un long bloc sans rubriques. */
export function needsReorganizing(lines: string[], hasSections: boolean, dense = false) {
  if (dense) return true
  const all = lines.filter((l) => sentences(l).length > 1 || l.length > 160).flatMap(sentences)
  if (lines.flatMap(sentences).some((s) => (readMissions(s)?.items.length ?? 0) >= 3 || (!hasSections && (readMissions(s)?.items.length ?? 0) >= 2))) return true
  // Une annonce entière sur une ou deux lignes, même avec « Missions : » au milieu.
  if ((lines.length <= 4 && all.length >= 5) || lines.some((l) => sentences(l).length >= 5)) return true
  return !hasSections && (all.length >= 5 || (lines.length <= 3 && all.length >= 3))
}

/** Phrase complète (sujet et verbe) plutôt qu'une tâche écrite en style télégraphique. */
export const isStatement = (s: string) =>
  !startsInfinitive(s) && !startsNoun(s) && !ACTION_NOUN.test(flat(s)) && (/^(?:notre|nos|nous|vous|il|elle|on|ce|cette|votre|vos)\b/i.test(flat(s)) || /\s(?:est|sont|sera|a|ont|fabrique|transforme|propose|dispose|compte|emploie|existe|intervient)\s/.test(flat(s)))

/* ─────────────────────────── Points à éclaircir ─────────────────────────── */

const DAYS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"]
/** Amplitude hebdomadaire annoncée (pauses comprises), si les horaires et les jours sont écrits. */
export function weeklyHours(text: string): number | null {
  const f = flat(text)
  const h = /\bde (\d{1,2}) ?(?:h|heures?|:) ?(\d{2})? ?(?:a|-) ?(\d{1,2}) ?(?:h|heures?|:) ?(\d{2})?/.exec(f)
  const d = /\bdu (lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche) au (lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)/.exec(f)
  if (!h || !d) return null
  const span = +h[3] + +(h[4] ?? 0) / 60 - (+h[1] + +(h[2] ?? 0) / 60)
  const days = DAYS.indexOf(d[2]) - DAYS.indexOf(d[1]) + 1
  return span > 0 && days > 0 ? Math.round(span * days * 10) / 10 : null
}

const VAGUE = /^(?:agents?|employee?s?|collaborat(?:eur|rice)s?|personnes?|candidats?|profils?|stagiaires?|assistant(?:e|\(e\))?s?|travailleurs?|ouvriers?|personnel)$/

export function ambiguities(text: string, f: { title?: string; company?: string; mail?: string; type?: string }): string[] {
  const n = flat(text)
  const out: string[] = []
  if (f.title && VAGUE.test(flat(f.title).trim())) {
    const tasks = sentences(text).reduce((k, s) => k + (readMissions(s)?.items.length ?? 0), 0)
    out.push(`Intitulé trop vague (« ${f.title} »).${tasks >= 5 && !/polyvalent/.test(n) ? ` Les missions sont variées : « ${f.title} polyvalent » serait plus clair, à confirmer avec l'employeur.` : " Demandez le nom exact du poste."}`)
  }
  if (!f.company && /\b(?:une?|notre|mon|our) (?:\S+ )?(?:entreprise|societe|structure|client|cabinet|etablissement|supermarche|boutique|magasin|restaurant|hotel|ecole|clinique|company|groupe|ong)\b/.test(n)) out.push("L'employeur n'est pas nommé dans l'annonce : demandez son nom avant de publier.")
  const hidden = /(?:\+?\d[\d ]*)?(?:x{2,}[ .-]?){2,}|\d{2}(?:[ .-]?\*{2}){2,}/i.exec(text)
  if (hidden) out.push(`Numéro masqué (« ${hidden[0].trim()} ») : personne ne pourra appeler, demandez le vrai numéro.`)
  if (!f.mail && /(?:par (?:e-?mail|courriel|mail)|e-?mails? .{0,20}accept)/.test(n)) out.push("Les candidatures par e-mail sont acceptées, mais aucune adresse n'est donnée.")
  const levels = [...new Set([...n.matchAll(/\b(bepc|cepe|cap|bep|bt|bac ?\+ ?\d|bac|bts|licence|master|doctorat)\b/g)].map((m) => m[1].replace(/ /g, "")))]
  const low = levels.find((l) => /^(?:bepc|cepe)$/.test(l))
  const high = levels.find((l) => /^(?:bac\+\d|bts|licence|master|doctorat)$/.test(l))
  if (low && high) out.push(`Niveau d'études à préciser : « ${low.toUpperCase()} » et « ${high.toUpperCase()} » sont très éloignés.`)
  if (f.type === "Stage" && /periode d'essai|apres confirmation|heures supplementaires/.test(n)) out.push("Contrat à clarifier : un stage est annoncé, avec des conditions propres à un emploi (période d'essai, confirmation ou heures supplémentaires).")
  const hours = sentences(text).map(weeklyHours).find((h) => h !== null)
  if (hours && hours > 48) out.push(`Horaires annoncés : environ ${String(hours).replace(".", ",")} h par semaine, pauses comprises. À vérifier avec l'employeur.`)
  return out
}
