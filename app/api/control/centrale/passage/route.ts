// POST /api/control/centrale/passage { code } : ouvre une session à partir d'un code de passage de la centrale.
// Le code (usage unique, 60 secondes) est vérifié par ArtiVisio Pro, de serveur à serveur.
import { NextResponse } from "next/server"
import { CENTRALE_SESSION_SECONDS, LEGACY_ADMIN_COOKIE, adminCookie, isSameOrigin, openCentraleSession } from "@/lib/auth"
import { adminLog } from "@/lib/admin-log"
import { callPro, centraleReady, parseIdentity } from "@/lib/centrale"
import { clientIp, rateLimit } from "@/lib/security"

const NO_STORE = { "Cache-Control": "no-store" }
const refuse = (message: string, status: number) => NextResponse.json({ message }, { status, headers: NO_STORE })

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return refuse("Origine refusée.", 403)
  if (!centraleReady()) return refuse("La liaison avec l'administration centrale n'est pas configurée.", 404)
  if (!rateLimit(`passage:${clientIp(req)}`, 20, 10 * 60 * 1000)) return refuse("Trop de tentatives. Réessayez dans 10 minutes.", 429)
  const body = await req.json().catch(() => null)
  const code = typeof body?.code === "string" ? body.code : ""
  if (!/^[\w-]{20,100}$/.test(code)) return refuse("Code de passage invalide.", 400)

  const { status, data } = await callPro("/api/centrale/echange", { code })
  if (status === 0) return refuse("L'administration centrale ne répond pas. Réessayez dans un instant.", 503)
  const identity = status === 200 ? parseIdentity(data) : null
  if (!identity) return refuse("Ce passage a expiré ou a déjà servi. Recommencez depuis l'administration centrale.", 403)

  try {
    const token = await openCentraleSession(identity)
    if (!token) throw new Error("JWT_SECRET absent ou trop court")
    await adminLog(req, "site.connexion", `${identity.name} (${identity.email})`, "Depuis l'administration centrale")
    const response = NextResponse.json({ success: true }, { headers: NO_STORE })
    response.cookies.set(adminCookie(token, CENTRALE_SESSION_SECONDS))
    response.cookies.set({ name: LEGACY_ADMIN_COOKIE, value: "", path: "/", maxAge: 0 })
    return response
  } catch (e) {
    console.error("[centrale] ouverture de session impossible", e)
    return refuse("Erreur serveur.", 500)
  }
}
