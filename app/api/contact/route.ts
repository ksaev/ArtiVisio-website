// POST /api/contact : message du formulaire de contact
import { after, NextRequest, NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { sendToCentrale } from "@/lib/centrale";
import {
  clientIp, cleanLine, cleanText, escapeHtml, escapeMultiline, isEmail, rateLimit, verifyRecaptcha,
} from "@/lib/security";

export async function POST(req: NextRequest) {
  try {
    const ip = clientIp(req);
    if (!rateLimit(`contact:${ip}`, 5, 60 * 60 * 1000)) {
      return NextResponse.json({ error: "Trop de messages envoyés. Réessayez plus tard." }, { status: 429 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
    }

    if (!body.recaptchaToken) {
      return NextResponse.json({ error: "reCAPTCHA token manquant." }, { status: 400 });
    }
    if (!(await verifyRecaptcha(body.recaptchaToken, ip))) {
      return NextResponse.json({ error: "Échec de la validation reCAPTCHA." }, { status: 403 });
    }

    const firstName = cleanLine(body.firstName, 100);
    const lastName = cleanLine(body.lastName, 100);
    const email = cleanLine(body.email, 254);
    const subject = cleanLine(body.subject, 200);
    const message = cleanText(body.message, 5000);

    if (!firstName || !lastName || !email || !message) {
      return NextResponse.json({ error: "Prénom, nom, email et message sont requis." }, { status: 400 });
    }
    if (!isEmail(email)) {
      return NextResponse.json({ error: "Adresse e-mail invalide." }, { status: 400 });
    }

    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT),
      secure: true,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });

    await transporter.sendMail({
      from: `"Artivisio" <contact.artivisio@gmail.com>`,
      to: "contact@artivisio.com",
      replyTo: { name: `${firstName} ${lastName}`, address: email },
      subject: `Contact client site web${subject ? ` : ${subject}` : ""}`,
      html: `
        <h2>Nouvelle demande de contact :</h2>
        <p><strong>Nom :</strong> ${escapeHtml(firstName)} ${escapeHtml(lastName)}</p>
        <p><strong>Email :</strong> ${escapeHtml(email)}</p>
        <p><strong>Sujet :</strong> ${escapeHtml(subject || "Non précisé")}</p>
        <p><strong>Message :</strong><br/>${escapeMultiline(message)}</p>`,
    });

    // E-mail parti : la demande rejoint aussi la file commune, sans faire attendre le visiteur.
    after(() => sendToCentrale({ kind: "contact", name: `${firstName} ${lastName}`, email, subject: subject || "Message du site", message }));
    return NextResponse.json({ success: true, message: "Email envoyé avec succès" });
  } catch (error) {
    console.error("Erreur lors de l'envoi de l'email :", error);
    return NextResponse.json({ error: "Erreur lors de l'envoi du message." }, { status: 500 });
  }
}
