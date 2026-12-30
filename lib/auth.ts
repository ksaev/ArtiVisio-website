// lib/auth.ts — session administrateur
//
// - JWT HS256 (jose) dans un cookie httpOnly, SameSite=Strict ; en production le cookie porte le
//   préfixe __Host- (Secure, Path=/, sans Domain : impossible à poser depuis un sous-domaine).
// - Émetteur et audience vérifiés ; durée 2 h.
// - Session liée au compte : le jeton contient une empreinte du mot de passe haché. Changer le mot
//   de passe ou supprimer le compte invalide immédiatement toutes les sessions ouvertes.
// - Toute requête qui modifie des données doit venir du site lui-même (contrôle d'origine).
// - Session ouverte depuis l'administration centrale : le jeton porte l'identifiant d'une AdminSession, relue en base
//   à chaque requête (révocation immédiate) et revérifiée auprès d'ArtiVisio Pro toutes les 15 minutes.
// - Fail closed : sans JWT_SECRET robuste (32 caractères minimum), aucune session.
import { jwtVerify, SignJWT, type JWTPayload } from "jose"
import { NextResponse } from "next/server"
import { centraleReady, ALL_PERMISSIONS, callPro, parseIdentity, type AdminPermission, type StaffIdentity } from "@/lib/centrale"

export const ADMIN_COOKIE = process.env.NODE_ENV === "production" ? "__Host-av_admin" : "av_admin"
/** Ancien nom de cookie, effacé à la connexion et à la déconnexion. */
export const LEGACY_ADMIN_COOKIE = "token"
export const ADMIN_SESSION_SECONDS = 2 * 60 * 60
const ALG = "HS256"
const ISSUER = "artivisio.com"
const AUDIENCE = "artivisio-admin"

/** Session ouverte depuis la centrale : 8 h au plus, revérifiée toutes les 15 minutes. */
export const CENTRALE_SESSION_SECONDS = 8 * 60 * 60
export const CENTRALE_CHECK_MS = 15 * 60 * 1000

export type AdminPayload = JWTPayload & { email: string; role: string; fp?: string; sid?: string }
export type AdminIdentity = { email: string; role: string; name: string; permissions: AdminPermission[]; via: "mot-de-passe" | "centrale"; sid?: string }

/**
 * Connexion par mot de passe : tous les comptes du site par défaut ; si ADMIN_RESCUE_EMAIL est défini,
 * uniquement ce compte de secours (les autres passent par la centrale, leurs sessions ouvertes sont coupées).
 */
export const rescueOnly = () => Boolean(process.env.ADMIN_RESCUE_EMAIL?.trim())
export const passwordLoginAllowed = (email: string) =>
  !rescueOnly() || email.toLowerCase() === process.env.ADMIN_RESCUE_EMAIL!.trim().toLowerCase()

function getSecret(): Uint8Array | null {
  const secret = process.env.JWT_SECRET
  if (!secret || secret.length < 32) return null
  return new TextEncoder().encode(secret)
}

/** Empreinte du mot de passe haché (SHA-256 avec le secret) : ne révèle rien du mot de passe. */
async function fingerprint(passwordHash: string): Promise<string> {
  const data = new TextEncoder().encode(`${process.env.JWT_SECRET}:${passwordHash}`)
  const digest = await crypto.subtle.digest("SHA-256", data)
  return Array.from(new Uint8Array(digest).slice(0, 16), (b) => b.toString(16).padStart(2, "0")).join("")
}

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

export async function signAdminToken(email: string, role: string, passwordHash: string): Promise<string | null> {
  const secret = getSecret()
  if (!secret) return null
  return new SignJWT({ email, role, fp: await fingerprint(passwordHash) })
    .setProtectedHeader({ alg: ALG })
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setJti(crypto.randomUUID())
    .setIssuedAt()
    .setExpirationTime(`${ADMIN_SESSION_SECONDS}s`)
    .sign(secret)
}

/** Ouvre une session certifiée par la centrale et renvoie son jeton. */
export async function openCentraleSession(identity: StaffIdentity): Promise<string | null> {
  const secret = getSecret()
  if (!secret) return null
  const { prisma } = await import("@/lib/prisma")
  const id = crypto.randomUUID()
  const now = Date.now()
  await prisma.adminSession.deleteMany({ where: { expiresAt: { lt: new Date(now - 30 * 86_400_000) } } })
  await prisma.adminSession.create({ data: { id, ...identity, checkedAt: new Date(now), expiresAt: new Date(now + CENTRALE_SESSION_SECONDS * 1000) } })
  return new SignJWT({ email: identity.email, role: "admin", sid: id })
    .setProtectedHeader({ alg: ALG })
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setJti(id)
    .setIssuedAt()
    .setExpirationTime(`${CENTRALE_SESSION_SECONDS}s`)
    .sign(secret)
}

async function centraleIdentity(sid: string): Promise<AdminIdentity | null> {
  if (!centraleReady()) return null // liaison retirée : ces sessions s'arrêtent aussitôt
  const { prisma } = await import("@/lib/prisma")
  const s = await prisma.adminSession.findUnique({ where: { id: sid } })
  const now = new Date()
  if (!s || s.revokedAt || s.expiresAt <= now) return null
  let { name, email } = s
  let permissions = ALL_PERMISSIONS.filter((p) => s.permissions.includes(p))
  if (now.getTime() - s.checkedAt.getTime() > CENTRALE_CHECK_MS) {
    const { status, data } = await callPro("/api/centrale/verification", { staffId: s.staffId })
    // Pro injoignable : accès refusé, sans fermer la session (elle reprend dès que Pro répond).
    if (status !== 200) return null
    const fresh = (data as { active?: boolean } | null)?.active ? parseIdentity(data) : null
    if (!fresh || fresh.staffId !== s.staffId) {
      await prisma.adminSession.updateMany({ where: { id: sid, revokedAt: null }, data: { revokedAt: now } })
      return null
    }
    // Une révocation arrivée pendant la vérification l'emporte.
    const { count } = await prisma.adminSession.updateMany({
      where: { id: sid, revokedAt: null },
      data: { checkedAt: now, name: fresh.name, email: fresh.email, permissions: fresh.permissions },
    })
    if (count !== 1) return null
    ;({ name, email, permissions } = fresh)
  }
  return permissions.length ? { email, name, role: "admin", permissions, via: "centrale", sid } : null
}

/** Vérifie signature, émetteur, audience et expiration (sans base : utilisable dans proxy.ts). */
export async function verifyToken(token: string): Promise<AdminPayload | null> {
  const secret = getSecret()
  if (!secret) return null
  try {
    const { payload } = await jwtVerify(token, secret, { algorithms: [ALG], issuer: ISSUER, audience: AUDIENCE })
    if (typeof payload.email !== "string" || typeof payload.role !== "string") return null
    if (typeof payload.fp !== "string" && typeof payload.sid !== "string") return null
    return payload as AdminPayload
  } catch {
    return null
  }
}

export function adminCookie(value: string, maxAge: number) {
  return {
    name: ADMIN_COOKIE,
    value,
    httpOnly: true,
    path: "/",
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict" as const,
    maxAge,
  }
}

function readCookie(req: Request, name: string): string | undefined {
  const header = req.headers.get("cookie")
  if (!header) return undefined
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=")
    if (key === name) {
      try {
        return decodeURIComponent(rest.join("="))
      } catch {
        return undefined
      }
    }
  }
  return undefined
}

/** La requête vient-elle du site lui-même ? (navigateurs récents : Sec-Fetch-Site ; sinon Origin.) */
export function isSameOrigin(req: Request): boolean {
  const site = req.headers.get("sec-fetch-site")
  if (site && site !== "same-origin" && site !== "none") return false
  const origin = req.headers.get("origin")
  if (!origin) return true
  try {
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host")
    return new URL(origin).host === host
  } catch {
    return false
  }
}

/** Session valide ET compte toujours existant, administrateur, au même mot de passe. */
export async function getAdmin(req: Request): Promise<AdminIdentity | null> {
  const token = readCookie(req, ADMIN_COOKIE)
  if (!token) return null
  const payload = await verifyToken(token)
  if (!payload || payload.role !== "admin") return null
  try {
    if (payload.sid) return await centraleIdentity(payload.sid)
    if (!payload.fp || !passwordLoginAllowed(payload.email)) return null
    const { prisma } = await import("@/lib/prisma")
    const account = await prisma.administrateur.findUnique({
      where: { email: payload.email },
      select: { email: true, role: true, password: true },
    })
    if (!account || account.role !== "admin") return null
    if (!safeEqual(await fingerprint(account.password), payload.fp)) return null
    return { email: account.email, name: account.email, role: account.role, permissions: ALL_PERMISSIONS, via: "mot-de-passe" }
  } catch (error) {
    console.error("[auth] vérification de session impossible", error)
    return null
  }
}

/** Auteur affiché dans le journal d'administration. */
export const adminLabel = (a: AdminIdentity | null) => (!a ? "inconnu" : a.name === a.email ? a.email : `${a.name} (${a.email})`)

/**
 * À appeler en tête de chaque route d'administration. Renvoie une réponse d'erreur
 * (401 sans session, 403 si une modification vient d'un autre site ou si le droit manque), sinon null.
 */
export async function requireAdmin(req: Request, permission: AdminPermission = "artivisio.offres.lire"): Promise<NextResponse | null> {
  const method = req.method.toUpperCase()
  if (method !== "GET" && method !== "HEAD" && !isSameOrigin(req)) {
    console.warn("[admin] requête refusée : origine étrangère", { method, url: req.url })
    return NextResponse.json({ error: "Origine refusée." }, { status: 403 })
  }
  const admin = await getAdmin(req)
  if (!admin) {
    return NextResponse.json({ error: "Authentification requise." }, { status: 401, headers: { "Cache-Control": "no-store" } })
  }
  if (!admin.permissions.includes(permission)) {
    return NextResponse.json({ error: "Votre accès ne permet pas cette opération." }, { status: 403, headers: { "Cache-Control": "no-store" } })
  }
  return null
}
