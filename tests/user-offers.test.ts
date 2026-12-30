// Envoi public d'une offre : e-mail à l'équipe d'abord, puis accusé de réception. Aucun e-mail réel n'est envoyé.
import { beforeEach, describe, expect, it, vi } from "vitest"

const h = vi.hoisted(() => ({ send: vi.fn(), later: [] as (() => unknown)[], captcha: vi.fn(), centrale: vi.fn() }))
vi.mock("nodemailer", () => ({ default: { createTransport: () => ({ sendMail: h.send }) } }))
vi.mock("next/server", async (original) => ({ ...(await original<object>()), after: (f: () => unknown) => { h.later.push(f) } }))
vi.mock("@/lib/centrale", () => ({ sendToCentrale: h.centrale }))
vi.mock("@/lib/security", async (original) => ({ ...(await original<object>()), verifyRecaptcha: h.captcha }))

import { POST } from "@/app/api/jobs/user-offers/route"

let ip = 0
const post = (over: object = {}) =>
  POST(new Request("http://localhost/api/jobs/user-offers", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": `10.0.0.${++ip}`, "x-real-ip": `10.0.0.${ip}` },
    body: JSON.stringify({ recaptchaToken: "t", titre: "Caissière", description: "Tenir la caisse et accueillir les clients.", noms: "Awa Test", mailpro: "awa@exemple.com", ...over }),
  }) as never)

beforeEach(() => {
  h.later.length = 0
  h.send.mockReset().mockResolvedValue({})
  h.centrale.mockReset()
  h.captcha.mockReset().mockResolvedValue(true)
})

describe("POST /api/jobs/user-offers", () => {
  it("écrit d'abord à l'équipe, puis accuse réception", async () => {
    const res = await post({ candidature: "0708091011" })
    const { reference } = await res.json()
    expect(reference).toMatch(/^AV-\d{6}-[0-9A-F]{6}$/)
    expect(h.send).toHaveBeenCalledTimes(1)
    expect(h.send.mock.calls[0][0]).toMatchObject({ to: "offres@artivisio.com", replyTo: "awa@exemple.com" })
    expect(h.send.mock.calls[0][0].html).toContain("0708091011")
    for (const f of h.later) await f()
    expect(h.send.mock.calls[1][0]).toMatchObject({ to: "awa@exemple.com", replyTo: "offres@artivisio.com" })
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
