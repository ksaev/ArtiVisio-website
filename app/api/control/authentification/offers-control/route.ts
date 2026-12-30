// Administration des offres (administrateur uniquement)
// GET    : liste + statistiques + état de la liaison ArtiVisio Pro ; ?id=… : une offre (édition)
// PATCH  : { id, …champs } modification complète ; { id, action: "extend", days } prolongation
// DELETE : ?id=… ou ?ids=1,2,3 (100 au plus)
import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { adminLabel, getAdmin, requireAdmin } from "@/lib/auth"
import { adminLog } from "@/lib/admin-log"
import { parseOfferInput } from "@/lib/offer-input"
import { PRO_URL, SITE_URL } from "@/lib/site"

export const dynamic = "force-dynamic"
const NO_STORE = { "Cache-Control": "no-store" }

const parseId = (v: unknown) => {
  const id = Number(v)
  return Number.isInteger(id) && id > 0 ? id : null
}

export async function GET(request: Request) {
  const denied = await requireAdmin(request)
  if (denied) return denied

  try {
    const one = parseId(new URL(request.url).searchParams.get("id"))
    if (one) {
      const offer = await prisma.jobOffer.findUnique({ where: { id: one } })
      if (!offer) return NextResponse.json({ error: "Offre introuvable" }, { status: 404, headers: NO_STORE })
      return NextResponse.json({ offer }, { headers: NO_STORE })
    }

    const offers = await prisma.jobOffer.findMany({ orderBy: { posted: "desc" } })
    const now = new Date()
    const in7 = new Date(now.getTime() + 7 * 86_400_000)

    const active = offers.filter((o) => o.expire >= now)
    const sectorCounts = new Map<string, number>()
    for (const o of active) sectorCounts.set(o.sector, (sectorCounts.get(o.sector) ?? 0) + 1)

    return NextResponse.json(
      {
        offers,
        stats: {
          total: offers.length,
          activeCount: active.length,
          expiredCount: offers.length - active.length,
          closingSoon: active.filter((o) => o.expire <= in7).length,
          noApplyChannel: active.filter((o) => !o.mail?.trim() && !o.link?.trim()).length,
          offersBySector: [...sectorCounts].map(([sector, count]) => ({ sector, count })).sort((a, b) => b.count - a.count),
          totalClicks: offers.reduce((s, o) => s + (o.clickCount ?? 0), 0),
          totalShares: offers.reduce((s, o) => s + (o.shareCount ?? 0), 0),
        },
        pro: {
          feedUrl: `${SITE_URL}/api/jobs/get-offers`,
          proUrl: PRO_URL,
          signed: Boolean(process.env.PRO_SYNC_SECRET && process.env.PRO_SYNC_SECRET.length >= 32),
          exposedOpen: active.length,
        },
      },
      { headers: NO_STORE },
    )
  } catch (error) {
    console.error("[offers-control GET]", error)
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  const denied = await requireAdmin(request, "artivisio.offres.ecrire")
  if (denied) return denied

  const body = await request.json().catch(() => null)
  const id = parseId(body?.id)
  if (!id) return NextResponse.json({ error: "Id invalide" }, { status: 400 })

  try {
    const existing = await prisma.jobOffer.findUnique({ where: { id }, select: { id: true, title: true, expire: true } })
    if (!existing) return NextResponse.json({ error: "Offre introuvable" }, { status: 404 })
    const admin = await getAdmin(request)

    if (body?.action === "extend") {
      const days = Number(body.days)
      if (![7, 15, 30].includes(days)) return NextResponse.json({ error: "Durée invalide" }, { status: 400 })
      // Prolonge depuis la date limite si elle est à venir, sinon depuis aujourd'hui.
      const base = existing.expire > new Date() ? existing.expire : new Date()
      const expire = new Date(base.getTime() + days * 86_400_000)
      expire.setUTCHours(23, 59, 59, 0)
      await prisma.jobOffer.update({ where: { id }, data: { expire } })
      console.info("[admin] offre prolongée", { id, days, by: admin?.email })
      await adminLog(request, "site.offre.prolongation", adminLabel(admin), `${existing.title} (n° ${id}), + ${days} jours`)
      return NextResponse.json({ message: "Offre prolongée", expire })
    }

    const parsed = parseOfferInput(body)
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 })
    await prisma.jobOffer.update({ where: { id }, data: parsed.data })
    console.info("[admin] offre modifiée", { id, by: admin?.email })
    await adminLog(request, "site.offre.modification", adminLabel(admin), `${parsed.data.title} (n° ${id})`)
    return NextResponse.json({ message: "Offre enregistrée" })
  } catch (error) {
    console.error("[offers-control PATCH]", error)
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  const denied = await requireAdmin(request, "artivisio.offres.supprimer")
  if (denied) return denied

  const params = new URL(request.url).searchParams
  const ids = (params.get("ids") ?? params.get("id") ?? "")
    .split(",")
    .map(parseId)
    .filter((v): v is number => v !== null)
  if (ids.length === 0 || ids.length > 100) {
    return NextResponse.json({ error: "Identifiants invalides" }, { status: 400 })
  }

  try {
    const { count } = await prisma.jobOffer.deleteMany({ where: { id: { in: ids } } })
    if (count === 0) return NextResponse.json({ error: "Offre introuvable" }, { status: 404 })
    const admin = await getAdmin(request)
    console.info("[admin] offres supprimées", { ids, count, by: admin?.email })
    await adminLog(request, "site.offre.suppression", adminLabel(admin), `${count} offre(s) : n° ${ids.join(", ")}`)
    return NextResponse.json({ message: count > 1 ? `${count} offres supprimées` : "Offre supprimée", count })
  } catch (error) {
    console.error("[offers-control DELETE]", error)
    return NextResponse.json({ error: "Erreur suppression" }, { status: 500 })
  }
}
