// lib/admin-log.ts : journal d'administration en base. N'interrompt jamais l'opération : si la table n'existe pas
// encore (migration non appliquée), l'événement reste dans les journaux du serveur comme avant.
import { clientIp } from "@/lib/security"

export type AdminAction =
  | "site.connexion"
  | "site.connexion.refus"
  | "site.deconnexion"
  | "site.offre.creation"
  | "site.offre.modification"
  | "site.offre.prolongation"
  | "site.offre.suppression"
  | "site.notification"
  | "site.revocation"

export async function adminLog(req: Request | null, action: AdminAction, who: string, target?: string) {
  try {
    const { prisma } = await import("@/lib/prisma")
    await prisma.adminLog.create({ data: { action, who: who.slice(0, 254), target: target?.slice(0, 300), ip: req ? clientIp(req).slice(0, 60) : null } })
  } catch (e) {
    console.error("[admin] journal indisponible", { action, erreur: e instanceof Error ? e.name : "inconnue" })
  }
}
