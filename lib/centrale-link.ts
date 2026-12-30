import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Appels signés de serveur à serveur entre ArtiVisio Pro et artivisio.com (secret CENTRAL_LINK_SECRET, distinct de
 * celui du flux d'offres). La signature couvre la méthode, le chemin, l'horodatage et le corps : un appel ne peut
 * être ni altéré, ni redirigé vers une autre route, ni rejoué après 60 secondes. Pendant ces 60 secondes, un rejeu
 * est sans effet : codes à usage unique, révocation idempotente, demandes dédoublonnées par identifiant.
 *
 * Fichier jumeau dans ArtiVisio Pro : lib/central-link.ts (même format, à modifier ensemble).
 */
export const LINK_MAX_AGE_SECONDS = 60;
export const LINK_SECRET_MIN = 32;

export function signLink(secret: string, p: { method: string; path: string; timestamp: string; body: string }) {
  return "sha256=" + createHmac("sha256", secret).update(`centrale-v1\n${p.method.toUpperCase()}\n${p.path}\n${p.timestamp}\n${p.body}`).digest("hex");
}

export function linkHeaders(secret: string, method: string, path: string, body: string, now = Date.now()): Record<string, string> {
  const timestamp = String(Math.floor(now / 1000));
  return { "Content-Type": "application/json", "X-Centrale-Timestamp": timestamp, "X-Centrale-Signature": signLink(secret, { method, path, timestamp, body }) };
}

/** Échoue fermé : sans secret robuste, aucun appel n'est accepté. */
export function verifyLink(secret: string | undefined, p: { method: string; path: string; body: string; headers: Headers; now?: number }): boolean {
  if (!secret || secret.length < LINK_SECRET_MIN) return false;
  const timestamp = p.headers.get("x-centrale-timestamp") ?? "";
  const signature = p.headers.get("x-centrale-signature") ?? "";
  if (!/^\d{1,12}$/.test(timestamp)) return false;
  if (Math.abs((p.now ?? Date.now()) / 1000 - Number(timestamp)) > LINK_MAX_AGE_SECONDS) return false;
  const expected = Buffer.from(signLink(secret, { method: p.method, path: p.path, timestamp, body: p.body }));
  const given = Buffer.from(signature);
  return given.length === expected.length && timingSafeEqual(given, expected);
}
