import {
  Award,
  Brain,
  Briefcase,
  Building2,
  FileText,
  FolderOpen,
  ListChecks,
  Mic,
  QrCode,
  type LucideIcon,
} from "lucide-react"

// Source unique de tout ce que la vitrine dit d'ArtiVisio Pro (affiche de l'accueil, annonce).
// Chaque fonction est vérifiée dans le code de la V2 (artivisio-pro-v2) :
// - CV : app/dashboard/cv/nouveau (modèle, profil repris automatiquement, aperçu en direct, PDF) et import du CV actuel ;
// - portfolio : app/dashboard/profil-public (« Partez des informations d'un de vos CV ») ; la mise en
//   ligne publique est une option payante au mois (lib/addons.ts : portfolio-en-ligne, cv-en-ligne) ;
// - documents : app/dashboard/documents et cv (versions exactes conservées, PDF téléchargeable) ;
// - « moins de 5 minutes » : engagement de la direction (01/12/2026), à garder vrai dans le produit.
// Aucun chiffre d'utilisateurs, aucun résultat promis.

export type ProFeature = { icon: LucideIcon; title: string; detail: string; short?: string }

/** Les trois promesses à mettre en avant dans toute promotion d'ArtiVisio Pro. */
export const PRO_PROMISES: ProFeature[] = [
  { icon: FileText, short: "CV créé rapidement", title: "Votre CV, créé rapidement", detail: "Un modèle, votre profil repris, un aperçu en direct, un PDF prêt" },
  { icon: QrCode, short: "Portfolio en moins de 5 min", title: "Transformé en portfolio en moins de 5 min", detail: "À partir de votre CV ; lien et QR code (mise en ligne en option)" },
  { icon: FolderOpen, short: "Documents partout, en un clic", title: "Vos documents partout, en un clic", detail: "CV, lettres et versions envoyées, accessibles où que vous soyez" },
]

export const PRO_PREPARE: ProFeature[] = [
  { icon: Brain, short: "Quiz et simulateur recruteur", title: "Quiz et simulateur recruteur", detail: "Au moins 10 questions par séance, adaptées à votre métier" },
  { icon: Mic, short: "Pitch professionnel", title: "Pitch professionnel", detail: "De 30 s à 1 min : enregistrez-vous, réécoutez, progressez" },
  { icon: Award, short: "Attestations vérifiables", title: "Attestations vérifiables", detail: "Numérotées, en PDF, contrôlables en ligne par un recruteur" },
]

export const PRO_APPLY: ProFeature[] = [
  { icon: Briefcase, short: "Offres adaptées", title: "Offres adaptées", detail: "Classées selon votre métier, vos compétences, votre mobilité" },
  { icon: Building2, short: "Annuaire des entreprises", title: "Annuaire des entreprises", detail: "Des organisations vérifiées, pour candidater en direct" },
  { icon: ListChecks, short: "Suivi des candidatures", title: "Suivi des candidatures", detail: "Le poste, le CV envoyé et vos échanges, au même endroit" },
]

/** Sélection pour l'affiche de l'accueil : 6 fonctions, les trois promesses d'abord, en version courte. */
export const PRO_FEATURES: ProFeature[] = [
  { icon: FileText, title: "Votre CV, créé rapidement", detail: "Un modèle, vos informations, un PDF prêt à envoyer" },
  { icon: QrCode, title: "En portfolio en moins de 5 min", detail: "À partir de votre CV ; lien et QR code avec l'option en ligne" },
  { icon: FolderOpen, title: "Vos documents partout", detail: "Accessibles où que vous soyez, partagés en un clic" },
  { icon: Brain, title: "Quiz et simulateur recruteur", detail: "Questions du métier, mises en situation et QCM" },
  { icon: Award, title: "Attestations vérifiables", detail: "Numérotées et contrôlables en ligne par un recruteur" },
  { icon: Briefcase, title: "Offres adaptées et annuaire", detail: "Les offres qui vous correspondent, les entreprises vérifiées" },
]

// Les montants viennent d'ArtiVisio Pro (lib/pro-prices.ts) : ne jamais les écrire ici.
export const PRO_PRICE = { free: "Version gratuite disponible", period: "/ mois" }
