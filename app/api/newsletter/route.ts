// POST /api/newsletter { email } : inscription à la newsletter
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { clientIp, isEmail, rateLimit } from "@/lib/security";

export async function POST(req: NextRequest) {
  try {
    if (!rateLimit(`newsletter:${clientIp(req)}`, 5, 60 * 60 * 1000)) {
      return NextResponse.json({ success: false, error: "Trop de tentatives. Réessayez plus tard." }, { status: 429 });
    }

    const body = await req.json().catch(() => null);
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!isEmail(email)) {
      return NextResponse.json({ success: false, error: "Email invalide" }, { status: 400 });
    }

    // Même réponse que l'adresse soit nouvelle ou déjà inscrite : on ne révèle pas qui est abonné.
    await prisma.newsletter.upsert({ where: { email }, update: {}, create: { email } });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Erreur API newsletter:", err);
    return NextResponse.json({ success: false, error: "Impossible d'enregistrer l'email" }, { status: 500 });
  }
}
