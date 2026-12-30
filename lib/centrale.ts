// lib/centrale.ts : liaison avec l'administration centrale (hébergée dans ArtiVisio Pro).
// Active seulement si CENTRAL_LINK_SECRET est défini (32 caractères minimum, même valeur que dans Pro).
// Sans lui : aucune route de liaison ne répond et l'administration du site fonctionne comme avant.
import { NextResponse } from "next/server"
import { LINK_SECRET_MIN, linkHeaders, verifyLink } from "@/lib/centrale-link"
import { PRO_URL } from "@/lib/site"

export type AdminPermission = "artivisio.offres.lire" | "artivisio.offres.ecrire" | "artivisio.offres.supprimer"
export const ALL_PERMISSIONS: AdminPermission[] = ["artivisio.offres.lire", "artivisio.offres.ecrire", "artivisio.offres.supprimer"]

export type StaffIdentity = { staffId: string; name: string; email: string; permissions: AdminPermission[] }

const secret = () => {
  const s = process.env.CENTRAL_LINK_SECRET
  return s && s.length >= LINK_SECRET_MIN ? s : undefined
}
export const centraleReady = () => Boolean(secret())
/** Adresse d'ArtiVisio Pro : variable dédiée, pour pointer vers une autre instance pendant les essais. */
const proBase = () => (process.env.CENTRAL_PRO_URL || PRO_URL).replace(/\/$/, "")
export const centraleUrl = () => `${proBase()}/centrale`

/** Appel signé vers Pro. `status: 0` : Pro injoignable. */
export async function callPro(path: string, payload: unknown): Promise<{ status: number; data: unknown }> {
  const s = secret()
  if (!s) return { status: 0, data: null }
  const body = JSON.stringify(payload)
  try {
    const res = await fetch(proBase() + path, {
      method: "POST",
      headers: linkHeaders(s, "POST", path, body),
      body,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(6000),
    })
    return { status: res.status, data: await res.json().catch(() => null) }
  } catch (e) {
    console.error("[centrale] ArtiVisio Pro injoignable", { path, erreur: e instanceof Error ? e.name : "inconnue" })
    return { status: 0, data: null }
  }
}

/** Identité certifiée par Pro. Seules les permissions connues du site sont retenues. */
export function parseIdentity(data: unknown): StaffIdentity | null {
  const d = data as Partial<StaffIdentity> | null
  if (!d || typeof d.staffId !== "string" || typeof d.name !== "string" || typeof d.email !== "string" || !Array.isArray(d.permissions)) return null
  const permissions = ALL_PERMISSIONS.filter((p) => (d.permissions as string[]).includes(p))
  return permissions.length ? { staffId: d.staffId, name: d.name, email: d.email, permissions } : null
}

const NO_STORE = { "Cache-Control": "no-store" }

/** Corps d'un appel signé de Pro, ou une réponse de refus identique dans tous les cas. */
export async function readCentraleBody(req: Request): Promise<{ body: Record<string, unknown> } | { denied: NextResponse }> {
  const denied = () => ({ denied: NextResponse.json({ error: "Non autorisé" }, { status: 401, headers: NO_STORE }) })
  const raw = await req.text()
  if (raw.length > 10_000 || !verifyLink(secret(), { method: req.method, path: new URL(req.url).pathname, body: raw, headers: req.headers })) return denied()
  try {
    const body = JSON.parse(raw)
    return body && typeof body === "object" ? { body } : denied()
  } catch {
    return denied()
  }
}

/** Ajoute une demande à la file commune, après l'envoi de l'e-mail. Un échec est journalisé, jamais montré au visiteur. */
export async function sendToCentrale(request: {
  kind: "contact" | "offre"
  name: string
  email?: string
  phone?: string
  subject: string
  message: string
  details?: Record<string, string>
}) {
  if (!centraleReady()) return
  const { status } = await callPro("/api/centrale/demandes", { externalId: crypto.randomUUID(), ...request })
  if (status !== 200) console.error("[centrale] demande non enregistrée (e-mail envoyé)", { status })
}
