// POST /api/contact : message du formulaire de contact
import { after, NextRequest, NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { TEAM_MAILBOX, mailSender } from "@/lib/offer-mail";
import { sendToCentrale } from "@/lib/centrale";
import { cleanLine, cleanText, escapeHtml, escapeMultiline, isEmail } from "@/lib/security";
import { forgetOldSubmissions, openForm, reserveSubmission, tooManyLinks, type Refusal } from "@/lib/submission-guard";

const REFUSALS: Record<Refusal, string> = {
  ip: "Limite de messages atteinte pour aujourd'hui. Écrivez-nous sur WhatsApp ou à contact@artivisio.com.",
  contact: "Limite de messages atteinte pour aujourd'hui. Écrivez-nous sur WhatsApp ou à contact@artivisio.com.",
  total: "Nous avons reçu beaucoup de messages aujourd'hui. Écrivez-nous sur WhatsApp ou à contact@artivisio.com.",
  doublon: "Ce message nous est déjà parvenu. Inutile de le renvoyer : notre équipe vous répondra.",
};

export async function POST(req: NextRequest) {
  let release = async () => {};
  try {
    const form = await openForm(req, "contact", { hourly: 15, maxBytes: 40_000 });
    if ("refusal" in form) return form.refusal;
    const { body, ip } = form;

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

    if (tooManyLinks(`${subject} ${message}`, 5)) {
      return NextResponse.json({ error: "Votre message contient trop de liens. Gardez seulement les liens utiles." }, { status: 400 });
    }

    const place = await reserveSubmission("contact", { ip, contact: email, content: `${email} ${subject} ${message}` });
    release = place.release;
    if (place.refused) {
      return NextResponse.json({ error: REFUSALS[place.refused] }, { status: place.refused === "doublon" ? 409 : 429 });
    }

    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT),
      secure: true,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });

    await transporter.sendMail({
      from: mailSender("ArtiVisio", process.env.SMTP_USER, "contact.artivisio@gmail.com"),
      to: TEAM_MAILBOX,
      replyTo: { name: `${firstName} ${lastName}`, address: email },
      subject: `Contact client site web${subject ? ` : ${subject}` : ""}`,
      html: `
        <h2>Nouvelle demande de contact :</h2>
        <p><strong>Nom :</strong> ${escapeHtml(firstName)} ${escapeHtml(lastName)}</p>
        <p><strong>Email :</strong> ${escapeHtml(email)}</p>
        <p><strong>Sujet :</strong> ${escapeHtml(subject || "Non précisé")}</p>
        <p><strong>Message :</strong><br/>${escapeMultiline(message)}</p>`,
    });

    release = async () => {}; // e-mail parti : l'envoi compte
    after(forgetOldSubmissions);
    // E-mail parti : la demande rejoint aussi la file commune, sans faire attendre le visiteur.
    after(() => sendToCentrale({ kind: "contact", name: `${firstName} ${lastName}`, email, subject: subject || "Message du site", message }));
    return NextResponse.json({ success: true, message: "Email envoyé avec succès" });
  } catch (error) {
    await release();
    console.error("Erreur lors de l'envoi de l'email :", error);
    return NextResponse.json({ error: "Erreur lors de l'envoi du message." }, { status: 500 });
  }
}
