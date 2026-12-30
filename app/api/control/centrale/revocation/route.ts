// POST /api/control/centrale/revocation { staffId } : appel signé de Pro, ferme les sessions de la personne sur le site.
import { NextResponse } from "next/server"
import { adminLog } from "@/lib/admin-log"
import { readCentraleBody } from "@/lib/centrale"
import { prisma } from "@/lib/prisma"

export async function POST(req: Request) {
  const r = await readCentraleBody(req)
  if ("denied" in r) return r.denied
  const staffId = r.body.staffId
  if (typeof staffId !== "string" || !staffId) return NextResponse.json({ error: "Requête invalide" }, { status: 400 })
  const open = await prisma.adminSession.findFirst({ where: { staffId, revokedAt: null }, orderBy: { createdAt: "desc" }, select: { name: true, email: true } })
  const { count } = await prisma.adminSession.updateMany({ where: { staffId, revokedAt: null }, data: { revokedAt: new Date() } })
  if (count && open) await adminLog(null, "site.revocation", "Administration centrale", `${open.name} (${open.email})`)
  return NextResponse.json({ closed: count }, { headers: { "Cache-Control": "no-store" } })
}
