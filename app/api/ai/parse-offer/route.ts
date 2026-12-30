// POST /api/ai/parse-offer { text } → { fields } : seconde lecture d'une annonce par IA (administrateur uniquement).
// La réponse est contrôlée par checkAiFields : une valeur absente du texte n'est jamais renvoyée.
import { NextResponse } from "next/server";
import { getAdmin, requireAdmin } from "@/lib/auth";
import { rateLimit } from "@/lib/security";
import { AI_SCHEMA, aiInstructions, checkAiFields } from "@/lib/offer-ai";

const MAX_TEXT = 15000;

type ResponsesApiOutput = {
  output_text?: string;
  output?: { type?: string; content?: { type?: string; text?: string }[] }[];
};

function extractText(data: ResponsesApiOutput): string {
  if (typeof data.output_text === "string") return data.output_text;
  return (data.output ?? [])
    .flatMap((item) => item.content ?? [])
    .filter((c) => c.type === "output_text" && typeof c.text === "string")
    .map((c) => c.text)
    .join("");
}

export async function POST(req: Request) {
  const denied = await requireAdmin(req, "artivisio.offres.ecrire");
  if (denied) return denied;
  const admin = (await getAdmin(req))!;

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "Assistant IA non configuré." }, { status: 503 });

  const body = await req.json().catch(() => null);
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  if (!text) return NextResponse.json({ error: "Texte vide." }, { status: 400 });
  if (text.length > MAX_TEXT) {
    return NextResponse.json({ error: `Texte trop long pour l'IA (${MAX_TEXT} caractères maximum).` }, { status: 413 });
  }

  if (!rateLimit(`ai:${admin.email}`, 40, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Quota d'analyses IA atteint, réessayez plus tard." }, { status: 429 });
  }

  try {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        instructions: aiInstructions(),
        input: text,
        text: { format: { type: "json_schema", name: "offre", strict: true, schema: AI_SCHEMA } },
        max_output_tokens: 3000,
        store: false,
      }),
      signal: AbortSignal.timeout(30000),
    });

    const data = (await response.json()) as ResponsesApiOutput;
    if (!response.ok) {
      console.error("[ai/parse-offer] erreur OpenAI", response.status, data);
      return NextResponse.json({ error: "Le service IA a refusé la demande." }, { status: 502 });
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(extractText(data));
    } catch {
      return NextResponse.json({ error: "Réponse IA illisible." }, { status: 502 });
    }
    return NextResponse.json({ fields: checkAiFields(parsed, text) });
  } catch (error) {
    console.error("[ai/parse-offer]", error);
    return NextResponse.json({ error: "Le service IA ne répond pas." }, { status: 502 });
  }
}
