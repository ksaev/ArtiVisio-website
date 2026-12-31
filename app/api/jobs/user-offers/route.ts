// POST /api/jobs/user-offers : offre proposée par un recruteur (envoyée par e-mail pour validation)
import { after, NextRequest, NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { sendToCentrale } from "@/lib/centrale";
import { randomBytes } from "node:crypto";
import { TEAM_MAILBOX, mailSender, receiptEmail, teamEmail, type OfferSubmission } from "@/lib/offer-mail";
import { readChannel } from "@/lib/offer-public-form";
import { LIMITS, forgetOldSubmissions, openForm, reserveSubmission, tooManyLinks, type Refusal } from "@/lib/submission-guard";
import { cleanLine, cleanText, isEmail } from "@/lib/security";

const REFUSALS: Record<Refusal, string> = {
  ip: `Limite atteinte : ${LIMITS.offre.ip} offres par jour depuis une même connexion. Réessayez demain ou écrivez à contact@artivisio.com.`,
  contact: `Limite atteinte : ${LIMITS.offre.contact} offres par jour pour un même contact. Réessayez demain ou écrivez à contact@artivisio.com.`,
  total: "Nous avons reçu beaucoup d'offres aujourd'hui. Réessayez demain ou écrivez à contact@artivisio.com.",
  doublon: "Cette offre nous est déjà parvenue aujourd'hui. Inutile de la renvoyer : notre équipe l'analyse.",
};

export async function POST(req: NextRequest) {
  let release = async () => {};
  try {
    const form = await openForm(req, "offre", { hourly: 15, maxBytes: 100_000 });
    if ("refusal" in form) return form.refusal;
    const { body, ip } = form;

    const channel = readChannel(cleanLine(body.candidature || body.mail, 300));
    const f: OfferSubmission = {
      titre: cleanLine(body.titre, 200),
      entreprise: cleanLine(body.entreprise, 200),
      localisation: cleanLine(body.localisation, 200),
      typeContrat: cleanLine(body.typeContrat, 40),
      typePoste: cleanLine(body.typePoste, 80),
      domaine: cleanLine(body.domaine, 120),
      niveau: cleanLine(body.niveau, 80),
      description: cleanText(body.description, 10000),
      profil: cleanText(body.profil, 4000),
      salaire: cleanLine(body.salaire, 120),
      anneesExperience: cleanLine(body.anneesExperience, 40),
      niveauEtudes: cleanLine(body.niveauEtudes, 80),
      dateLimite: cleanLine(body.dateLimite, 40),
      datePublication: cleanLine(body.datePublication, 40) || new Date().toISOString().slice(0, 10),
      enAvant: body.enAvant === true || body.enAvant === "true",
      ...channel,
      noms: cleanLine(body.noms, 200),
      numero: cleanLine(body.numero, 40),
      mailpro: cleanLine(body.mailpro, 254),
      local: cleanLine(body.local, 200),
    };

    // Tout le monde peut proposer une offre : seuls le poste, la description et un moyen de recontacter la personne sont exigés.
    if (!f.titre || f.description.length < 20 || !f.noms) {
      return NextResponse.json({ error: "Indiquez le titre du poste, la description et votre nom." }, { status: 400 });
    }
    if ((f.mail && !isEmail(f.mail)) || (f.mailpro && !isEmail(f.mailpro))) {
      return NextResponse.json({ error: "Adresse e-mail invalide." }, { status: 400 });
    }
    if (!f.mailpro && f.numero.replace(/\D/g, "").length < 8) {
      return NextResponse.json({ error: "Indiquez votre e-mail ou votre téléphone pour que nous puissions vous contacter." }, { status: 400 });
    }

    if (tooManyLinks(`${f.description} ${f.profil}`)) {
      return NextResponse.json({ error: "Votre annonce contient trop de liens. Gardez seulement les liens utiles." }, { status: 400 });
    }

    const place = await reserveSubmission("offre", { ip, contact: f.mailpro || f.numero.replace(/\D/g, ""), content: `${f.titre} ${f.entreprise} ${f.localisation} ${f.description}` });
    release = place.release;
    if (place.refused) {
      return NextResponse.json({ error: REFUSALS[place.refused] }, { status: place.refused === "doublon" ? 409 : 429 });
    }

    const reference = `AV-${new Date().toISOString().slice(2, 10).replace(/-/g, "")}-${randomBytes(3).toString("hex").toUpperCase()}`;
    const mail = teamEmail(f, reference);

    const sender = mailSender("ArtiVisio Offres", process.env.SMTP_USER_OFFRES, "artivisio.offres@gmail.com");
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT),
      secure: true,
      auth: { user: process.env.SMTP_USER_OFFRES, pass: process.env.SMTP_PASS_OFFRES },
    });

    await transporter.sendMail({
      from: sender,
      to: TEAM_MAILBOX,
      replyTo: f.mailpro || undefined,
      ...mail,
    });
    release = async () => {}; // e-mail parti : l'envoi compte
    after(forgetOldSubmissions);

    // Accusé de réception : son échec ne remet pas en cause l'offre, déjà reçue.
    if (f.mailpro) {
      after(async () => {
        try {
          await transporter.sendMail({ from: sender, to: f.mailpro, replyTo: TEAM_MAILBOX, ...receiptEmail(reference) });
        } catch (error) {
          console.error("Accusé de réception non envoyé", { reference, erreur: error instanceof Error ? error.name : "inconnue" });
        }
      });
    }

    // E-mail parti : la proposition rejoint aussi la file commune, sans faire attendre le visiteur.
    const details = Object.fromEntries(
      Object.entries({
        Entreprise: f.entreprise, Localisation: f.localisation, Contrat: f.typeContrat, "Type de poste": f.typePoste, Domaine: f.domaine, Niveau: f.niveau,
        Salaire: f.salaire, "Années d'expérience": f.anneesExperience, "Niveau d'études": f.niveauEtudes, "Date limite": f.dateLimite,
        "Adresse de candidature": f.mail || f.lien || f.tel || f.surPlace, "Référence": reference, "Mise en avant": f.enAvant ? "Oui" : "",
      }).filter(([, v]) => v),
    );
    after(() => sendToCentrale({ kind: "offre", name: f.noms || f.entreprise, email: f.mailpro, phone: f.numero, subject: `${f.titre} (${f.entreprise})`.slice(0, 300), message: [f.description, f.profil && `Profil recherché :\n${f.profil}`].filter(Boolean).join("\n\n").slice(0, 12_000), details }));
    return NextResponse.json({ success: true, reference });
  } catch (error) {
    await release();
    console.error("Erreur lors de l'envoi de l'offre d'emploi :", error);
    return NextResponse.json({ error: "Erreur serveur lors de l'envoi de l'offre." }, { status: 500 });
  }
}
