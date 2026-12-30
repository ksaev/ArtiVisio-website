// Modèles d'annonces : textes rédigés d'un bloc, messages WhatsApp, anglais, plusieurs postes… et 600 annonces générées.
import { describe, expect, it } from "vitest"
import { extractOffer, norm } from "@/lib/offer-extract"
import { receiptEmail, teamEmail, type OfferSubmission } from "@/lib/offer-mail"
import { DOMAINES, ETUDES, EXPERIENCES, NIVEAUX, TYPES_CONTRAT, TYPES_POSTE, findPhone, readChannel, readForPublicForm } from "@/lib/offer-public-form"
import { reviewOffer } from "@/lib/offer-review"
import { ADS } from "./fixtures/annonces"
import { random, sample } from "./offer-generator"

const NOW = new Date("2026-12-30T09:00:00Z")
const read = (text: string) => {
  const { fields, notes } = extractOffer(text, NOW)
  const v = (k: string) => (fields as Record<string, { value: string } | undefined>)[k]?.value ?? ""
  return { v, notes: notes.join("\n"), lines: v("description").split("\n"), needs: v("requirements").split("\n") }
}

describe("annonce de Yamoussoukro : un seul paragraphe", () => {
  const { v, notes, lines, needs } = read(ADS.yamoussoukro)
  it("reconnaît les faits", () => {
    expect(v("title")).toBe("Agent")
    expect(v("company")).toBe("")
    expect([v("location"), v("countryId"), v("type"), v("expire")]).toEqual(["Yamoussoukro", "ci", "Stage", "2027-01-20"])
    expect(v("salary")).toBe("85 000 FCFA pendant la période d'essai, jusqu'à 180 000 FCFA après confirmation")
  })
  it("sépare les onze missions, les horaires, la paie et le dossier", () => {
    const from = lines.indexOf("Missions :")
    expect(lines.slice(from + 1, lines.indexOf("Horaires :"))).toHaveLength(11)
    expect(lines).toContain("• Nettoyer occasionnellement les bureaux")
    const docs = lines.indexOf("Dossier à fournir :")
    expect(lines.slice(docs + 1, docs + 7)).toEqual(["• CV", "• Lettre de motivation", "• Copie de la CNI", "• Diplômes", "• Extrait de naissance", "• Photo entière"])
  })
  it("range les exigences une par ligne", () => {
    expect(needs).toContain("Maîtriser les réseaux sociaux")
    expect(needs).toContain("Habiter de préférence à Bouaké ou Abidjan")
    expect(needs.join()).not.toMatch(/factures|WhatsApp/)
  })
  it("signale ce qui est flou au lieu de l'inventer", () => {
    for (const s of ["Agent polyvalent", "n'est pas nommé", "Numéro masqué", "aucune adresse", "BEPC", "Contrat à clarifier", "57 h"]) expect(notes).toContain(s)
  })
  it("contrôle : photo entière, pièces d'identité et horaires", () => {
    const base = { title: "", company: "", location: "", countryId: "", sector: "", type: "", salary: "", expire: "", mail: "", link: "", description: v("description"), requirements: "" }
    const codes = reviewOffer(base as never, { mode: "create", now: NOW }).items.map((i) => i.code)
    expect(codes).toEqual(expect.arrayContaining(["sensitive", "identity", "hours"]))
  })
})

type Case = [name: keyof typeof ADS, facts: Record<string, string>, mission?: string, need?: string]
const CASES: Case[] = [
  ["batiplus", { title: "Gestionnaire de stock", company: "BATIPLUS SARL", type: "CDD", salary: "150 000 FCFA net par mois + prime de transport 25 000 FCFA" }, "Tenir les fiches de stock à jour", "Maîtriser Excel"],
  ["clinique", { title: "Infirmière diplômée d'État", company: "Clinique Espoir", type: "CDI" }, "Tenue des dossiers médicaux", "3 ans de pratique"],
  ["hotel", { title: "Réceptionniste", company: "Hôtel Les Cocotiers", location: "Grand-Bassam" }, undefined, "Parler français"],
  ["supermarche", { title: "Caissière", company: "", location: "Yopougon", salary: "90 000 f par mois" }, "Tenir la caisse", "Savoir compter"],
  ["operationsManager", { title: "Operations Manager", type: "CDI", countryId: "gh" }, "Controlling costs", "Strong leadership skills"],
  ["koraTelecom", { title: "Téléconseillers", company: "Kora Télécom", expire: "2027-01-31" }, "Traiter les réclamations", "Le bac est exigé"],
  ["chefChantier", { title: "Chef de chantier", type: "CDD" }, "Commander les matériaux", "Permis B"],
  ["h01", { title: "Community manager freelance", type: "Freelance" }, "Organiser des lives"],
  ["h02", { title: "Coordonnateur(trice) de projet", company: "ONG Terre Verte", location: "Kaolack" }, "Superviser les animateurs", "Maîtrise du wolof"],
  ["h03", { title: "Nounou", company: "", salary: "70 mille par mois" }, "Laver le linge"],
  ["h04", { title: "Chauffeur poids lourd" }, undefined, "Savoir faire la petite mécanique"],
  ["h05", { title: "Chargé de clientèle particuliers", company: "Banque Atlantis Mali" }, "Suivre les impayés"],
  ["h06", { title: "Senior Backend Developer", company: "Paylink" }, "Review code", "Fluent English"],
  ["h07", { title: "Responsable de magasin", company: "MAISON DÉCO", expire: "2027-01-09" }],
  ["h08", { title: "Agents d'entretien (hommes et femmes)", company: "", salary: "3 500 FCFA par jour" }, "Vider les poubelles"],
  ["h09", { title: "Coiffeuse", company: "Salon Belle Étoile" }],
  ["h10", { title: "Assistant(e) comptable stagiaire", company: "FIDEX Audit", type: "Stage" }, "Classer les pièces", "Maîtriser Excel"],
  ["h11", { company: "Lycée Privé Excellence de Porto-Novo", salary: "2 500 FCFA par heure" }, "Corriger les copies", "Avoir déjà enseigné"],
  ["h12", { title: "Serveuse", company: "", salary: "45 000" }],
  ["h13", { title: "Ingénieur(e) HSE", location: "Kédougou" }, "Analyse des incidents", "Anglais courant exigé"],
  ["h14", { title: "", company: "YELO COSMETICS", salary: "40 000 FCFA + commissions jusqu'à 60 000 FCFA" }],
  ["h15", { title: "Assistant vétérinaire H/F", company: "Clinique vétérinaire de Bingerville", type: "CDD" }, "Suivi du stock de médicaments", "Permis A apprécié"],
  ["h16", { title: "Directeur Commercial", company: "" }, "Négocier les partenariats", "Bac+5 en marketing ou commerce"],
  ["k01", { title: "Chauffeurs VTC", salary: "" }, undefined, "Connaître Dakar"], // les 15 000 FCFA sont versés par le chauffeur
  ["k02", { title: "Responsable logistique", company: "SOTRAL" }, "Superviser le dédouanement"],
  ["k03", { title: "Agents de santé communautaire", countryId: "bf", expire: "2027-01-15" }, "Sensibiliser les ménages", "Parler le dioula"],
  ["k04", { title: "Cuisinier", company: "Restaurant Chez Tantie Rose" }, "Respecter l'hygiène"],
  ["k05", { title: "Développeur mobile Flutter", salary: "80 000 FCFA par jour" }, "Corriger les bugs"],
  ["k06", { title: "Responsable qualité", company: "Cabinet de recrutement RH Plus", type: "CDI" }, "Former les opérateurs", "Anglais technique"],
  ["k07", { company: "Mairie de Tivaouane", type: "Stage" }],
  ["k08", { title: "Auxiliaire en pharmacie", company: "Pharmacie Saint Michel", type: "CDD" }, "Conseiller les patients", "Être disponible le samedi"],
  ["k09", { title: "Commerciaux indépendants", company: "", type: "Freelance" }, undefined, "Avoir un smartphone"],
  ["k10", { title: "Finance Officer", type: "CDD", countryId: "gn" }, "Monitor budgets", "At least 3 years of experience"],
  ["k11", { title: "Gardien de nuit", company: "Résidence Les Orchidées" }, "Signaler les incidents"],
  ["k12", { title: "Secrétaire général(e)", company: "Institut Supérieur Polytechnique" }, "Préparer les conseils"],
]

describe("modèles difficiles", () => {
  it.each(CASES)("%s", (name, facts, mission, need) => {
    const { v, lines, needs } = read(ADS[name])
    expect(Object.fromEntries(Object.keys(facts).map((k) => [k, v(k)]))).toEqual(facts)
    if (mission) expect(lines).toContain(`• ${mission}`)
    if (need) expect(needs).toContain(need)
  })
  it("plusieurs postes : le premier sert de titre, les autres sont signalés", () => {
    expect(read(ADS.hotel).notes).toContain("Femmes de chambre, Cuisinier")
    expect(read(ADS.h07).notes).toContain("Vendeuses, Caissier, Agent d'entretien")
    expect(read(ADS.k01).notes).toContain("Mécanicien")
  })
})

describe("600 annonces générées", () => {
  it("faits exacts, missions en liste, profil séparé", () => {
    const rnd = random(2027)
    const wrong: string[] = []
    let missions = 0, listed = 0
    for (let i = 0; i < 600; i++) {
      const { text, truth: t } = sample(rnd)
      const { v, lines } = read(text)
      const bad = (what: string) => wrong.push(`${what} : ${text.slice(0, 160)}`)
      if (norm(v("title")) !== norm(t.title)) bad(`titre ${v("title")}`)
      if (norm(v("company")) !== norm(t.company)) bad(`entreprise ${v("company")}`)
      for (const [k, x] of [["location", t.city], ["countryId", t.country], ["type", t.type], ["expire", t.expire], ["mail", t.mail]]) if (v(k) !== x) bad(`${k} ${v(k)}`)
      const amounts = v("salary").replace(/(\d)[ .](?=\d{3})/g, "$1")
      if (t.salary.length ? !t.salary.every((s) => amounts.includes(s)) : amounts) bad(`salaire ${v("salary")}`)
      const profile = norm(v("requirements"))
      for (const n of t.needs) if (!profile.includes(n)) bad(`profil sans « ${n} »`)
      const items = lines.map((l) => norm(l.replace(/^• /, "")))
      for (const m of t.missions) {
        missions++
        if (items.includes(norm(m))) listed++
        if (profile.includes(norm(m))) bad(`mission dans le profil « ${m} »`)
      }
    }
    expect(wrong).toEqual([])
    expect(listed / missions).toBeGreaterThan(0.98)
  }, 30_000)
})

describe("formulaire public des recruteurs", () => {
  it("remplit tous les champs que l'annonce permet de connaître", () => {
    const { values, origins, contact } = readForPublicForm(ADS.batiplus, NOW)
    expect(values).toMatchObject({ titre: "Gestionnaire de stock", entreprise: "BATIPLUS SARL", localisation: "Bouaké, Côte d’Ivoire", typeContrat: "CDD", typePoste: "Employé", domaine: "Transport & Logistique", niveau: "Intermédiaire", anneesExperience: "2-3 ans", niveauEtudes: "Bac +2 (BTS, DUT)", candidature: "rh@batiplus.ci", dateLimite: "2027-01-15" })
    expect(values.profil).toContain("Titulaire d'un BTS en logistique")
    expect(origins.titre?.kind).toBe("lu")
    expect(origins.niveau).toEqual({ kind: "deduit", why: "D'après l'expérience demandée." })
    expect(contact.mailpro).toBe("rh@batiplus.ci")
  })
  it("déduit avec une raison, sans inventer l'employeur ni l'adresse", () => {
    const { values, origins, contact, notes } = readForPublicForm(ADS.yamoussoukro, NOW)
    expect(values).not.toHaveProperty("entreprise")
    expect(values).toMatchObject({ domaine: "Commerce & Vente", typePoste: "Stagiaire", niveau: "Junior" })
    expect(origins.domaine?.why).toContain("tâches")
    expect(contact).toEqual({}) // numéro masqué
    expect(notes.length).toBeGreaterThan(3)
  })
  it("sans date limite : 30 jours, présentés comme une proposition", () => {
    const { values, origins } = readForPublicForm(ADS.h03, NOW)
    expect([values.dateLimite, origins.dateLimite?.kind]).toEqual(["2027-01-29", "propose"])
    expect([values.anneesExperience, values.typeContrat]).toEqual(["Non précisé", "Non précisé"])
  })
  it("annonce de deux lignes : ni salaire ni qualités dans le titre, pas de faux nom d'entreprise", () => {
    const { values } = readForPublicForm("URGENT! Restaurant à Bouaké cherche serveuse dynamique et souriante, 45 000 F par mois, nourrie. Elle devra prendre les commandes et servir en salle. Appelez Mme Koné au 07 77 77 77 77.", NOW)
    expect(values).toMatchObject({ titre: "Serveuse", salaire: "45 000 F par mois", domaine: "Tourisme & Hôtellerie", candidature: "07 77 77 77 77" })
    expect(values).not.toHaveProperty("entreprise")
  })
  it("retrouve la personne à contacter", () => {
    expect(readForPublicForm(ADS.k01, NOW).contact).toEqual({ noms: "Modou", numero: "77 123 45 67" })
    expect(readForPublicForm(ADS.h09, NOW).contact).toEqual({ noms: "Mme Koné", numero: "0546464646" })
    expect(findPhone("Salaire : 150 000 000 FCFA. Date : 12/01/2027.")).toBe("")
  })
  it("n'utilise que des valeurs proposées par les listes", () => {
    for (const text of Object.values(ADS)) {
      const { values: x, origins } = readForPublicForm(text, NOW)
      for (const [v, list] of [[x.typePoste, TYPES_POSTE], [x.domaine, DOMAINES], [x.niveau, NIVEAUX], [x.anneesExperience, EXPERIENCES], [x.niveauEtudes, ETUDES], [x.typeContrat, TYPES_CONTRAT]] as const) if (v) expect(list).toContain(v)
      expect(Object.keys(origins).sort()).toEqual(Object.keys(x).sort())
    }
  })
  it("moyen de postuler : e-mail, lien, téléphone ou adresse", () => {
    expect(readChannel("CV à rh@test.ci")).toMatchObject({ mail: "rh@test.ci", lien: "", tel: "" })
    expect(readChannel("www.test.ci/emploi")).toMatchObject({ lien: "https://www.test.ci/emploi" })
    expect(readChannel("WhatsApp 07 08 09 10 11")).toMatchObject({ tel: "WhatsApp 07 08 09 10 11", lien: "" })
    expect(readChannel("Immeuble Alpha 2000, 3e étage")).toMatchObject({ surPlace: "Immeuble Alpha 2000, 3e étage" })
  })
})

describe("e-mails", () => {
  const form = (over: Partial<OfferSubmission> = {}): OfferSubmission => {
    const { values: v } = readForPublicForm(ADS.batiplus, NOW)
    return { titre: "", entreprise: "", localisation: "", typeContrat: "", typePoste: "", domaine: "", niveau: "", description: "", profil: "", salaire: "", anneesExperience: "", niveauEtudes: "", dateLimite: "", ...v, ...readChannel(v.candidature ?? ""), datePublication: "2026-12-30", enAvant: false, noms: "Awa Test", numero: "0700000000", mailpro: "awa@exemple.com", local: "", ...over }
  }
  const asText = (html: string) => html.replace(/<(?:br\/?|\/li|\/p|\/h\d|ul)>/g, "\n").replace(/<[^>]+>/g, "").replace(/&#39;/g, "'").replace(/&amp;/g, "&").replace(/^\s+/gm, "")
  it("l'e-mail reçu, collé dans l'administration, redonne la même offre", () => {
    const { v } = read(asText(teamEmail(form(), "AV-1").html))
    expect([v("title"), v("company"), v("type"), v("countryId"), v("expire"), v("mail"), v("sector")]).toEqual(["Gestionnaire de stock", "BATIPLUS SARL", "CDD", "ci", "2027-01-15", "rh@batiplus.ci", "logistics"])
    expect(v("description")).toContain("• Tenir les fiches de stock à jour")
    expect(v("requirements")).toContain("Maîtriser Excel")
    for (const secret of ["Awa", "0700000000", "awa@"]) expect(v("description") + v("requirements")).not.toContain(secret)
  })
  it("échappe ce que le visiteur a saisi", () => {
    expect(teamEmail(form({ titre: "<img src=x>", profil: "<script>" }), "AV-1").html).not.toMatch(/<img|<script/)
  })
  it("l'accusé de réception annonce l'analyse et le contact", () => {
    const { text, subject } = receiptEmail("AV-1")
    expect(subject).toContain("AV-1")
    expect(text).toMatch(/patienter[\s\S]*contacterons/)
  })
})
