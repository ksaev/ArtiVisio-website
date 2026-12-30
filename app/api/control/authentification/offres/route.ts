// POST /api/control/authentification/offres : création d'une offre (administrateur uniquement)
import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { adminLabel, getAdmin, requireAdmin } from "@/lib/auth"
import { adminLog } from "@/lib/admin-log"
import { parseOfferInput } from "@/lib/offer-input"

export async function POST(request: Request) {
  const denied = await requireAdmin(request, "artivisio.offres.ecrire")
  if (denied) return denied

  try {
    const parsed = parseOfferInput(await request.json().catch(() => null))
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 })

    const offer = await prisma.jobOffer.create({ data: { ...parsed.data, posted: new Date() } })
    const admin = await getAdmin(request)
    console.info("[admin] offre créée", { id: offer.id, by: admin?.email })
    await adminLog(request, "site.offre.creation", adminLabel(admin), `${parsed.data.title} (n° ${offer.id})`)

    return NextResponse.json({ message: "Offre créée avec succès.", offer: { id: offer.id } }, { status: 201 })
  } catch (error) {
    console.error("[API /control/authentification/offres] Erreur :", error)
    return NextResponse.json({ error: "Erreur serveur interne." }, { status: 500 })
  }
}
