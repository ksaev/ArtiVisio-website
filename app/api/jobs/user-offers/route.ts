// POST /api/jobs/user-offers : offre proposée par un recruteur (envoyée par e-mail pour validation)
import { after, NextRequest, NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { sendToCentrale } from "@/lib/centrale";
import {
  clientIp, cleanLine, cleanText, escapeHtml, escapeMultiline, isEmail, rateLimit, verifyRecaptcha,
} from "@/lib/security";

const or = (v: string) => v || "Non précisé";

export async function POST(req: NextRequest) {
  try {
    const ip = clientIp(req);
    if (!rateLimit(`user-offers:${ip}`, 5, 60 * 60 * 1000)) {
      return NextResponse.json({ error: "Trop d'offres envoyées. Réessayez plus tard." }, { status: 429 });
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

    const f = {
      titre: cleanLine(body.titre, 200),
      entreprise: cleanLine(body.entreprise, 200),
      localisation: cleanLine(body.localisation, 200),
      typePoste: cleanLine(body.typePoste, 80),
      domaine: cleanLine(body.domaine, 120),
      niveau: cleanLine(body.niveau, 80),
      description: cleanText(body.description, 10000),
      salaire: cleanLine(body.salaire, 120),
      anneesExperience: cleanLine(body.anneesExperience, 40),
      niveauEtudes: cleanLine(body.niveauEtudes, 80),
      dateLimite: cleanLine(body.dateLimite, 40),
      datePublication: cleanLine(body.datePublication, 40) || new Date().toISOString().slice(0, 10),
      enAvant: body.enAvant === true || body.enAvant === "true",
      mail: cleanLine(body.mail, 254),
      noms: cleanLine(body.noms, 200),
      numero: cleanLine(body.numero, 40),
      mailpro: cleanLine(body.mailpro, 254),
      local: cleanLine(body.local, 200),
    };

    if (!f.titre || !f.entreprise || !f.localisation || !f.description) {
      return NextResponse.json(
        { error: "Les champs titre, entreprise, localisation et description sont requis." },
        { status: 400 },
      );
    }
    if ((f.mail && !isEmail(f.mail)) || (f.mailpro && !isEmail(f.mailpro))) {
      return NextResponse.json({ error: "Adresse e-mail invalide." }, { status: 400 });
    }

    const e = escapeHtml;
    const emailHtml = `
      <h2>Nouvelle offre d'emploi reçue</h2>
      <h3>Informations de l'offre</h3>
      <ul>
        <li><strong>Titre :</strong> ${e(f.titre)}</li>
        <li><strong>Entreprise :</strong> ${e(f.entreprise)}</li>
        <li><strong>Localisation :</strong> ${e(f.localisation)}</li>
        <li><strong>Type de poste :</strong> ${e(or(f.typePoste))}</li>
        <li><strong>Domaine :</strong> ${e(or(f.domaine))}</li>
        <li><strong>Niveau :</strong> ${e(or(f.niveau))}</li>
        <li><strong>Description :</strong><br/>${escapeMultiline(f.description)}</li>
        <li><strong>Salaire :</strong> ${e(or(f.salaire))}</li>
        <li><strong>Années d'expérience :</strong> ${e(or(f.anneesExperience))}</li>
        <li><strong>Niveau d'études :</strong> ${e(or(f.niveauEtudes))}</li>
        <li><strong>Date limite :</strong> ${e(or(f.dateLimite))}</li>
        <li><strong>Date publication :</strong> ${e(f.datePublication)}</li>
        <li><strong>Mise en avant :</strong> ${f.enAvant ? "Oui" : "Non"}</li>
        <li><strong>Adresse de candidature :</strong> ${e(or(f.mail))}</li>
      </ul>
      <h3>Informations du recruteur</h3>
      <ul>
        <li><strong>Nom et prénoms :</strong> ${e(or(f.noms))}</li>
        <li><strong>Adresse mail :</strong> ${e(or(f.mailpro))}</li>
        <li><strong>Localisation :</strong> ${e(or(f.local))}</li>
        <li><strong>Numéro de tél :</strong> ${e(or(f.numero))}</li>
      </ul>
    `;

    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT),
      secure: true,
      auth: { user: process.env.SMTP_USER_OFFRES, pass: process.env.SMTP_PASS_OFFRES },
    });

    await transporter.sendMail({
      from: `"Artivisio Offres" <artivisio.offres@gmail.com>`,
      to: "offres@artivisio.com",
      replyTo: f.mailpro || process.env.SMTP_USER_OFFRES,
      subject: `Nouvelle offre d'emploi : ${f.titre}`,
      html: emailHtml,
    });

    // E-mail parti : la proposition rejoint aussi la file commune, sans faire attendre le visiteur.
    const details = Object.fromEntries(
      Object.entries({
        Entreprise: f.entreprise, Localisation: f.localisation, "Type de poste": f.typePoste, Domaine: f.domaine, Niveau: f.niveau,
        Salaire: f.salaire, "Années d'expérience": f.anneesExperience, "Niveau d'études": f.niveauEtudes, "Date limite": f.dateLimite,
        "Adresse de candidature": f.mail, "Mise en avant": f.enAvant ? "Oui" : "",
      }).filter(([, v]) => v),
    );
    after(() => sendToCentrale({ kind: "offre", name: f.noms || f.entreprise, email: f.mailpro, phone: f.numero, subject: `${f.titre} (${f.entreprise})`.slice(0, 300), message: f.description, details }));
    return NextResponse.json({ success: true, message: "Offre envoyée et email transmis avec succès." });
  } catch (error) {
    console.error("Erreur lors de l'envoi de l'offre d'emploi :", error);
    return NextResponse.json({ error: "Erreur serveur lors de l'envoi de l'offre." }, { status: 500 });
  }
}
