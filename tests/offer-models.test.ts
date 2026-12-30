// Modèles d'annonces : textes rédigés d'un bloc, messages WhatsApp, anglais, plusieurs postes… et 600 annonces générées.
import { describe, expect, it } from "vitest"
import { extractOffer, norm } from "@/lib/offer-extract"
import { readForPublicForm } from "@/lib/offer-public-form"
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
  ["h03", { title: "Nounou sérieuse", company: "", salary: "70 mille par mois" }, "Laver le linge"],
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
  it("remplit les listes du formulaire", () => {
    const { values } = readForPublicForm(ADS.batiplus, NOW)
    expect(values).toMatchObject({ titre: "Gestionnaire de stock", entreprise: "BATIPLUS SARL", localisation: "Bouaké", typePoste: "Employé", domaine: "Transport & Logistique", niveau: "Intermédiaire", anneesExperience: "2-3 ans", niveauEtudes: "Bac +2 (BTS, DUT)", mail: "rh@batiplus.ci", dateLimite: "2027-01-15" })
    expect(values.description).toContain("Profil recherché :\n• Titulaire d'un BTS en logistique")
  })
  it("laisse vide ce que l'annonce ne dit pas", () => {
    const { values, notes } = readForPublicForm(ADS.yamoussoukro, NOW)
    expect(values).not.toHaveProperty("entreprise")
    expect(values).not.toHaveProperty("mail")
    expect(notes.length).toBeGreaterThan(3)
  })
  it("n'utilise que des valeurs proposées par le formulaire", async () => {
    const { readFileSync } = await import("node:fs")
    const page = readFileSync("app/add-offres/page.tsx", "utf8")
    for (const text of Object.values(ADS)) {
      const { values: x } = readForPublicForm(text, NOW)
      for (const s of [x.typePoste, x.domaine, x.niveau, x.anneesExperience, x.niveauEtudes]) if (s) expect(page).toContain(`"${s}"`)
    }
  })
  it("un texte déjà rangé reste identique quand on le relit", () => {
    const once = readForPublicForm(ADS.batiplus, NOW).values.description!
    const again = readForPublicForm(once, NOW).values.description!
    for (const l of once.split("\n").filter((x) => x.startsWith("• "))) expect(again).toContain(l)
  })
})
