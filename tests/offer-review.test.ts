import { describe, expect, it } from "vitest"
import { checkAiFields, mergeAi } from "../lib/offer-ai"
import { extractOffer } from "../lib/offer-extract"
import { offerDecisions, sectorYield } from "../lib/offer-decisions"
import { isDuplicate, reviewOffer, type ReviewValues } from "../lib/offer-review"

const now = new Date("2026-12-10T09:00:00Z")
const good: ReviewValues = {
  title: "Comptable (H/F)", company: "SOTRA", location: "Abidjan", countryId: "ci", salary: "", type: "CDI", sector: "accounting",
  expire: "2027-01-08", mail: "rh@sotra.ci", link: "", description: "Tenir la comptabilité générale de l'entreprise. ".repeat(6), requirements: "Bac+4",
}
const codes = (v: Partial<ReviewValues>, existing = [] as { id: number; title: string; company: string; expire: string }[]) =>
  reviewOffer({ ...good, ...v }, { mode: "create", existing, now }).items.map((i) => i.code)

describe("contrôle avant publication", () => {
  it("offre complète : prête", () => {
    expect(reviewOffer(good, { mode: "create", now })).toEqual({ verdict: "ready", items: [] })
  })
  it("bloque les manques et les dates passées", () => {
    expect(codes({ mail: "" })).toContain("channel")
    expect(codes({ expire: "2026-12-01" })).toContain("expired")
    expect(reviewOffer({ ...good, expire: "2026-12-01" }, { mode: "edit", now }).verdict).toBe("ready")
  })
  it("repère l'argent demandé, pas « aucun frais »", () => {
    expect(codes({ description: good.description + "\nFrais de dossier : 10 000 FCFA par Orange Money" })).toContain("money")
    expect(codes({ description: good.description + "\nAucun frais de dossier n'est exigé." })).not.toContain("money")
  })
  it("signale critères, messagerie gratuite, lien court", () => {
    expect(codes({ requirements: "Être âgé de moins de 35 ans" })).toContain("criteria")
    expect(codes({ mail: "sotra@gmail.com" })).toContain("webmail")
    expect(codes({ link: "https://bit.ly/abc" })).toContain("short")
  })
  it("« ni revenu garanti » n'est pas une promesse", () => {
    expect(codes({ description: good.description + "\nSans salaire de base ni revenu garanti." })).not.toContain("promise")
    expect(codes({ description: good.description + "\nRevenus garantis dès le premier mois !" })).toContain("promise")
  })
  it("doublon : seulement parmi les offres ouvertes", () => {
    expect(codes({}, [{ id: 1, title: "COMPTABLE", company: "Sotra", expire: "2027-02-01T23:59:59Z" }])).toContain("duplicate")
    expect(codes({}, [{ id: 1, title: "COMPTABLE", company: "Sotra", expire: "2026-10-01T23:59:59Z" }])).not.toContain("duplicate")
    expect(isDuplicate({ title: "Comptable", company: "A" }, { title: "Comptable", company: "SOTRA" })).toBe(false)
  })
})

describe("lecture IA contrôlée", () => {
  const text = "SOTRA recrute un Comptable à Abidjan. CV à rh@sotra.ci avant le 8 janvier 2027. Salaire : 350 000 FCFA"
  it("rejette ce qui n'est pas dans le texte", () => {
    const ok = checkAiFields({ title: "Comptable", company: "Banque Mondiale", mail: "autre@mail.com", link: "https://sotra.ci/jobs", expire: "2027-02-08", salary: "900 000 FCFA", type: "Intérim", sector: "inconnu", countryId: "ci" }, text, now)
    expect(ok).toEqual({ title: "Comptable", countryId: "ci" })
  })
  it("accepte ce qui y figure", () => {
    const ok = checkAiFields({ company: "SOTRA", mail: "rh@sotra.ci", expire: "2027-01-08", salary: "350000 FCFA" }, text, now)
    expect(ok).toEqual({ company: "SOTRA", mail: "rh@sotra.ci", expire: "2027-01-08", salary: "350000 FCFA" })
  })
  it("ne remplace jamais une valeur explicite, propose l'autre lecture sinon", () => {
    const rules = extractOffer("Poste : Juriste\nEntreprise : KSK\nBasé à Abidjan", now)
    const merged = mergeAi(rules, { title: "Avocat", location: "Bouaké", salary: "100 000 FCFA" }).fields
    expect(merged.title?.value).toBe("Juriste")
    expect(merged.location).toMatchObject({ value: "Abidjan", confidence: "guess", alt: "Bouaké" })
    expect(merged.salary?.by).toBe("ia")
    const near = mergeAi(extractOffer("KAYDAN GROUPE recrute un Comptable (H/F) avant le 20 janvier", now), { company: "KAYDAN", title: "Comptable", expire: "2027-01-20" }).fields
    expect(near.company).toMatchObject({ value: "KAYDAN GROUPE", confidence: "sure" })
    expect(near.expire?.confidence).toBe("guess")
  })
})

describe("décisions du tableau de bord", () => {
  const base = { location: "Abidjan", sector: "sales", posted: "2026-12-08T00:00:00Z", expire: "2027-01-30T23:59:59Z", mail: "a@b.ci", link: "", clickCount: 3, description: "x".repeat(250), requirements: "Bac" }
  const t = now.getTime()
  it("une décision par offre, la plus urgente d'abord", () => {
    const list = offerDecisions([
      { ...base, id: 1, title: "Vendeur", company: "Alpha" },
      { ...base, id: 2, title: "Vendeur (H/F)", company: "ALPHA" },
      { ...base, id: 3, title: "Juriste", company: "Beta", mail: "" },
      { ...base, id: 4, title: "Caissier", company: "Gamma", posted: "2026-11-20T00:00:00Z", clickCount: 0 },
      { ...base, id: 5, title: "Ancien", company: "Delta", expire: "2026-11-01T00:00:00Z", mail: "" },
      { ...base, id: 6, title: "Chauffeur", company: "Eps", requirements: "[]" },
    ], t)
    expect(list.map((d) => [d.id, d.kind])).toEqual([[3, "channel"], [2, "duplicate"], [4, "quiet"], [6, "incomplete"]])
  })
  it("rendement par secteur : deux offres au moins", () => {
    const o = (id: number, sector: string, clickCount: number) => ({ ...base, id, title: "T", company: "C", sector, clickCount })
    expect(sectorYield([o(1, "a", 10), o(2, "a", 5), o(3, "b", 90)])).toEqual([{ sector: "a", count: 2, average: 7.5 }])
  })
})
