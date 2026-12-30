// POST /api/notifications { offerId } : notifie les abonnés d'une nouvelle offre
// Administrateur uniquement. Le contenu est construit ici, à partir de l'offre en base :
// le client ne peut plus choisir le texte, l'URL ni les destinataires.
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { adminLabel, getAdmin, requireAdmin } from "@/lib/auth";
import { adminLog } from "@/lib/admin-log";
import { SITE_URL } from "@/lib/security";

export async function POST(req: Request) {
  const denied = await requireAdmin(req, "artivisio.offres.ecrire");
  if (denied) return denied;

  const restApiKey = process.env.ONESIGNAL_REST_API_KEY;
  const appId = process.env.NEXT_PUBLIC_APP_ID_ONESIGNAL;
  if (!restApiKey || !appId) {
    return NextResponse.json({ error: "Clés API OneSignal manquantes" }, { status: 500 });
  }

  const body = await req.json().catch(() => null);
  const offerId = Number(body?.offerId);
  if (!Number.isInteger(offerId) || offerId <= 0) {
    return NextResponse.json({ error: "offerId invalide" }, { status: 400 });
  }

  const offer = await prisma.jobOffer.findUnique({
    where: { id: offerId },
    select: { id: true, title: true, company: true },
  });
  if (!offer) return NextResponse.json({ error: "Offre introuvable" }, { status: 404 });

  const image = `${SITE_URL}/job-offer-default.webp`;
  const notification = {
    app_id: appId,
    included_segments: ["All"],
    headings: { en: `Nouvelle opportunité d'emploi chez ${offer.company}`.slice(0, 120) },
    contents: { en: `Découvrez notre dernière offre : « ${offer.title} ». Postulez vite !`.slice(0, 240) },
    url: `${SITE_URL}/offres-emploi/${offer.id}`,
    big_picture: image,
    chrome_web_image: image,
    android_accent_color: "FFB45309",
  };

  try {
    const response = await fetch("https://onesignal.com/api/v1/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Basic ${restApiKey}` },
      body: JSON.stringify(notification),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
      console.error("Erreur OneSignal:", await response.text());
      return NextResponse.json({ error: "Notification échouée" }, { status: 502 });
    }
    await adminLog(req, "site.notification", adminLabel(await getAdmin(req)), `${offer.title} (n° ${offer.id})`);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Erreur notification:", error);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}
