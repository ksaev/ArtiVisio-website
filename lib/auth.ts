// lib/auth.ts — session administrateur
//
// - JWT HS256 (jose) dans un cookie httpOnly, SameSite=Strict ; en production le cookie porte le
//   préfixe __Host- (Secure, Path=/, sans Domain : impossible à poser depuis un sous-domaine).
// - Émetteur et audience vérifiés ; durée 2 h.
// - Session liée au compte : le jeton contient une empreinte du mot de passe haché. Changer le mot
//   de passe ou supprimer le compte invalide immédiatement toutes les sessions ouvertes.
// - Toute requête qui modifie des données doit venir du site lui-même (contrôle d'origine).
// - Fail closed : sans JWT_SECRET robuste (32 caractères minimum), aucune session.
import { jwtVerify, SignJWT, type JWTPayload } from "jose"
import { NextResponse } from "next/server"

export const ADMIN_COOKIE = process.env.NODE_ENV === "production" ? "__Host-av_admin" : "av_admin"
/** Ancien nom de cookie, effacé à la connexion et à la déconnexion. */
export const LEGACY_ADMIN_COOKIE = "token"
export const ADMIN_SESSION_SECONDS = 2 * 60 * 60
const ALG = "HS256"
const ISSUER = "artivisio.com"
const AUDIENCE = "artivisio-admin"

export type AdminPayload = JWTPayload & { email: string; role: string; fp: string }
export type AdminIdentity = { email: string; role: string }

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

/** Vérifie signature, émetteur, audience et expiration (sans base : utilisable dans proxy.ts). */
export async function verifyToken(token: string): Promise<AdminPayload | null> {
  const secret = getSecret()
  if (!secret) return null
  try {
    const { payload } = await jwtVerify(token, secret, { algorithms: [ALG], issuer: ISSUER, audience: AUDIENCE })
    if (typeof payload.email !== "string" || typeof payload.role !== "string" || typeof payload.fp !== "string") return null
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
    const { prisma } = await import("@/lib/prisma")
    const account = await prisma.administrateur.findUnique({
      where: { email: payload.email },
      select: { email: true, role: true, password: true },
    })
    if (!account || account.role !== "admin") return null
    if (!safeEqual(await fingerprint(account.password), payload.fp)) return null
    return { email: account.email, role: account.role }
  } catch (error) {
    console.error("[auth] vérification de session impossible", error)
    return null
  }
}

/**
 * À appeler en tête de chaque route d'administration. Renvoie une réponse d'erreur
 * (401 sans session, 403 si une modification vient d'un autre site), sinon null.
 */
export async function requireAdmin(req: Request): Promise<NextResponse | null> {
  const method = req.method.toUpperCase()
  if (method !== "GET" && method !== "HEAD" && !isSameOrigin(req)) {
    console.warn("[admin] requête refusée : origine étrangère", { method, url: req.url })
    return NextResponse.json({ error: "Origine refusée." }, { status: 403 })
  }
  const admin = await getAdmin(req)
  if (!admin) {
    return NextResponse.json({ error: "Authentification requise." }, { status: 401, headers: { "Cache-Control": "no-store" } })
  }
  return null
}
