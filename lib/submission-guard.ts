// Protection des envois publics : limites par jour partagées entre toutes les instances (base de données).
// Les compteurs réutilisent la table AdminLog, sans migration. Aucune adresse IP, aucun e-mail ni téléphone en clair :
// seulement des empreintes à clé secrète, effacées après 7 jours.
import { createHmac } from "node:crypto"
import { NextResponse } from "next/server"
import { cleanLine, clientIp, rateLimit, verifyRecaptcha } from "./security"

export type PublicForm = "offre" | "contact" | "newsletter"
const ACTIONS: Record<PublicForm, string> = { offre: "site.offre.proposee", contact: "site.contact.envoi", newsletter: "site.newsletter.inscription" }
export const SUBMISSION_ACTIONS = Object.values(ACTIONS)
const DAY = 86_400_000
/** Par 24 heures glissantes. L'IP est plus large que le contact : en Afrique, beaucoup d'abonnés mobiles partagent une même IP. */
export const LIMITS: Record<PublicForm, { ip: number; contact: number; total: number; once: boolean }> = {
  offre: { ip: 10, contact: 5, total: 200, once: true },
  contact: { ip: 10, contact: 5, total: 200, once: true },
  // Une adresse déjà inscrite n'est jamais signalée : la réponse révélerait qui est abonné.
  newsletter: { ip: 10, contact: Infinity, total: 300, once: false },
}

export type Refusal = "ip" | "contact" | "total" | "doublon"

/** IPv6 : un abonné dispose de tout un bloc /64, on compte donc le bloc. */
export function ipBlock(ip: string): string {
  if (!ip.includes(":") || ip.includes(".")) return ip.replace(/^::ffff:/i, "")
  const [head, tail] = ip.toLowerCase().split("::")
  const left = head ? head.split(":") : []
  const right = tail ? tail.split(":") : []
  const full = tail === undefined ? left : [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right]
  return `${full.slice(0, 4).map((x) => x.replace(/^0+(?=.)/, "")).join(":")}::/64`
}

const print = (kind: string, value: string) => createHmac("sha256", process.env.JWT_SECRET || "artivisio-local").update(`${kind}:${value}`).digest("hex").slice(0, 32)
const plain = (s: string) => s.normalize("NFD").replace(/[^\p{L}\p{N}]+/gu, "").toLowerCase()

/** Réserve une place avant l'envoi. `release` la rend si l'e-mail n'est pas parti. */
export async function reserveSubmission(form: PublicForm, d: { ip: string; contact: string; content: string }): Promise<{ refused: Refusal | null; release: () => Promise<void> }> {
  const none = async () => {}
  const max = LIMITS[form], action = ACTIONS[form]
  try {
    const { prisma } = await import("./prisma")
    const who = print("ip", ipBlock(d.ip))
    const contact = print("contact", d.contact.toLowerCase().replace(/\s/g, ""))
    const content = print("contenu", plain(d.content))
    // On inscrit d'abord, on compte ensuite : des envois simultanés ne peuvent pas passer ensemble sous la limite.
    const row = await prisma.adminLog.create({ data: { action, who, target: `${contact}.${content}` } })
    const release = async () => { await prisma.adminLog.deleteMany({ where: { id: row.id } }).catch(() => {}) }
    const recent = { action, at: { gte: new Date(Date.now() - DAY) } }
    const [byIp, byContact, same, total] = await Promise.all([
      prisma.adminLog.count({ where: { ...recent, who } }),
      prisma.adminLog.count({ where: { ...recent, target: { startsWith: `${contact}.` } } }),
      prisma.adminLog.count({ where: { ...recent, target: { endsWith: `.${content}` } } }),
      prisma.adminLog.count({ where: recent }),
    ])
    const refused: Refusal | null = max.once && same > 1 ? "doublon" : byIp > max.ip ? "ip" : byContact > max.contact ? "contact" : total > max.total ? "total" : null
    if (refused) await release()
    return { refused, release }
  } catch (e) {
    // Base indisponible : l'envoi passe, le captcha et la limite de l'instance restent actifs.
    console.error("[formulaires] limite par jour indisponible", { form, erreur: e instanceof Error ? e.name : "inconnue" })
    return { refused: null, release: none }
  }
}

export async function forgetOldSubmissions() {
  try {
    const { prisma } = await import("./prisma")
    await prisma.adminLog.deleteMany({ where: { action: { in: SUBMISSION_ACTIONS }, at: { lt: new Date(Date.now() - 7 * DAY) } } })
  } catch { /* prochain envoi */ }
}

/** Un navigateur envoie toujours l'origine de la page : un autre site ou un script sans origine est refusé. */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin")
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host")
  try {
    return Boolean(origin && host && new URL(origin).host === host)
  } catch {
    return false
  }
}

/** Lit un corps JSON sans dépasser `max` octets, même si la taille annoncée est absente ou fausse. */
export async function readSmallJson(req: Request, max: number): Promise<Record<string, unknown> | "trop-gros" | null> {
  if (!/^application\/json\b/i.test(req.headers.get("content-type") ?? "")) return null
  if (Number(req.headers.get("content-length") ?? 0) > max) return "trop-gros"
  const reader = req.body?.getReader()
  if (!reader) return null
  const chunks: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > max) {
      await reader.cancel().catch(() => {})
      return "trop-gros"
    }
    chunks.push(value)
  }
  try {
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8"))
    return body && typeof body === "object" && !Array.isArray(body) ? body : null
  } catch {
    return null
  }
}

/** Trop de liens : signe habituel de courrier indésirable. */
export const tooManyLinks = (text: string, max = 8) => (text.match(/https?:\/\/|www\./gi) ?? []).length > max

/** Contrôles communs aux formulaires publics, du moins coûteux au plus coûteux. Rend le corps lu, ou la réponse de refus. */
export async function openForm(req: Request, form: PublicForm, d: { hourly: number; maxBytes: number }): Promise<{ body: Record<string, unknown>; ip: string } | { refusal: NextResponse }> {
  const refuse = (error: string, status: number) => ({ refusal: NextResponse.json({ success: false, error }, { status }) })
  if (!sameOrigin(req)) return refuse("Requête refusée.", 403)
  const ip = clientIp(req)
  if (!rateLimit(`${form}:${ip}`, d.hourly, 3_600_000)) return refuse("Trop d'envois. Réessayez plus tard.", 429)
  const body = await readSmallJson(req, d.maxBytes)
  if (body === "trop-gros") return refuse("Texte trop long. Raccourcissez votre message.", 413)
  if (!body) return refuse("Requête invalide.", 400)
  // Champ piège, invisible à l'écran : seuls les robots le remplissent.
  if (cleanLine(body.siteWeb)) return refuse("Requête refusée.", 400)
  if (!body.recaptchaToken) return refuse("La vérification anti-robot est manquante. Rechargez la page.", 400)
  if (!(await verifyRecaptcha(body.recaptchaToken, ip))) return refuse("La vérification anti-robot a échoué. Réessayez.", 403)
  return { body, ip }
}
