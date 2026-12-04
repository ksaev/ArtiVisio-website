import { createHmac } from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const jobs = await prisma.jobOffer.findMany({
      select: {
        id: true,
        title: true,
        company: true,
        location: true,
        salary: true,
        type: true,
        sector: true,
        description: true,
        requirements: true,
        posted: true,
        expire: true,
        countryId: true,
        mail: true,
        link: true,
      },
      orderBy: { posted: "desc" },
    });

    const formattedJobs = jobs.map((job) => {
      let requirementsParsed: string[] = [];

      if (Array.isArray(job.requirements)) {
        requirementsParsed = job.requirements;
      } else if (typeof job.requirements === "string") {
        const raw = job.requirements.trim();

        try {
          // Cas JSON.stringify([ ... ])
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            requirementsParsed = parsed.map((item: string) => item.trim());
          } else {
            throw new Error("Pas un tableau JSON");
          }
        } catch {
          // Cas brut : split sur retour ligne
          requirementsParsed = raw
            .split(/\n+/)
            .map((s) => s.trim())
            .filter(Boolean);
        }
      }

      return {
        ...job,
        requirements: requirementsParsed,
        posted: new Intl.DateTimeFormat("fr-FR").format(new Date(job.posted)),
        expire: new Intl.DateTimeFormat("fr-FR").format(new Date(job.expire)),
      };
    });

    // Corps inchangé (ArtiVisio Pro le valide avec Zod). Si PRO_SYNC_SECRET est configuré, la réponse
    // est signée : X-ArtiVisio-Signature = HMAC-SHA256(secret, "<timestamp>.<corps>"). ArtiVisio Pro
    // vérifie la signature et refuse un horodatage de plus de 5 minutes (intégrité + anti-rejeu).
    const body = JSON.stringify(formattedJobs);
    const headers: Record<string, string> = { "Content-Type": "application/json; charset=utf-8" };
    const secret = process.env.PRO_SYNC_SECRET;
    if (secret && secret.length >= 32) {
      const timestamp = Math.floor(Date.now() / 1000).toString();
      headers["X-ArtiVisio-Timestamp"] = timestamp;
      headers["X-ArtiVisio-Signature"] = "sha256=" + createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");
    }
    return new NextResponse(body, { headers });
  } catch (error) {
    console.error("[API /jobs] Erreur :", error);
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 });
  }
}
