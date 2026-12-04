// Catalogue unique des prestations ArtiVisio (accueil + page Prestations).
//
// Périmètre : ce qui relève de la carrière et de l'image professionnelle.
// Sites web, hébergement, graphisme d'entreprise et bureautique relèvent de KSTA GROUP
// (partenaire technologique) et ne sont pas vendus ici. Voir docs/STRATEGIE-SITE.md.
//
// PRIX : `price` reste null tant que le montant n'est pas validé par ArtiVisio.
// La page affiche alors « Tarif communiqué sur WhatsApp ». Renseigner un montant
// (ex. "10 000 FCFA") suffit pour l'afficher partout.

export const WHATSAPP_NUMBER = "22508976737"

export type Prestation = {
  slug: string
  group: "etre-vu" | "etre-pret"
  title: string
  promise: string
  forWho: string
  deliverables: string[]
  format: string
  price: string | null
  image?: { src: string; alt: string }
}

export const PRESTATIONS: Prestation[] = [
  {
    slug: "cv-lettre",
    group: "etre-vu",
    title: "CV et lettre de motivation",
    promise: "Un CV clair, moderne et lisible par les logiciels de recrutement, avec sa lettre.",
    forWho: "Vous postulez et n'obtenez pas de réponse.",
    deliverables: [
      "CV au design professionnel, en PDF haute qualité",
      "Optimisé pour les logiciels de tri (ATS)",
      "Version française et/ou anglaise",
      "Lettre de motivation incluse",
      "Révisions incluses",
    ],
    format: "Échanges sur WhatsApp, livraison en PDF",
    price: null,
    image: { src: "/CVpro.webp", alt: "CV professionnel réalisé par ArtiVisio" },
  },
  {
    slug: "linkedin",
    group: "etre-vu",
    title: "Profil LinkedIn",
    promise: "Un profil qui attire les recruteurs au lieu de les faire passer leur chemin.",
    forWho: "Votre profil existe mais personne ne vous contacte.",
    deliverables: [
      "Audit complet du profil",
      "Titre, résumé et expériences réécrits",
      "2 séances de coaching",
      "Stratégie de contenu et de réseau",
      "Suivi pendant 1 mois",
    ],
    format: "2 séances en ligne + suivi",
    price: null,
  },
  {
    slug: "portfolio",
    group: "etre-vu",
    title: "Portfolio en ligne",
    promise: "Votre propre page web pour montrer vos réalisations, partageable en un lien.",
    forWho: "Votre métier se prouve par des projets : design, technique, communication, conseil.",
    deliverables: [
      "Site personnel adapté au mobile",
      "Galerie de vos projets",
      "Page de contact",
      "3 mois d'hébergement et de support offerts",
      "Prise en main pour le mettre à jour",
    ],
    format: "Livré en 2 à 3 semaines",
    price: null,
    image: { src: "/portfolioFemmeBlanc.webp", alt: "Portfolio en ligne réalisé par ArtiVisio" },
  },
  {
    slug: "entretien",
    group: "etre-pret",
    title: "Préparation aux entretiens",
    promise: "Arriver à l'entretien en sachant quoi dire, et comment le dire.",
    forWho: "Vous décrochez des entretiens mais pas le poste.",
    deliverables: [
      "Simulations d'entretien",
      "Retour détaillé après chaque simulation",
      "Gestion du stress",
      "Négociation du salaire",
    ],
    format: "3 séances",
    price: null,
    image: { src: "/entretien.jpg", alt: "Séance de préparation à un entretien" },
  },
  {
    slug: "orientation",
    group: "etre-pret",
    title: "Orientation et transition de carrière",
    promise: "Savoir où aller, et construire le plan pour y arriver.",
    forWho: "Vous hésitez sur votre voie ou voulez changer de métier.",
    deliverables: [
      "Bilan de compétences",
      "Identification de vos motivations",
      "Pistes de métiers et d'opportunités",
      "Plan d'action concret",
    ],
    format: "4 séances",
    price: null,
  },
]

export const GROUPS = {
  "etre-vu": { label: "Être vu", intro: "Les documents et la présence en ligne qui vous font remarquer." },
  "etre-pret": { label: "Être prêt", intro: "Le coaching pour convaincre et choisir la bonne direction." },
} as const

export function whatsappOrderUrl(title: string): string {
  const text = `Bonjour ArtiVisio, je souhaite commander : ${title}.`
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`
}

export function priceLabel(p: Prestation): string {
  return p.price ?? "Tarif communiqué sur WhatsApp"
}
