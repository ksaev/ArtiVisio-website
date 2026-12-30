// POST   /api/control/authentification : connexion administrateur
// GET    /api/control/authentification : session en cours (e-mail), pour l'interface
// DELETE /api/control/authentification : déconnexion
import { NextResponse } from "next/server"
import { compare, hashSync } from "bcryptjs"
import { prisma } from "@/lib/prisma"
import {
  ADMIN_SESSION_SECONDS,
  LEGACY_ADMIN_COOKIE,
  adminCookie,
  adminLabel,
  getAdmin,
  isSameOrigin,
  passwordLoginAllowed,
  signAdminToken,
} from "@/lib/auth"
import { adminLog } from "@/lib/admin-log"
import { centraleReady, centraleUrl } from "@/lib/centrale"
import { clientIp, rateLimit, resetRateLimit } from "@/lib/security"

// Empreinte factice : le temps de réponse est le même que l'e-mail existe ou non.
const DUMMY_HASH = hashSync("artivisio-dummy-password", 10)
const WINDOW_MS = 15 * 60 * 1000
const NO_STORE = { "Cache-Control": "no-store" }

/** Masque l'adresse dans les journaux : k***@artivisio.com */
const maskEmail = (email: string) => email.replace(/^(.).*(@.*)$/, "$1***$2")

export async function POST(req: Request) {
  if (!isSameOrigin(req)) {
    return NextResponse.json({ message: "Origine refusée." }, { status: 403 })
  }
  try {
    const ip = clientIp(req)
    const body = await req.json().catch(() => null)
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase().slice(0, 254) : ""
    const password = typeof body?.password === "string" ? body.password.slice(0, 200) : ""

    if (!email || !password) {
      return NextResponse.json({ message: "E-mail et mot de passe sont requis." }, { status: 400 })
    }

    // 10 essais par IP et 5 par compte toutes les 15 minutes
    if (!rateLimit(`login:ip:${ip}`, 10, WINDOW_MS) || !rateLimit(`login:email:${email}`, 5, WINDOW_MS)) {
      console.warn("[admin] connexion bloquée (trop de tentatives)", { email: maskEmail(email), ip })
      return NextResponse.json(
        { message: "Trop de tentatives. Réessayez dans 15 minutes." },
        { status: 429, headers: { "Retry-After": "900" } },
      )
    }

    const user = await prisma.administrateur.findUnique({ where: { email } })
    const isValidPassword = await compare(password, user?.password ?? DUMMY_HASH)

    if (!user || !isValidPassword || user.role !== "admin" || !passwordLoginAllowed(email)) {
      await adminLog(req, "site.connexion.refus", maskEmail(email))
      console.warn("[admin] connexion refusée", { email: maskEmail(email), ip })
      return NextResponse.json({ message: "E-mail ou mot de passe incorrect." }, { status: 401 })
    }

    const token = await signAdminToken(user.email, user.role, user.password)
    if (!token) {
      console.error("JWT_SECRET absent ou trop court (32 caractères minimum).")
      return NextResponse.json({ message: "Erreur serveur." }, { status: 500 })
    }

    await adminLog(req, "site.connexion", user.email)
    resetRateLimit(`login:email:${email}`)
    console.info("[admin] connexion réussie", { email: maskEmail(email), ip })

    const response = NextResponse.json({ success: true }, { status: 200, headers: NO_STORE })
    response.cookies.set(adminCookie(token, ADMIN_SESSION_SECONDS))
    response.cookies.set({ name: LEGACY_ADMIN_COOKIE, value: "", path: "/", maxAge: 0 })
    return response
  } catch (error) {
    console.error("Erreur login:", error)
    return NextResponse.json({ message: "Erreur serveur." }, { status: 500 })
  }
}

export async function GET(req: Request) {
  const admin = await getAdmin(req)
  const centrale = centraleReady() ? centraleUrl() : null
  if (!admin) return NextResponse.json({ authenticated: false, centrale }, { status: 401, headers: NO_STORE })
  return NextResponse.json({ authenticated: true, email: admin.email, name: admin.name, permissions: admin.permissions, via: admin.via, centrale }, { headers: NO_STORE })
}

export async function DELETE(req: Request) {
  if (!isSameOrigin(req)) return NextResponse.json({ message: "Origine refusée." }, { status: 403 })
  const admin = await getAdmin(req)
  if (admin) {
    if (admin.sid) await prisma.adminSession.updateMany({ where: { id: admin.sid }, data: { revokedAt: new Date() } }).catch(() => undefined)
    await adminLog(req, "site.deconnexion", adminLabel(admin))
  }
  const response = NextResponse.json({ success: true }, { headers: NO_STORE })
  response.cookies.set(adminCookie("", 0))
  response.cookies.set({ name: LEGACY_ADMIN_COOKIE, value: "", path: "/", maxAge: 0 })
  return response
}
