// Générateur d'annonces dont les bonnes réponses sont connues : sert à entraîner et à surveiller lib/offer-extract.ts.
// Entreprises, adresses et personnes fictives. Même graine = mêmes annonces.
export type Truth = {
  title: string; company: string; city: string; country: string; type: string; salary: string[]; expire: string; mail: string
  missions: string[]; needs: string[]; style: string
}
export type Sample = { text: string; truth: Truth }

export function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const TITLES = `un comptable;une secrétaire bureautique;un chauffeur livreur;un agent de sécurité;une assistante administrative;un technicien informatique;un gestionnaire de stock;une caissière;un commercial terrain;un magasinier;un électricien bâtiment;une infirmière;un chef de chantier;un cuisinier;une réceptionniste;un responsable des ressources humaines;un community manager;un mécanicien automobile;une hôtesse d'accueil;un superviseur des ventes;un assistant logistique;un développeur web;un professeur de mathématiques;une couturière;un agent commercial;un conducteur de travaux;un auditeur interne;une aide-soignante;un graphiste;un topographe;un frigoriste;un pharmacien;un chargé de clientèle;un juriste d'entreprise;un ingénieur agronome;un opérateur de saisie;une gouvernante;un soudeur;un plombier;un contrôleur de gestion`.split(";")
const COMPANIES = `Sahel Distribution;BATIPLUS SARL;Kora Télécom;Groupe Lagune;Nova Transit;Clinique Espoir;Hôtel Baobab;Agro Savane;TECHNOVA CI;Cabinet Horizon;Ivoire Matériaux;Pharmacie du Marché;École Les Palmiers;Transports Faso;Orizon Finance;Boulangerie Soleil;Delta Énergie;Medina Services`.split(";")
const CITIES: [string, string][] = [["Abidjan", "ci"], ["Bouaké", "ci"], ["Yamoussoukro", "ci"], ["San-Pédro", "ci"], ["Korhogo", "ci"], ["Dakar", "sn"], ["Thiès", "sn"], ["Lomé", "tg"], ["Cotonou", "bj"], ["Ouagadougou", "bf"], ["Bobo-Dioulasso", "bf"], ["Bamako", "ml"], ["Niamey", "ne"], ["Douala", "cm"], ["Libreville", "ga"], ["Conakry", "gn"]]
// [infinitif, nom d'action, « vous » au futur, « vous » au présent]
const MISSIONS: [string, string, string, string][] = [
  ["accueillir les clients", "l'accueil des clients", "accueillerez les clients", "accueillez les clients"],
  ["tenir la caisse", "la tenue de la caisse", "tiendrez la caisse", "tenez la caisse"],
  ["gérer les stocks", "la gestion des stocks", "gérerez les stocks", "gérez les stocks"],
  ["préparer les commandes", "la préparation des commandes", "préparerez les commandes", "préparez les commandes"],
  ["suivre les paiements et les relances", "le suivi des paiements en retard", "suivrez les paiements et les relances", "suivez les paiements et les relances"],
  ["rédiger les rapports d'activité", "la rédaction des rapports d'activité", "rédigerez les rapports d'activité", "rédigez les rapports d'activité"],
  ["répondre aux appels téléphoniques", "le traitement des appels téléphoniques", "répondrez aux appels téléphoniques", "répondez aux appels téléphoniques"],
  ["établir les factures", "l'établissement des factures", "établirez les factures", "établissez les factures"],
  ["organiser les livraisons", "l'organisation des livraisons", "organiserez les livraisons", "organisez les livraisons"],
  ["encadrer une équipe de cinq personnes", "l'encadrement d'une équipe de cinq personnes", "encadrerez une équipe de cinq personnes", "encadrez une équipe de cinq personnes"],
  ["entretenir le matériel", "l'entretien du matériel", "entretiendrez le matériel", "entretenez le matériel"],
  ["mettre à jour la base de données", "la mise à jour de la base de données", "mettrez à jour la base de données", "mettez à jour la base de données"],
  ["prospecter de nouveaux partenaires", "la prospection de nouveaux partenaires", "prospecterez de nouveaux partenaires", "prospectez de nouveaux partenaires"],
  ["contrôler la qualité des produits", "le contrôle de la qualité des produits", "contrôlerez la qualité des produits", "contrôlez la qualité des produits"],
  ["classer les dossiers et les archives", "le classement des dossiers et des archives", "classerez les dossiers et les archives", "classez les dossiers et les archives"],
  ["animer les réseaux sociaux", "l'animation des réseaux sociaux", "animerez les réseaux sociaux", "animez les réseaux sociaux"],
  ["assurer la sécurité du site", "la surveillance du site", "assurerez la sécurité du site", "assurez la sécurité du site"],
  ["conduire le véhicule de service", "la conduite du véhicule de service", "conduirez le véhicule de service", "conduisez le véhicule de service"],
  ["nettoyer et ranger les locaux", "le nettoyage des locaux", "nettoierez et rangerez les locaux", "nettoyez et rangez les locaux"],
  ["participer aux réunions d'équipe", "la participation aux réunions d'équipe", "participerez aux réunions d'équipe", "participez aux réunions d'équipe"],
  ["vendre les produits de la gamme", "la vente des produits de la gamme", "vendrez les produits de la gamme", "vendez les produits de la gamme"],
  ["rendre compte à la direction", "la transmission des résultats à la direction", "rendrez compte à la direction", "rendez compte à la direction"],
]
// [phrase, mots qui doivent se retrouver dans le profil]
const NEEDS: [string, string][] = [
  ["Le candidat doit avoir un BTS en gestion.", "bts en gestion"], ["Il faut maîtriser Excel et Word.", "excel et word"], ["Une expérience de 2 ans est exigée.", "experience de 2 ans"],
  ["Être titulaire du permis B est un atout.", "permis b"], ["La maîtrise du français est obligatoire.", "maitrise du francais"], ["Vous avez au moins 3 ans d'expérience.", "3 ans d'experience"],
  ["Les candidats doivent être ponctuels et organisés.", "ponctuels et organises"], ["Vous justifiez d'une licence et parlez anglais.", "licence"], ["La connaissance de Sage serait un plus.", "sage"],
  ["Le niveau bac est requis.", "niveau bac"], ["Il faudra savoir travailler sous pression.", "travailler sous pression"], ["Les débutants sont acceptés.", "debutants"],
  ["Une première expérience dans la vente est souhaitée.", "premiere experience dans la vente"], ["Nous recherchons une personne honnête et motivée.", "honnete et motivee"], ["Titulaire d'un CAP, vous maîtrisez la lecture de plans.", "lecture de plans"],
]
const MONTHS = "janvier février mars avril mai juin juillet août septembre octobre novembre décembre".split(" ")

export function sample(rnd: () => number): Sample {
  const pick = <T,>(a: readonly T[]) => a[Math.floor(rnd() * a.length)]
  const some = <T,>(a: readonly T[], n: number) => [...a].sort(() => rnd() - 0.5).slice(0, n)
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
  const list = (a: string[]) => `${a.slice(0, -1).join(", ")} et ${a[a.length - 1]}`

  const title = pick(TITLES), company = pick(COMPANIES), [city, country] = pick(CITIES)
  const feminine = title.startsWith("une ")
  const day = 1 + Math.floor(rnd() * 28), month = 1 + Math.floor(rnd() * 6)
  const p2 = (n: number) => String(n).padStart(2, "0")
  const expire = `2027-${p2(month)}-${p2(day)}`
  const date = pick([`${day} ${MONTHS[month - 1]} 2027`, `${p2(day)}/${p2(month)}/2027`, `${p2(day)}-${p2(month)}-2027`, `${day}${day === 1 ? "er" : ""} ${MONTHS[month - 1]} 2027`])
  const mail = `${pick(["recrutement", "rh", "emploi", "contact", "jobs"])}@${company.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/[^a-z]/g, "")}.${pick([country, "com"])}`

  const missions = some(MISSIONS, 3 + Math.floor(rnd() * 5))
  const who = feminine ? "Elle" : "Il"
  const [form, missionText] = pick([
    [0, `La personne recrutée sera chargée de ${list(missions.map((m) => m[0]))}.`],
    [0, `Le candidat retenu aura pour missions de ${list(missions.map((m) => m[0]))}.`],
    [0, `${who} devra ${list(missions.map((m) => m[0]))}.`],
    [0, `Vos missions seront de ${list(missions.map((m) => m[0]))}.`],
    [0, `Le poste consiste à ${list(missions.map((m) => m[0]))}.`],
    [0, `Vous serez amené(e) à ${list(missions.map((m) => m[0]))}.`],
    [0, `${who} va ${list(missions.map((m) => m[0]))}.`],
    [0, `Sous l'autorité du directeur, le titulaire du poste sera chargé de ${list(missions.map((m) => m[0]))}.`],
    [1, `${who} sera responsable de ${list(missions.map((m) => m[1]))}.`.replace(/de le /g, "du ").replace(/de les /g, "des ")],
    [1, `Ses tâches principales sont : ${list(missions.map((m) => m[1]))}.`],
    [2, `Vous ${list(missions.map((m) => m[2]))}.`],
    [2, `Au quotidien, vous ${list(missions.map((m) => m[2]))}.`],
    [3, `Vous ${list(missions.map((m) => m[3]))}.`],
  ] as [number, string][])

  const contract = pick<[string, string]>([
    ["CDI", "Le poste est à pourvoir en CDI."], ["CDD", "Contrat : CDD de 6 mois renouvelable."], ["CDD", "Nous proposons un CDD d'un an pouvant déboucher sur un CDI."],
    ["Stage", "Le contrat sera un stage de 6 mois renouvelable en CDD."], ["CDI", "Il s'agit d'un contrat à durée indéterminée."], ["CDD", "Type de contrat : contrat à durée déterminée."], ["", ""],
  ])
  const a = 80_000 + Math.floor(rnd() * 40) * 5_000, b = a + 50_000 + Math.floor(rnd() * 6) * 10_000
  const money = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, pick([" ", "."]))
  const pay = pick<[string[], string]>([
    [[`${a}`], `Le salaire est de ${money(a)} FCFA par mois.`], [[`${a}`, `${b}`], `La rémunération varie entre ${money(a)} et ${money(b)} FCFA selon l'expérience.`],
    [[`${a}`, `${b}`], `Le salaire est fixé à ${money(a)} FCFA pendant la période d'essai et pourra atteindre ${money(b)} FCFA après confirmation.`],
    [[`${a}`, "25000"], `Salaire de ${money(a)} FCFA net et une prime de transport de 25 000 FCFA.`], [[`${a}`], `Vous percevrez ${money(a)} F CFA brut mensuel.`], [[], "Le salaire est à discuter."], [[], ""],
  ])
  const needs = some(NEEDS, 2 + Math.floor(rnd() * 3))
  const place = pick(["base", "loc", "intro"] as const)
  const intro = pick([
    `${company}${place === "intro" ? `, basée à ${city},` : ""} recrute ${title}${place === "base" ? ` à ${city}` : ""}.`,
    `Dans le cadre du renforcement de son équipe, ${company} recherche ${title}${place !== "loc" ? ` pour son agence de ${city}` : ""}.`,
    `La société ${company}${place === "intro" ? ` de ${city}` : ""} cherche ${title}${place === "base" ? ` basé${feminine ? "e" : ""} à ${city}` : ""}.`,
    `Urgent ! ${company} recrute ${title}${place !== "loc" ? ` à ${city}` : ""} pour renforcer ses activités.`,
  ])
  const hours = pick(["Les horaires sont de 8h à 17h du lundi au vendredi.", "Le travail se fait de 7h30 à 16h30, du lundi au samedi.", "Repos le dimanche, travail en équipe de jour et de nuit.", ""])
  const benefits = pick(["L'entreprise offre une assurance maladie et le transport.", "Avantages : assurance santé, cantine et formation continue.", ""])
  const apply = pick([
    `Merci d'envoyer votre CV et votre lettre de motivation à ${mail} avant le ${date}.`, `Envoyez CV, lettre de motivation, copie des diplômes et photo d'identité à ${mail} au plus tard le ${date}.`,
    `Le dossier doit comprendre un CV, une copie de la CNI et une attestation de travail, à envoyer à ${mail} avant le ${date}.`, `Pour postuler, écrivez à ${mail}. La date limite est fixée au ${date}.`,
    `Les candidatures sont reçues à l'adresse ${mail} jusqu'au ${date}.`,
  ])
  const fee = rnd() < 0.3 ? "Aucun frais n'est demandé." : ""

  const middle = [missionText, ...needs.map((n) => n[0]), contract[1], pay[1], hours, benefits, place === "loc" ? `Lieu de travail : ${city}.` : ""].filter(Boolean)
  const style = pick(["bloc", "bloc mélangé", "paragraphes", "sans majuscules", "rubriques", "whatsapp", "puces"])
  const T = title.replace(/^une? /, "")
  let text: string
  if (style === "bloc") text = [intro, ...middle, apply, fee].filter(Boolean).join(" ")
  else if (style === "bloc mélangé") text = [intro, ...[...middle, apply, fee].filter(Boolean).sort(() => rnd() - 0.5)].join(" ")
  else if (style === "paragraphes") text = [intro, ...middle, apply, fee].filter(Boolean).join("\n\n")
  else if (style === "sans majuscules") text = [intro, ...middle, apply].filter(Boolean).map((s) => s.charAt(0).toLowerCase() + s.slice(1)).join(" ").replace(/^./, (c) => c)
  else if (style === "rubriques")
    text = `${T.toUpperCase()}\nEntreprise : ${company}\nLieu : ${city}\n${contract[1] ? `Contrat : ${contract[0]}\n` : ""}${pay[1] ? `${pay[1]}\n` : ""}\nMISSIONS\n${missions.map((m) => cap(m[0])).join("\n")}\n\nPROFIL\n${needs.map((n) => n[0]).join("\n")}\n\nCANDIDATURE\n${apply}`
  else if (style === "whatsapp")
    text = `🔥 *RECRUTEMENT* 🔥\n*${company}* recrute *${title}* 📍 ${city}\n${middle.filter((s) => !s.startsWith("Lieu")).map((s) => `👉 ${s}`).join("\n")}\n📩 ${apply}`
  else text = `Offre d'emploi : ${cap(T)}\n${company} - ${city}\n\nMissions :\n${missions.map((m) => `- ${m[0]}`).join("\n")}\nProfil recherché :\n${needs.map((n) => `- ${n[0]}`).join("\n")}\n${contract[1]}\n${pay[1]}\n${apply}`

  const plain = style === "rubriques" || style === "puces"
  return {
    text,
    truth: {
      title: T, company, city, country, type: contract[0], salary: pay[0], expire, mail, style,
      missions: missions.map((m) => (plain ? m[0] : form === 1 ? m[1].replace(/^(?:la |le |les |l')/, "") : m[0])),
      needs: needs.map((n) => n[1]),
    },
  }
}
