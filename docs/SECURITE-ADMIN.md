# Administration d'artivisio.com : sécurité et liaison ArtiVisio Pro

Mis à jour le 1er décembre 2026.

## 1. Session administrateur

| Mesure | Où |
|---|---|
| Cookie `__Host-av_admin` en production (httpOnly, Secure, SameSite=Strict, sans Domain) | `lib/auth.ts` |
| JWT HS256 signé avec `JWT_SECRET` (32 caractères minimum, sinon aucune session), émetteur et audience vérifiés, 2 h | `lib/auth.ts` |
| Session liée au compte : empreinte du mot de passe haché dans le jeton. Changer le mot de passe ou supprimer le compte déconnecte immédiatement toutes les sessions | `getAdmin()` |
| Chaque route d'administration revérifie la session (et le compte en base), pas seulement `proxy.ts` | `requireAdmin()` |
| Modifications refusées si elles viennent d'un autre site (Sec-Fetch-Site / Origin) : protection contre la falsification de requête | `requireAdmin()`, connexion, déconnexion |
| Connexion : 5 essais par compte et 10 par IP toutes les 15 min, réponse identique que le compte existe ou non, journal des connexions (e-mail masqué, jamais le mot de passe) | `app/api/control/authentification/route.ts` |
| Pages `/admin` : `no-store`, `noindex`, `X-Frame-Options: DENY`, `frame-ancestors 'none'` | `next.config.mjs`, `proxy.ts` |
| Saisie des offres validée côté serveur (pays et secteur connus, date, e-mail, lien http(s), un moyen de candidature obligatoire) | `lib/offer-input.ts` |
| Journal des actions : création, modification, prolongation, suppression (identifiant de l'offre et administrateur) | `offers-control`, `offres` |

À faire côté hébergement :
- `JWT_SECRET` : 64 caractères aléatoires (`openssl rand -base64 48`). Le changer déconnecte toutes les sessions.
- Après déploiement, chaque administrateur doit se reconnecter une fois (nouveau nom de cookie).

## 2. Liaison ArtiVisio Pro (flux des offres)

ArtiVisio Pro importe les offres par `GET https://www.artivisio.com/api/jobs/get-offers`. Le **format du corps ne change pas**.

Quand la variable `PRO_SYNC_SECRET` (32 caractères minimum, la même des deux côtés) est définie sur Vercel, chaque réponse porte :

```
X-ArtiVisio-Timestamp: <secondes Unix>
X-ArtiVisio-Signature: sha256=<HMAC-SHA256(PRO_SYNC_SECRET, "<timestamp>.<corps brut>") en hexadécimal>
```

Vérification à ajouter dans ArtiVisio Pro V2 (`services/offer-sync.service.ts`), **avant** `JSON.parse` :

```ts
import { createHmac, timingSafeEqual } from "node:crypto"

const raw = await res.text()
const ts = res.headers.get("x-artivisio-timestamp") ?? ""
const sig = res.headers.get("x-artivisio-signature") ?? ""
const expected = "sha256=" + createHmac("sha256", process.env.PRO_SYNC_SECRET!).update(`${ts}.${raw}`).digest("hex")
const fresh = Math.abs(Date.now() / 1000 - Number(ts)) < 300 // anti-rejeu : 5 minutes
if (!fresh || sig.length !== expected.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
  throw new Error("Flux ArtiVisio non authentique : synchronisation annulée")
}
const feed = JSON.parse(raw)
```

Ce que cela garantit : les offres importées par Pro viennent bien d'artivisio.com et n'ont pas été modifiées en route. Une réponse rejouée plus de 5 minutes après est refusée.

Limite connue : le flux reste public (le site l'utilise lui-même) et contient l'e-mail de candidature saisi par l'employeur, qui est de toute façon affiché sur l'offre.
