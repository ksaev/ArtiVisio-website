// URLs publiques de l'écosystème ArtiVisio.
// artivisio.com (ce site) publie les offres ; ArtiVisio Pro (espace membre : CV, candidatures,
// coaching) les synchronise via GET /api/jobs/get-offers — ne pas changer le format de cette route.
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.artivisio.com").replace(/\/$/, "");
export const PRO_URL = (process.env.NEXT_PUBLIC_PRO_URL || "https://www.pro.artivisio.com").replace(/\/$/, "");
export const WHATSAPP_COMMUNITY_URL = "https://chat.whatsapp.com/CwvOp480ovNBnCzKMJ20QG";
export const KSTA_URL = "https://ksta-group.com"

// Destination de l'affiche ArtiVisio Pro de l'accueil (lien fourni par la direction le 01/12/2026).
// Au 01/12/2026, ce lien redirige vers www.pro.artivisio.com, qui sert encore l'ancienne application.
export const PRO_DASHBOARD_URL = process.env.NEXT_PUBLIC_PRO_DASHBOARD_URL || "https://artivisiopro.vercel.app/dashboard"

// Comptes recruteurs : gérés exclusivement dans ArtiVisio Pro (inscription, vérification, offres, candidatures).
// Ce site présente l'offre et redirige ; les liens suivent NEXT_PUBLIC_PRO_URL (application V2 une fois en ligne).
export const PRO_RECRUITER_SIGNUP_URL = `${PRO_URL}/inscription?espace=recruteur`
export const PRO_RECRUITER_URL = `${PRO_URL}/recruteur`
