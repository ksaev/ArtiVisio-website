// POST /api/newsletter { email, recaptchaToken } : inscription à la newsletter
import { after, NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isEmail } from "@/lib/security";
import { forgetOldSubmissions, openForm, reserveSubmission } from "@/lib/submission-guard";

export async function POST(req: NextRequest) {
  let release = async () => {};
  try {
    const form = await openForm(req, "newsletter", { hourly: 15, maxBytes: 10_000 });
    if ("refusal" in form) return form.refusal;

    const email = typeof form.body.email === "string" ? form.body.email.trim().toLowerCase() : "";
    if (!isEmail(email)) {
      return NextResponse.json({ success: false, error: "Email invalide" }, { status: 400 });
    }

    const place = await reserveSubmission("newsletter", { ip: form.ip, contact: email, content: email });
    release = place.release;
    if (place.refused) {
      return NextResponse.json({ success: false, error: "Trop d'inscriptions aujourd'hui. Réessayez demain." }, { status: 429 });
    }

    // Même réponse que l'adresse soit nouvelle ou déjà inscrite : on ne révèle pas qui est abonné.
    await prisma.newsletter.upsert({ where: { email }, update: {}, create: { email } });
    after(forgetOldSubmissions);
    return NextResponse.json({ success: true });
  } catch (err) {
    await release();
    console.error("Erreur API newsletter:", err);
    return NextResponse.json({ success: false, error: "Impossible d'enregistrer l'email" }, { status: 500 });
  }
}
