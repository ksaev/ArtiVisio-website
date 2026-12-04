// POST /api/control/authentification/event { id, type } : compteur public de clics et de partages
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { clientIp, rateLimit } from "@/lib/security";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const offerId = Number(body?.id);
    const type = body?.type;

    if (!Number.isInteger(offerId) || offerId <= 0) {
      return NextResponse.json({ error: "ID invalide" }, { status: 400 });
    }
    if (type !== "click" && type !== "share") {
      return NextResponse.json({ error: "Type invalide" }, { status: 400 });
    }

    // Un même visiteur ne gonfle pas les statistiques : 1 clic et 3 partages par heure et par offre.
    const limit = type === "click" ? 1 : 3;
    if (!rateLimit(`event:${type}:${offerId}:${clientIp(request)}`, limit, 60 * 60 * 1000)) {
      return NextResponse.json({ message: `${type} déjà comptabilisé` });
    }

    const { count } = await prisma.jobOffer.updateMany({
      where: { id: offerId },
      data: type === "click" ? { clickCount: { increment: 1 } } : { shareCount: { increment: 1 } },
    });
    if (count === 0) return NextResponse.json({ error: "Offre introuvable" }, { status: 404 });

    return NextResponse.json({ message: `${type} comptabilisé` });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}
