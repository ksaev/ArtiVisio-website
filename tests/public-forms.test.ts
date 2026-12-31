// Formulaires publics (offre, contact, newsletter). Offre : e-mail à l'équipe d'abord, puis accusé de réception. Aucun e-mail réel n'est envoyé.
import { beforeEach, describe, expect, it, vi } from "vitest"

const h = vi.hoisted(() => ({ send: vi.fn(), later: [] as (() => unknown)[], captcha: vi.fn(), centrale: vi.fn(), upsert: vi.fn(), down: false, rows: [] as { id: string; action: string; who: string; target: string; at: Date }[] }))
vi.mock("nodemailer", () => ({ default: { createTransport: () => ({ sendMail: h.send }) } }))
vi.mock("next/server", async (original) => ({ ...(await original<object>()), after: (f: () => unknown) => { h.later.push(f) } }))
vi.mock("@/lib/centrale", () => ({ sendToCentrale: h.centrale }))
vi.mock("@/lib/prisma", () => {
  type W = { action?: string | { in: string[] }; id?: string; who?: string; at?: { gte?: Date; lt?: Date }; target?: { startsWith?: string; endsWith?: string } }
  const hit = (w: W) => (r: (typeof h.rows)[number]) =>
    (!w.action || (typeof w.action === "string" ? r.action === w.action : w.action.in.includes(r.action))) && (!w.id || r.id === w.id) && (!w.who || r.who === w.who) && (!w.at?.gte || r.at >= w.at.gte) && (!w.at?.lt || r.at < w.at.lt) &&
    r.target.startsWith(w.target?.startsWith ?? "") && r.target.endsWith(w.target?.endsWith ?? "")
  return { prisma: { newsletter: { upsert: h.upsert }, adminLog: {
    create: async ({ data }: { data: { action: string; who: string; target: string } }) => {
      if (h.down) throw new Error("base")
      const row = { id: String(Math.random()), at: new Date(), ...data }
      h.rows.push(row)
      return row
    },
    count: async ({ where }: { where: W }) => h.rows.filter(hit(where)).length,
    deleteMany: async ({ where }: { where: W }) => { h.rows = h.rows.filter((r) => !hit(where)(r)) },
  } } }
})
vi.mock("@/lib/security", async (original) => ({ ...(await original<object>()), verifyRecaptcha: h.captcha }))

import { POST } from "@/app/api/jobs/user-offers/route"
import { POST as contactPost } from "@/app/api/contact/route"
import { POST as newsletterPost } from "@/app/api/newsletter/route"
import { LIMITS, ipBlock } from "@/lib/submission-guard"

const DAILY = LIMITS.offre

let ip = 0
const post = (over: object = {}, headers: Record<string, string> = {}) =>
  POST(new Request("http://localhost/api/jobs/user-offers", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": `10.0.0.${++ip}`, "x-real-ip": `10.0.0.${ip}`, host: "localhost", origin: "http://localhost", ...headers },
    body: JSON.stringify({ recaptchaToken: "t", titre: "Caissière", description: "Tenir la caisse et accueillir les clients.", noms: "Awa Test", mailpro: "awa@exemple.com", ...over }),
  }) as never)

beforeEach(() => {
  h.later.length = 0
  h.rows = []
  h.down = false
  h.send.mockReset().mockResolvedValue({})
  h.centrale.mockReset()
  h.upsert.mockReset().mockResolvedValue({})
  h.captcha.mockReset().mockResolvedValue(true)
})

describe("POST /api/jobs/user-offers", () => {
  it("écrit d'abord à l'équipe, puis accuse réception", async () => {
    const res = await post({ candidature: "0708091011" })
    const { reference } = await res.json()
    expect(reference).toMatch(/^AV-\d{6}-[0-9A-F]{6}$/)
    expect(h.send).toHaveBeenCalledTimes(1)
    expect(h.send.mock.calls[0][0]).toMatchObject({ to: "contact@artivisio.com", replyTo: "awa@exemple.com" })
    expect(h.send.mock.calls[0][0].html).toContain("0708091011")
    for (const f of h.later) await f()
    expect(h.send.mock.calls[1][0]).toMatchObject({ to: "awa@exemple.com", replyTo: "contact@artivisio.com" })
    expect(h.centrale).toHaveBeenCalledTimes(1)
  })
  it("accepte un simple numéro : pas d'accusé de réception par e-mail", async () => {
    expect((await post({ mailpro: "", numero: "07 08 09 10 11" })).status).toBe(200)
    for (const f of h.later) await f()
    expect(h.send).toHaveBeenCalledTimes(1)
  })
  it("un accusé de réception en échec ne fait pas échouer l'offre", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    h.send.mockResolvedValueOnce({}).mockRejectedValueOnce(new Error("smtp"))
    expect((await post()).status).toBe(200)
    for (const f of h.later) await f()
  })
  it("si l'e-mail à l'équipe échoue, l'erreur est dite et rien d'autre ne part", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    h.send.mockRejectedValueOnce(new Error("smtp"))
    expect((await post()).status).toBe(500)
    expect(h.later).toHaveLength(0)
  })
  it("refuse sans contact, sans titre, avec un e-mail invalide ou sans reCAPTCHA", async () => {
    expect((await post({ mailpro: "", numero: "12" })).status).toBe(400)
    expect((await post({ titre: "" })).status).toBe(400)
    expect((await post({ mailpro: "awa@" })).status).toBe(400)
    h.captcha.mockResolvedValue(false)
    expect((await post()).status).toBe(403)
    expect(h.send).not.toHaveBeenCalled()
  })
})

describe("protection contre les abus", () => {
  const sent = () => h.send.mock.calls.length
  const from = (addr: string) => ({ "x-forwarded-for": addr })

  it("limite le nombre d'offres par jour et par adresse IP", async () => {
    for (let i = 0; i < DAILY.ip; i++) expect((await post({ titre: `Poste ${i}`, mailpro: `p${i}@exemple.com` }, from("41.0.0.1"))).status).toBe(200)
    const res = await post({ titre: "Poste de trop", mailpro: "autre@exemple.com" }, from("41.0.0.1"))
    expect([res.status, sent()]).toEqual([429, DAILY.ip])
    expect((await res.json()).error).toContain("contact@artivisio.com")
    expect((await post({ titre: "Voisin", mailpro: "voisin@exemple.com" }, from("41.0.0.2"))).status).toBe(200)
  })
  it("limite un même contact, même s'il change d'adresse IP", async () => {
    for (let i = 0; i < DAILY.contact; i++) expect((await post({ titre: `Poste ${i}` })).status).toBe(200)
    expect((await post({ titre: "Poste de trop", mailpro: "AWA@exemple.com" })).status).toBe(429)
  })
  it("le compteur repart après 24 heures", async () => {
    for (let i = 0; i < DAILY.contact; i++) await post({ titre: `Poste ${i}` })
    for (const r of h.rows) r.at = new Date(Date.now() - 25 * 3_600_000)
    expect((await post({ titre: "Lendemain" })).status).toBe(200)
  })
  it("des envois simultanés ne contournent pas la limite", async () => {
    const all = await Promise.all(Array.from({ length: 12 }, (_, i) => post({ titre: `Salve ${i}` })))
    expect(all.filter((r) => r.status === 200).length).toBeLessThanOrEqual(DAILY.contact)
  })
  it("refuse la même offre envoyée deux fois", async () => {
    expect((await post()).status).toBe(200)
    expect((await post({ titre: " CAISSIÈRE ", mailpro: "b@exemple.com" })).status).toBe(409)
    expect(sent()).toBe(1)
  })
  it("un envoi raté ne consomme pas la limite", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    h.send.mockRejectedValueOnce(new Error("smtp"))
    expect((await post()).status).toBe(500)
    expect(h.rows).toHaveLength(0)
    expect((await post()).status).toBe(200)
  })
  it("refuse un autre site, un script sans origine, le champ piège, un corps énorme et une avalanche de liens", async () => {
    expect((await post({}, { origin: "https://pirate.example" })).status).toBe(403)
    expect((await post({}, { origin: "" })).status).toBe(403)
    expect((await post({ siteWeb: "http://robot" })).status).toBe(400)
    expect((await post({ description: "a".repeat(120_000) })).status).toBe(413)
    expect((await post({ description: "Voir https://x.example ".repeat(9) })).status).toBe(400)
    expect((await post({}, { "content-type": "text/plain" })).status).toBe(400)
    expect(sent()).toBe(0)
  })
  it("ne garde ni IP, ni e-mail en clair", async () => {
    await post({}, from("41.0.0.9"))
    expect(JSON.stringify(h.rows)).not.toMatch(/41\.0\.0\.9|awa@|exemple/)
  })
  it("base indisponible : l'offre passe quand même", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    h.down = true
    expect((await post()).status).toBe(200)
  })
  it("compte un abonné IPv6 par bloc /64", () => {
    expect(ipBlock("2001:db8:0:1::5")).toBe(ipBlock("2001:0db8:0000:0001:aaaa:bbbb:cccc:dddd"))
    expect(ipBlock("2001:db8:0:2::5")).not.toBe(ipBlock("2001:db8:0:1::5"))
    expect(ipBlock("::ffff:41.0.0.1")).toBe("41.0.0.1")
  })
})

const call = (handler: typeof POST, body: object, headers: Record<string, string> = {}) =>
  handler(new Request("http://localhost/x", { method: "POST", headers: { "content-type": "application/json", host: "localhost", origin: "http://localhost", "x-forwarded-for": `10.1.0.${++ip}`, ...headers }, body: JSON.stringify({ recaptchaToken: "t", ...body }) }) as never)

describe("Contact", () => {
  const msg = { firstName: "Awa", lastName: "Test", email: "awa@exemple.com", subject: "CV", message: "Bonjour, je veux refaire mon CV." }
  it("envoie un message puis refuse le même", async () => {
    expect((await call(contactPost, msg)).status).toBe(200)
    expect(h.send.mock.calls[0][0]).toMatchObject({ to: "contact@artivisio.com" })
    expect((await call(contactPost, msg)).status).toBe(409)
    expect(h.send).toHaveBeenCalledTimes(1)
  })
  it("limite par contact et par IP", async () => {
    for (let i = 0; i < LIMITS.contact.contact; i++) expect((await call(contactPost, { ...msg, message: `Question ${i}` })).status).toBe(200)
    expect((await call(contactPost, { ...msg, message: "De trop" })).status).toBe(429)
    const same = { "x-forwarded-for": "41.1.1.1" }
    for (let i = 0; i < LIMITS.contact.ip; i++) expect((await call(contactPost, { ...msg, email: `c${i}@exemple.com` }, same)).status).toBe(200)
    expect((await call(contactPost, { ...msg, email: "dernier@exemple.com" }, same)).status).toBe(429)
  })
  it("un échec d'envoi ne compte pas", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    h.send.mockRejectedValueOnce(new Error("smtp"))
    expect((await call(contactPost, msg)).status).toBe(500)
    expect((await call(contactPost, msg)).status).toBe(200)
  })
})

describe("Newsletter", () => {
  it("inscrit, et répond pareil pour une adresse déjà inscrite", async () => {
    const a = await call(newsletterPost, { email: "Awa@Exemple.com" }), b = await call(newsletterPost, { email: "awa@exemple.com" })
    expect([a.status, await a.json()]).toEqual([b.status, await b.json()])
    expect(h.upsert.mock.calls[0][0].where).toEqual({ email: "awa@exemple.com" })
  })
  it("limite par IP", async () => {
    const same = { "x-forwarded-for": "41.2.2.2" }
    for (let i = 0; i < LIMITS.newsletter.ip; i++) expect((await call(newsletterPost, { email: `n${i}@exemple.com` }, same)).status).toBe(200)
    expect((await call(newsletterPost, { email: "trop@exemple.com" }, same)).status).toBe(429)
    expect(h.upsert).toHaveBeenCalledTimes(LIMITS.newsletter.ip)
  })
})

describe.each([["contact", contactPost], ["newsletter", newsletterPost]] as const)("barrières communes : %s", (_, handler) => {
  const ok = { firstName: "A", lastName: "B", email: "a@exemple.com", message: "Bonjour" }
  it("refuse autre site, champ piège, captcha absent ou faux, corps énorme", async () => {
    expect((await call(handler, ok, { origin: "https://pirate.example" })).status).toBe(403)
    expect((await call(handler, { ...ok, siteWeb: "x" })).status).toBe(400)
    expect((await call(handler, { ...ok, recaptchaToken: "" })).status).toBe(400)
    expect((await call(handler, { ...ok, message: "a".repeat(60_000) })).status).toBe(413)
    h.captcha.mockResolvedValue(false)
    expect((await call(handler, ok)).status).toBe(403)
    expect([h.send.mock.calls.length, h.upsert.mock.calls.length]).toEqual([0, 0])
  })
})
