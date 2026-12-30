import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { hashSync } from "bcryptjs"

process.env.JWT_SECRET = "secret-de-test-sans-valeur-0123456789abcdef"
const SECRET = "secret-de-liaison-local-sans-valeur-0123456789"
process.env.CENTRAL_LINK_SECRET = SECRET

type Row = { id: string; staffId: string; name: string; email: string; permissions: string[]; checkedAt: Date; expiresAt: Date; revokedAt: Date | null }
const sessions = new Map<string, Row>()
const account = { email: "admin@tests.test", role: "admin", password: hashSync("motdepasse", 4) }
vi.mock("@/lib/prisma", () => ({
  prisma: {
    administrateur: { findUnique: async ({ where }: any) => (where.email === account.email ? account : null) },
    adminLog: { create: async () => ({}) },
    adminSession: {
      create: async ({ data }: any) => void sessions.set(data.id, { revokedAt: null, ...data }),
      deleteMany: async () => ({ count: 0 }),
      findUnique: async ({ where }: any) => sessions.get(where.id) ?? null,
      updateMany: async ({ where, data }: any) => {
        const s = sessions.get(where.id)
        if (!s || ("revokedAt" in where && s.revokedAt)) return { count: 0 }
        Object.assign(s, data)
        return { count: 1 }
      },
    },
  },
}))

import { ADMIN_COOKIE, getAdmin, openCentraleSession, requireAdmin, signAdminToken } from "@/lib/auth"
import { linkHeaders, signLink, verifyLink } from "@/lib/centrale-link"
import { parseIdentity } from "@/lib/centrale"

const req = (token: string, method = "GET") => new Request("https://www.artivisio.com/api/x", { method, headers: { cookie: `${ADMIN_COOKIE}=${token}`, host: "www.artivisio.com" } })
const editeur = { staffId: "u1", name: "Awa", email: "awa@tests.test", permissions: ["artivisio.offres.lire", "artivisio.offres.ecrire"] as any }
const pro = (status: number, data: unknown) => vi.stubGlobal("fetch", vi.fn(async () => Response.json(data, { status })))

beforeEach(() => {
  sessions.clear()
  delete process.env.ADMIN_RESCUE_EMAIL
  pro(500, null)
})
afterEach(() => vi.unstubAllGlobals())

describe("connexion par mot de passe (inchangée)", () => {
  it("garde tous les droits", async () => {
    const t = (await signAdminToken(account.email, "admin", account.password))!
    expect(await requireAdmin(req(t, "DELETE"), "artivisio.offres.supprimer")).toBeNull()
    expect((await getAdmin(req(t)))?.via).toBe("mot-de-passe")
  })
  it("est réservée au compte de secours quand il est défini, sessions ouvertes comprises", async () => {
    const t = (await signAdminToken(account.email, "admin", account.password))!
    process.env.ADMIN_RESCUE_EMAIL = "secours@tests.test"
    expect(await getAdmin(req(t))).toBeNull()
    process.env.ADMIN_RESCUE_EMAIL = "Admin@tests.test"
    expect(await getAdmin(req(t))).not.toBeNull()
  })
  it("refuse un jeton altéré ou absent", async () => {
    expect((await requireAdmin(req("faux")))?.status).toBe(401)
  })
})

describe("session ouverte depuis la centrale", () => {
  it("applique les droits : un éditeur ne supprime pas", async () => {
    const t = (await openCentraleSession(editeur))!
    expect(await requireAdmin(req(t, "PATCH"), "artivisio.offres.ecrire")).toBeNull()
    expect((await requireAdmin(req(t, "DELETE"), "artivisio.offres.supprimer"))?.status).toBe(403)
  })
  it("la révocation coupe la session immédiatement", async () => {
    const t = (await openCentraleSession(editeur))!
    sessions.values().next().value!.revokedAt = new Date()
    expect(await getAdmin(req(t))).toBeNull()
  })
  it("retirer le secret de liaison coupe aussitôt ces sessions", async () => {
    const t = (await openCentraleSession(editeur))!
    delete process.env.CENTRAL_LINK_SECRET
    const coupee = await getAdmin(req(t))
    process.env.CENTRAL_LINK_SECRET = SECRET
    expect(coupee).toBeNull()
    expect(await getAdmin(req(t))).not.toBeNull()
  })
  it("au bout de 15 minutes, reprend les droits certifiés par Pro", async () => {
    const t = (await openCentraleSession(editeur))!
    const s = sessions.values().next().value!
    s.checkedAt = new Date(Date.now() - 16 * 60_000)
    pro(200, { active: true, ...editeur, permissions: ["artivisio.offres.lire"] })
    expect((await getAdmin(req(t)))?.permissions).toEqual(["artivisio.offres.lire"])
  })
  it("au bout de 15 minutes, se ferme si Pro ne certifie plus la personne", async () => {
    const t = (await openCentraleSession(editeur))!
    const s = sessions.values().next().value!
    s.checkedAt = new Date(Date.now() - 16 * 60_000)
    pro(200, { active: false })
    expect(await getAdmin(req(t))).toBeNull()
    expect(s.revokedAt).not.toBeNull()
  })
  it("Pro injoignable : accès refusé, puis repris sans reconnexion", async () => {
    const t = (await openCentraleSession(editeur))!
    const s = sessions.values().next().value!
    s.checkedAt = new Date(Date.now() - 16 * 60_000)
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("réseau") }))
    expect(await getAdmin(req(t))).toBeNull()
    expect(s.revokedAt).toBeNull()
    pro(200, { active: true, ...editeur })
    expect(await getAdmin(req(t))).not.toBeNull()
  })
})

describe("échanges signés", () => {
  const p = { method: "POST", path: "/api/centrale/echange", body: '{"code":"abc"}' }
  const now = 1_800_000_000_000
  const headers = () => new Headers(linkHeaders(SECRET, p.method, p.path, p.body, now))
  it("même signature que dans ArtiVisio Pro (valeur de référence commune)", () => {
    expect(signLink(SECRET, { ...p, timestamp: "1800000000" })).toBe("sha256=ba46ce7b7de7b9eaab84cf0e663752392d7f357308c91f298bf11bbfa71da3f9")
  })
  it("accepte l'appel intact, refuse corps, chemin, heure, secret modifiés et secret absent", () => {
    expect(verifyLink(SECRET, { ...p, headers: headers(), now })).toBe(true)
    expect(verifyLink(SECRET, { ...p, body: "{}", headers: headers(), now })).toBe(false)
    expect(verifyLink(SECRET, { ...p, path: "/api/centrale/demandes", headers: headers(), now })).toBe(false)
    expect(verifyLink(SECRET, { ...p, headers: headers(), now: now + 61_000 })).toBe(false)
    expect(verifyLink(SECRET.toUpperCase(), { ...p, headers: headers(), now })).toBe(false)
    expect(verifyLink(undefined, { ...p, headers: headers(), now })).toBe(false)
  })
  it("ne retient que les droits connus du site", () => {
    expect(parseIdentity({ ...editeur, permissions: ["centrale.equipe", "artivisio.offres.lire"] })?.permissions).toEqual(["artivisio.offres.lire"])
    expect(parseIdentity({ ...editeur, permissions: ["admin"] })).toBeNull()
  })
})
