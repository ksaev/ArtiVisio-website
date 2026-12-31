// E-mails de la page /add-offres : la proposition pour l'équipe et l'accusé de réception pour le recruteur.
// Les libellés « Champ : valeur » sont ceux que lit lib/offer-extract.ts : l'e-mail collé dans l'administration remplit la fiche.
import { escapeHtml as e, escapeMultiline } from "./security"

/** Boîte unique de l'équipe : offres et messages y arrivent ensemble. */
export const TEAM_MAILBOX = "contact@artivisio.com"
/** L'expéditeur est le compte SMTP configuré : en changer dans les variables suffit, sans toucher au code. */
export const mailSender = (name: string, account: string | undefined, fallback: string) => ({ name, address: account?.includes("@") ? account : fallback })

export type OfferSubmission = {
  titre: string; entreprise: string; localisation: string; typeContrat: string; typePoste: string; domaine: string; niveau: string
  description: string; profil: string; salaire: string; anneesExperience: string; niveauEtudes: string; dateLimite: string; datePublication: string
  enAvant: boolean; mail: string; lien: string; tel: string; surPlace: string; noms: string; numero: string; mailpro: string; local: string
}

const or = (v: string) => v || "Non précisé"
const shell = (title: string, body: string) =>
  `<div style="background:#fcfaf6;padding:24px 12px;font-family:Arial,Helvetica,sans-serif;color:#2b2016;line-height:1.6"><div style="max-width:640px;margin:0 auto;background:#ffffff;border:1px solid #ecdfcf;border-radius:16px;padding:28px"><h2 style="margin:0 0 16px;font-size:20px;color:#7c3a0a">${title}</h2>${body}</div></div>`

export function teamEmail(f: OfferSubmission, reference: string) {
  const li = (label: string, value: string) => `<li><strong>${label} :</strong> ${e(or(value))}</li>`
  const channel = [f.mail && li("Adresse de candidature", f.mail), f.lien && li("Lien de candidature", f.lien), f.tel && li("Téléphone de candidature", f.tel), f.surPlace && li("Candidature sur place", f.surPlace)].filter(Boolean).join("") || li("Adresse de candidature", "")
  return {
    subject: `Nouvelle offre d'emploi : ${f.titre} [${reference}]`,
    html: shell("Nouvelle offre d'emploi reçue", `
      <h3>Informations de l'offre</h3>
      <ul>
        ${li("Titre", f.titre)}${li("Entreprise", f.entreprise)}${li("Localisation", f.localisation)}${li("Type de contrat", f.typeContrat)}
        ${li("Domaine", f.domaine)}${li("Niveau", f.niveau)}${li("Salaire", f.salaire)}${li("Années d'expérience", f.anneesExperience)}
        ${li("Niveau d'études", f.niveauEtudes)}${li("Date limite", f.dateLimite)}${li("Date publication", f.datePublication)}
        <li><strong>Mise en avant :</strong> ${f.enAvant ? "Oui" : "Non"}</li>
        ${channel}
      </ul>
      <p><strong>Description :</strong><br/>${escapeMultiline(f.description)}</p>
      ${f.profil ? `<p><strong>Profil recherché :</strong><br/>${f.profil.split(/\r?\n/).filter((l) => l.trim()).map((l) => `• ${e(l.replace(/^[•\-*\s]+/, ""))}`).join("<br/>")}</p>` : ""}
      <h3>Informations du recruteur</h3>
      <ul>${li("Référence", reference)}${li("Nom et prénoms", f.noms)}${li("Adresse mail", f.mailpro)}${li("Numéro de tél", f.numero)}${f.typePoste ? li("Type de poste", f.typePoste) : ""}${f.local ? li("Localisation", f.local) : ""}</ul>`),
  }
}

/** Texte fixe : rien de ce que le visiteur a écrit n'est renvoyé, pour que ce message ne serve pas à du courrier indésirable. */
export function receiptEmail(reference: string) {
  const lines = [
    "Bonjour,",
    "Nous avons bien reçu votre offre d'emploi. Merci de votre confiance.",
    "Notre équipe l'analyse avant toute publication. Merci de patienter pendant cette analyse : nous vous contacterons pour vous dire si l'offre est publiée ou si nous avons besoin d'une précision.",
    `Votre référence : ${reference}`,
    "La publication est gratuite. Pour corriger ou compléter votre offre, répondez simplement à ce message.",
    "L'équipe ArtiVisio",
  ]
  return {
    subject: `Votre offre est bien arrivée [${reference}]`,
    html: shell("Votre offre est bien arrivée", lines.map((l) => `<p style="margin:0 0 14px">${l}</p>`).join("")) + `<p style="text-align:center;font-family:Arial,sans-serif;font-size:12px;color:#7d6b5a">Vous n'avez pas envoyé d'offre ? Ignorez ce message.</p>`,
    text: `${lines.join("\n\n")}\n\nVous n'avez pas envoyé d'offre ? Ignorez ce message.`,
  }
}
