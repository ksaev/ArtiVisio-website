import { describe, expect, it } from "vitest"
import { cleanPaste, extractOffer, type OfferField } from "../lib/offer-extract"

const NOW = new Date("2026-12-10T09:00:00Z")
const read = (text: string) => {
  const { fields, notes } = extractOffer(text, NOW)
  const v = (k: OfferField) => fields[k]?.value ?? ""
  return { v, fields, notes }
}

describe("annonces réelles, formats variés", () => {
  it("message WhatsApp en gras, sans étiquettes", () => {
    const { v } = read(`🔥 *URGENT* 🔥
*KAYDAN GROUPE* recrute un(e) *Commercial(e) Terrain* (H/F) basé à Abidjan, Cocody.

*Missions :*
- Prospecter de nouveaux clients
- Suivre le portefeuille clients

*Profil :*
- BAC+2 en commerce
- 2 ans d'expérience minimum

Salaire : 200 000 FCFA net + commissions
Envoyez votre CV et LM à recrutement@kaydangroupe.com avant le 20/12/2026.`)
    expect(v("title")).toBe("Commercial(e) Terrain (H/F)")
    expect(v("company")).toBe("KAYDAN GROUPE")
    expect(v("location")).toBe("Abidjan")
    expect(v("countryId")).toBe("ci")
    expect(v("salary")).toBe("200 000 FCFA net + commissions")
    expect(v("expire")).toBe("2026-12-20")
    expect(v("mail")).toBe("recrutement@kaydangroupe.com")
    expect(v("requirements")).toBe("BAC+2 en commerce\n2 ans d'expérience minimum")
    expect(v("description")).toContain("Prospecter de nouveaux clients")
    expect(v("description")).not.toContain("BAC+2")
    expect(v("type")).toBe("") // aucun contrat indiqué : rien d'inventé
  })

  it("annonce administrative en capitales", () => {
    const { v } = read(`AVIS DE RECRUTEMENT
La société SOTRA recrute
UN (01) COMPTABLE SENIOR (H/F)
Lieu de travail : Abidjan
Type de contrat : Contrat à durée indéterminée
MISSIONS
• Tenir la comptabilité générale
• Établir les états financiers
PROFIL RECHERCHÉ
• Bac+4/5 en finance comptabilité
• Maîtrise de SAGE
DOSSIER DE CANDIDATURE
CV, lettre de motivation et copies des diplômes à envoyer à l'adresse : rh@sotra.ci
Date limite de dépôt des dossiers : vendredi 8 janvier 2027 à 16h00`)
    expect(v("title")).toBe("Comptable senior (H/F)")
    expect(v("company")).toBe("SOTRA")
    expect(v("type")).toBe("CDI")
    expect(v("expire")).toBe("2027-01-08")
    expect(v("mail")).toBe("rh@sotra.ci")
    expect(v("sector")).toBe("accounting")
    expect(v("requirements").split("\n")).toHaveLength(2)
    expect(v("description")).toContain("lettre de motivation")
  })

  it("annonce en anglais", () => {
    const { v } = read(`Job Title: Monitoring and Evaluation Officer
Organization: Save the Children
Location: Niamey, Niger
Contract type: Fixed-term (12 months)
Closing date: January 15th, 2027

Key responsibilities
- Lead data collection
- Prepare donor reports

Requirements
- Bachelor degree in statistics
- Fluent in French and English

Apply online: https://www.savethechildren.net/careers/apply?id=4521.`)
    expect(v("title")).toBe("Monitoring and Evaluation Officer")
    expect(v("company")).toBe("Save the Children")
    expect(v("location")).toBe("Niamey")
    expect(v("countryId")).toBe("ne") // et non le Nigeria
    expect(v("type")).toBe("CDD")
    expect(v("expire")).toBe("2027-01-15")
    expect(v("link")).toBe("https://www.savethechildren.net/careers/apply?id=4521")
    expect(v("requirements")).toBe("Bachelor degree in statistics\nFluent in French and English")
  })

  it("publication LinkedIn rédigée, lettres stylisées, date sans année", () => {
    const { v, fields } = read(`𝗡𝗼𝘂𝘀 𝗿𝗲𝗰𝗿𝘂𝘁𝗼𝗻𝘀 !

Dans le cadre du renforcement de ses équipes, Orange Sénégal recherche un Ingénieur Réseaux et Télécoms pour son site de Dakar.

Vos responsabilités :
✅ Superviser le cœur de réseau
✅ Garantir la disponibilité des services

Compétences requises :
✅ Diplôme d'ingénieur en télécoms
✅ 5 ans d'expérience

Contrat : CDI
Merci d'adresser vos candidatures à carrieres [at] orange-sonatel.com au plus tard le 31 décembre.
#emploi #dakar`)
    expect(v("title")).toBe("Ingénieur Réseaux et Télécoms")
    expect(v("company")).toBe("Orange Sénégal")
    expect(v("location")).toBe("Dakar")
    expect(v("countryId")).toBe("sn")
    expect(v("type")).toBe("CDI")
    expect(v("mail")).toBe("carrieres@orange-sonatel.com")
    expect(v("expire")).toBe("2026-12-31")
    expect(fields.expire?.confidence).toBe("guess") // année déduite : à vérifier
    expect(v("sector")).toBe("telecommunications")
  })

  it("candidature par WhatsApp uniquement", () => {
    const { v, notes } = read(`Restaurant Le Mékong recherche une serveuse à Cotonou.
Expérience souhaitée.
Contact WhatsApp : +229 97 00 11 22 33`)
    expect(v("title")).toBe("Serveuse")
    expect(v("company")).toBe("Restaurant Le Mékong")
    expect(v("countryId")).toBe("bj")
    expect(v("mail")).toBe("")
    expect(v("link")).toBe("https://wa.me/2299700112233")
    expect(notes.join(" ")).toContain("WhatsApp")
  })

  it("ne confond pas publication, prise de poste et date limite", () => {
    const { v } = read(`Poste : Chauffeur poids lourd
Entreprise : TRANSCI Logistics
Publié le 02/12/2026
Prise de poste : 15/01/2027
Clôture des candidatures : 22/12/2026
Email : rh@transci.ci`)
    expect(v("expire")).toBe("2026-12-22")
    expect(v("title")).toBe("Chauffeur poids lourd")
    expect(v("sector")).toBe("transport")
  })

  it("ne prend ni les frais ni le chiffre d'affaires pour un salaire", () => {
    const { v } = read(`Offre d'emploi : Directeur commercial
Entreprise réalisant un chiffre d'affaires de 2 000 000 000 FCFA.
Aucun frais de 5 000 FCFA n'est demandé.
CV à : jobs@exemple.ci`)
    expect(v("salary")).toBe("")
  })

  it("signale plusieurs postes et plusieurs e-mails", () => {
    const { v, notes } = read(`Recrutement
Entreprise : SIFCA
Postes à pourvoir :
- Magasinier
- Cariste
- Chef d'équipe
Envoyez votre CV à recrutement@sifca.ci, copie à info@sifca.ci`)
    expect(v("title")).toBe("Magasinier")
    expect(v("mail")).toBe("recrutement@sifca.ci")
    expect(notes.join(" ")).toContain("3 postes")
    expect(notes.join(" ")).toContain("info@sifca.ci")
  })

  it("un stage demandé dans l'expérience ne fait pas de l'offre un stage", () => {
    const { v } = read(`Poste : Juriste
Entreprise : Cabinet KSK
Profil :
- Un stage en cabinet est un atout
Email : cabinet@ksk.ci`)
    expect(v("type")).toBe("")
  })

  it("cabinet qui recrute pour un client, période de candidature", () => {
    const { v } = read(`Cabinet Horizon RH recherche pour son client, une banque de la place, un Chargé d'Affaires PME (H/F).
Poste basé à Abidjan Plateau.
Les candidatures sont recevables du 5 au 20 janvier 2027 à l'adresse suivante : recrut.banque@gmail.com`)
    expect(v("title")).toBe("Chargé d'Affaires PME (H/F)")
    expect(v("company")).toBe("Cabinet Horizon RH")
    expect(v("expire")).toBe("2027-01-20")
  })

  it("postes numérotés, numéro WhatsApp local", () => {
    const { v, notes } = read(`🚨RECRUTEMENT🚨
📌 02 CAISSIÈRES
📌 01 GÉRANT DE MAGASIN
📍 Yopougon
💰 100.000 F CFA/mois
📞 WhatsApp 07 07 08 09 10`)
    expect(v("title")).toBe("Caissières")
    expect(v("salary")).toBe("100.000 F CFA/mois")
    expect(v("link")).toBe("https://wa.me/2250707080910")
    expect(notes.join(" ")).toContain("2 postes")
  })

  it("communiqué administratif : adresse d'information à vérifier", () => {
    const { v, fields } = read(`MINISTERE DE LA SANTE
Avis d'appel à candidatures pour le recrutement de 15 infirmiers diplômés d'État au profit du CHU de Bouaké
Les dossiers sont à déposer au plus tard le 15 janvier 2027 à 12h au secrétariat du CHU.
Pour toute information : 27 31 63 21 90 / info@chubouake.ci`)
    expect(v("title")).toBe("Infirmiers diplômés d'État")
    expect(v("company")).toBe("CHU de Bouaké")
    expect(v("expire")).toBe("2027-01-15")
    expect(fields.mail?.confidence).toBe("guess")
  })

  it("tiret simple et date courte", () => {
    const { v } = read(`Offre de stage - Assistant(e) Juridique
Cabinet : Koné & Associés
Lieu : Lomé
Candidature à contact@kone-associes.tg avant le 5/1/27`)
    expect(v("title")).toBe("Assistant(e) Juridique")
    expect(v("type")).toBe("Stage")
    expect(v("expire")).toBe("2027-01-05")
    expect(v("countryId")).toBe("tg")
  })

  it("texte vide ou sans rapport : rien n'est inventé", () => {
    expect(read("").fields).toEqual({})
    const { v } = read("Bonjour, comment allez-vous ?")
    for (const k of ["mail", "link", "expire", "salary", "countryId", "sector", "type"] as OfferField[]) expect(v(k)).toBe("")
  })

  it("nettoie la mise en forme sans abîmer les adresses", () => {
    expect(cleanPaste("*Poste* : _Chef_ de projet")).toBe("Poste : Chef de projet")
    expect(cleanPaste("drh_ci@nsia_groupe.com")).toBe("drh_ci@nsia_groupe.com")
    expect(cleanPaste("https://lnkd.in/e9_tVktt_a")).toBe("https://lnkd.in/e9_tVktt_a")
  })

  it("reste rapide sur un texte long", () => {
    const t = Date.now()
    extractOffer(("Poste de responsable - à la recherche de candidats : merci d'envoyer 12 - 14 a a a a \n").repeat(180), NOW)
    expect(Date.now() - t).toBeLessThan(1500)
  })
})

const FORM = `Nouvelle offre d'emploi reçue
Informations de l'offre
Titre : Agent commercial indépendant – circuits magnétiques (commission uniquement)
Entreprise : Essai Electric
Localisation : Afrique francophone, à distance
Type de poste : Responsable
Domaine : Commerce & Vente
Niveau : Intermédiaire
Description :
Nous recherchons un agent commercial indépendant pour développer nos ventes. Vous suivez les devis.

Essai Electric fabrique des circuits à Baoding, en Chine. Notre usine transforme 1 500 tonnes par mois.

Cette collaboration est rémunérée uniquement à la commission, sans salaire de base ni revenu garanti. La commission est de 2 % de la valeur FOB de la première commande.

Nous recherchons une expérience en vente industrielle. Présentation des produits sur https://essai-electric.com/products/cores/

Pour postuler en privé, indiquez les marchés que vous couvrez.
Salaire : Non précisé
Années d'expérience : 0-1 an
Niveau d'études : Aucun diplôme requis
Date limite : 2027-01-31
Date publication : 2026-12-30
Mise en avant : Non
Adresse de candidature : jobs@essai-electric.com
Informations du recruteur
Nom et prénoms : Jean Essai
Adresse mail : jean@essai-electric.com
Localisation : Dakar, Sénégal
Numéro de tél : 221770000000`

describe("e-mail du formulaire « Proposer une offre »", () => {
  const check = (text: string) => {
    const { v, notes } = read(text)
    expect(v("title")).toBe("Agent commercial indépendant – circuits magnétiques")
    expect(v("company")).toBe("Essai Electric")
    expect(v("location")).toBe("Afrique francophone (à distance)")
    expect(v("countryId")).toBe("intl")
    expect(v("type")).toBe("Freelance")
    expect(v("sector")).toBe("commerce")
    expect(v("salary")).toBe("Commission uniquement : 2 % de la valeur FOB")
    expect(v("expire")).toBe("2027-01-31")
    expect(v("mail")).toBe("jobs@essai-electric.com")
    expect(v("link")).toBe("") // page produits : pas un moyen de postuler
    expect(v("requirements").split("\n")).toEqual(["Nous recherchons une expérience en vente industrielle.", "Niveau : intermédiaire", "Expérience : 0 à 1 an", "Aucun diplôme requis"])
    expect(v("description")).toMatch(/^Nous recherchons un agent/)
    expect(v("description")).toContain("https://essai-electric.com/products/cores/")
    for (const hidden of ["Jean Essai", "221770000000", "jean@", "Mise en avant", "Date publication", "Informations"]) expect(v("description") + v("requirements")).not.toContain(hidden)
    expect(notes.join(" ")).toContain("Jean Essai")
  }
  it("texte tel quel", () => check(FORM))
  it("avec des puces", () => check(FORM.replace(/^(?=[A-ZÉ][^:\n]{2,25} :)/gm, "• ")))
  it("collé sur une seule ligne", () => check(FORM.replace(/\n+/g, " ")))

  it("sur une seule ligne avec des puces", () => check(FORM.split("\n").filter(Boolean).map((l) => `• ${l}`).join(" ")))

  it("champs « Non précisé » : vides, et adresse personnelle à confirmer", () => {
    const { v, fields } = read(FORM.replace("jobs@essai-electric.com", "Non précisé").replace("2027-01-31", "Non précisé").replace("Commerce & Vente", "Non précisé").replace("0-1 an", "Non précisé"))
    expect(v("expire")).toBe("")
    expect(fields.mail).toMatchObject({ value: "jean@essai-electric.com", confidence: "guess" })
    expect(v("requirements")).not.toContain("Non précisé")
    expect(v("description")).not.toContain("Non précisé")
  })
  it("deux dates limites : la rubrique gagne, l'écart est signalé", () => {
    const { v, notes } = read(FORM.replace("Vous suivez les devis.", "Candidatures avant le 5 janvier 2027."))
    expect(v("expire")).toBe("2027-01-31")
    expect(notes.join(" ")).toContain("05/01/2027 et 31/01/2027")
  })
  it.each([
    ["Technologie & Informatique", "information_technology"], ["Finance & Comptabilité", "accounting"], ["Marketing & Communication", "marketing"],
    ["Stratégie & Management", "consulting"], ["Ressources humaines", "human_resources"], ["Juridique & Droit", "legal"], ["Santé & Médical", "healthcare"],
    ["Industrie & Production", "industry"], ["BTP & Construction", "real_estate"], ["Énergie & Environnement", "energy"], ["Transport & Logistique", "transport"],
    ["Commerce & Vente", "commerce"], ["Éducation & Formation", "education"], ["Tourisme & Hôtellerie", "tourism"], ["Agriculture & Agroalimentaire", "agriculture"],
    ["Fonction publique & Administration", "government"], ["Humanitaire & Développement", "ngo"], ["Art, Design & Médias", "arts"],
  ])("domaine %s", (domaine, id) => {
    expect(read(`Titre : Poste d'essai\nEntreprise : Essai\nDomaine : ${domaine}`).v("sector")).toBe(id)
  })
})
