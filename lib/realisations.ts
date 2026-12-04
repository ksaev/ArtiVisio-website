// Catalogue unique des réalisations ArtiVisio (page /realisations et extrait de l'accueil).
//
// Périmètre : supports de candidature et image professionnelle individuelle uniquement
// (CV, lettres, portfolios personnels). Sites d'entreprise, présentations commerciales et
// identité visuelle corporate relèvent de KSTA GROUP et n'ont pas leur place ici.
//
// Règle de vérité : tous les exemples actuels sont des MODÈLES DE DÉMONSTRATION (noms et
// coordonnées fictifs : 123-456-7890, +212 6 00 00 00 00, 07 01 02 03 04 05…). Ne passer
// `kind` à "client" que pour un vrai client ayant donné son accord écrit de publication.
// Ne jamais ajouter de résultat (« embauché en 2 semaines »…) qui n'est pas documenté.

export type RealisationCategory = "cv" | "lettre" | "portfolio"
export type RealisationKind = "demo" | "client"

export type Realisation = {
  slug: string
  category: RealisationCategory
  kind: RealisationKind
  title: string
  persona: string // nom tel qu'il apparaît sur le document (fictif pour une démo)
  summary: string // une phrase pour la carte
  need: string // le besoin auquel répond le support
  support: string // ce qui a été conçu
  value: string // ce que le livrable apporte
  images: { src: string; alt: string; width: number; height: number }[]
  open?: { href: string; label: string } // document complet ou site en ligne
  service: string // ancre de la prestation correspondante sur /services
}

export const CATEGORY_LABELS: Record<RealisationCategory, string> = {
  cv: "CV",
  lettre: "Lettre de motivation",
  portfolio: "Portfolio en ligne",
}

export const KIND_LABELS: Record<RealisationKind, string> = {
  demo: "Modèle de démonstration",
  client: "Projet client",
}

export const REALISATIONS: Realisation[] = [
  {
    slug: "dossier-rh-samira-benali",
    category: "portfolio",
    kind: "demo",
    title: "Experte RH : CV et portfolio assortis",
    persona: "Samira Benali",
    summary: "Un CV international et son portfolio en ligne, pensés comme une seule identité.",
    need: "Une professionnelle expérimentée qui vise des postes à l'international et veut être trouvée en ligne, pas seulement lue sur papier.",
    support: "Un CV en anglais avec photo, expériences datées et références, et un portfolio web (thème clair et thème sombre) qui reprend le même positionnement.",
    value: "Le recruteur retrouve la même personne, le même titre et le même message partout : sur le CV, sur le site et sur les réseaux.",
    images: [
      { src: "/portfolioFemmeBlanc.webp", alt: "Portfolio en ligne de Samira Benali, thème clair", width: 1900, height: 907 },
      { src: "/portfolioFemmeNoir.webp", alt: "Portfolio en ligne de Samira Benali, thème sombre", width: 1897, height: 908 },
      { src: "/CV-F.webp", alt: "CV en anglais de Samira Benali, Experte RH et Capital humain", width: 1414, height: 2000 },
    ],
    open: { href: "https://samira-benali.artivisio.com/", label: "Visiter le portfolio" },
    service: "portfolio",
  },
  {
    slug: "cv-commercial-franck-olivier",
    category: "cv",
    kind: "demo",
    title: "CV commercial",
    persona: "Franck Olivier",
    summary: "Une mise en page sobre où les compétences commerciales se lisent en un coup d'œil.",
    need: "Un profil commercial et marketing à Abidjan, avec plusieurs expériences courtes à rendre lisibles.",
    support: "Un CV d'une page en frise chronologique : profil, formation, expériences avec réalisations concrètes, compétences et langues.",
    value: "La frise donne de la cohérence à un parcours varié ; les compétences en colonne répondent aux mots clés des offres commerciales.",
    images: [{ src: "/CVP.webp", alt: "CV commercial de Franck Olivier", width: 1414, height: 2000 }],
    open: { href: "/CVP.webp", label: "Voir le CV en grand" },
    service: "cv-lettre",
  },
  {
    slug: "cv-qhse-henri-felix",
    category: "cv",
    kind: "demo",
    title: "CV d'ingénieur QHSE",
    persona: "Henri Felix",
    summary: "Plus de dix ans d'expérience technique, organisés pour être lus en trente secondes.",
    need: "Un ingénieur expérimenté en Côte d'Ivoire, avec un long parcours industriel et une mobilité internationale à mettre en avant.",
    support: "Un CV en deux colonnes : coordonnées, compétences et atouts à gauche ; profil, expériences détaillées et diplômes à droite.",
    value: "Le titre, l'ancienneté et la disponibilité apparaissent dès le premier regard ; chaque poste est résumé en actions vérifiables.",
    images: [{ src: "/images/realisations/CV_HENRI_FELIX.jpg", alt: "CV d'ingénieur QHSE de Henri Felix", width: 1653, height: 2339 }],
    open: { href: "/images/realisations/CV_HENRI_FELIX.jpg", label: "Voir le CV en grand" },
    service: "cv-lettre",
  },
  {
    slug: "cv-chef-de-projet-malick-sow",
    category: "cv",
    kind: "demo",
    title: "CV de chargé de projet",
    persona: "Malick Sow",
    summary: "Un CV à forte présence visuelle pour un profil de gestion de projet.",
    need: "Un chargé de projet à Dakar qui veut se démarquer dans une pile de CV au format classique.",
    support: "Un CV avec photo en médaillon, nom en grand, frise des expériences et niveaux de langue visuels.",
    value: "Le nom et le poste visé restent en mémoire ; les missions sont décrites en verbes d'action propres à la gestion de projet.",
    images: [{ src: "/CVpro.webp", alt: "CV de chargé de projet de Malick Sow", width: 1414, height: 2000 }],
    open: { href: "/CVpro.webp", label: "Voir le CV en grand" },
    service: "cv-lettre",
  },
  {
    slug: "lettre-candidature-spontanee-jean-francois",
    category: "lettre",
    kind: "demo",
    title: "Lettre de candidature spontanée",
    persona: "Jean François",
    summary: "Une lettre adressée à une entreprise précise, sans formule toute faite.",
    need: "Un technicien supérieur en mines et géologie qui postule spontanément auprès d'une grande entreprise ivoirienne.",
    support: "Une lettre d'une page, mise en forme aux couleurs du dossier : destinataire identifié, objet clair, trois paragraphes ciblés.",
    value: "La lettre relie les compétences du candidat au rôle de l'entreprise visée : elle ne pourrait pas être envoyée à une autre.",
    images: [{ src: "/images/realisations/LmPro.jpg", alt: "Lettre de candidature spontanée de Jean François", width: 582, height: 752 }],
    open: { href: "/documents/realisations/Lettre_de_Motivation_jean_francois__.pdf", label: "Ouvrir la lettre (PDF)" },
    service: "cv-lettre",
  },
  {
    slug: "portfolio-developpeur-alex-martin",
    category: "portfolio",
    kind: "demo",
    title: "Portfolio de développeur indépendant",
    persona: "Alex Martin",
    summary: "Un site personnel qui présente un freelance, ses compétences et ses projets.",
    need: "Un développeur indépendant qui doit convaincre des clients et des recruteurs sans passer par un CV papier.",
    support: "Un portfolio web d'une page : présentation, compétences, projets, contact et liens vers GitHub et LinkedIn.",
    value: "Une adresse unique à partager, qui montre le travail au lieu de le décrire.",
    images: [{ src: "/projet-freelance.png", alt: "Portfolio en ligne d'Alex Martin, développeur indépendant", width: 1918, height: 907 }],
    open: { href: "https://alex-martin.artivisio.com", label: "Visiter le portfolio" },
    service: "portfolio",
  },
]

export const realisationsByCategory = (c: RealisationCategory | "all") =>
  c === "all" ? REALISATIONS : REALISATIONS.filter((r) => r.category === c)
