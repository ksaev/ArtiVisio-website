// Protection des envois publics : limites par jour partagées entre toutes les instances (base de données).
// Les compteurs réutilisent la table AdminLog, sans migration. Aucune adresse IP, aucun e-mail ni téléphone en clair :
// seulement des empreintes à clé secrète, effacées après 7 jours.
import { createHmac } from "node:crypto"

export const SUBMISSION_ACTION = "site.offre.proposee"
const DAY = 86_400_000
/** Par 24 heures glissantes. L'IP est plus large que le contact : en Afrique, beaucoup d'abonnés mobiles partagent une même IP. */
export const DAILY = { ip: 10, contact: 5, total: 200 }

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
export async function reserveSubmission(d: { ip: string; contact: string; content: string }): Promise<{ refused: Refusal | null; release: () => Promise<void> }> {
  const none = async () => {}
  try {
    const { prisma } = await import("./prisma")
    const who = print("ip", ipBlock(d.ip))
    const contact = print("contact", d.contact.toLowerCase().replace(/\s/g, ""))
    const content = print("contenu", plain(d.content))
    // On inscrit d'abord, on compte ensuite : des envois simultanés ne peuvent pas passer ensemble sous la limite.
    const row = await prisma.adminLog.create({ data: { action: SUBMISSION_ACTION, who, target: `${contact}.${content}` } })
    const release = async () => { await prisma.adminLog.deleteMany({ where: { id: row.id } }).catch(() => {}) }
    const recent = { action: SUBMISSION_ACTION, at: { gte: new Date(Date.now() - DAY) } }
    const [byIp, byContact, same, total] = await Promise.all([
      prisma.adminLog.count({ where: { ...recent, who } }),
      prisma.adminLog.count({ where: { ...recent, target: { startsWith: `${contact}.` } } }),
      prisma.adminLog.count({ where: { ...recent, target: { endsWith: `.${content}` } } }),
      prisma.adminLog.count({ where: recent }),
    ])
    const refused: Refusal | null = same > 1 ? "doublon" : byIp > DAILY.ip ? "ip" : byContact > DAILY.contact ? "contact" : total > DAILY.total ? "total" : null
    if (refused) await release()
    return { refused, release }
  } catch (e) {
    // Base indisponible : l'offre passe, le captcha et la limite de l'instance restent actifs.
    console.error("[offres] limite par jour indisponible", { erreur: e instanceof Error ? e.name : "inconnue" })
    return { refused: null, release: none }
  }
}

export async function forgetOldSubmissions() {
  try {
    const { prisma } = await import("./prisma")
    await prisma.adminLog.deleteMany({ where: { action: SUBMISSION_ACTION, at: { lt: new Date(Date.now() - 7 * DAY) } } })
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

/** Trop de liens pour une offre d'emploi : signe habituel de courrier indésirable. */
export const tooManyLinks = (text: string) => (text.match(/https?:\/\/|www\./gi) ?? []).length > 8
