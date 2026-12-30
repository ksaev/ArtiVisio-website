// POST /api/control/centrale/resume : appel signé de Pro, indicateurs du site (totaux uniquement, aucune donnée personnelle).
import { NextResponse } from "next/server"
import { rescueOnly } from "@/lib/auth"
import { readCentraleBody } from "@/lib/centrale"
import { prisma } from "@/lib/prisma"

export async function POST(req: Request) {
  const r = await readCentraleBody(req)
  if ("denied" in r) return r.denied
  const now = new Date()
  const plus = (days: number) => new Date(now.getTime() + days * 86_400_000)
  const [total, open, closingSoon, published30, sums, newsletter, adminSessions, refusedLogins24h, top] = await Promise.all([
    prisma.jobOffer.count(),
    prisma.jobOffer.count({ where: { expire: { gte: now } } }),
    prisma.jobOffer.count({ where: { expire: { gte: now, lte: plus(7) } } }),
    prisma.jobOffer.count({ where: { posted: { gte: plus(-30) } } }),
    prisma.jobOffer.aggregate({ _sum: { clickCount: true, shareCount: true } }),
    prisma.newsletter.count(),
    prisma.adminSession.count({ where: { revokedAt: null, expiresAt: { gt: now } } }),
    prisma.adminLog.count({ where: { action: "site.connexion.refus", at: { gte: plus(-1) } } }),
    prisma.jobOffer.findMany({ where: { clickCount: { gt: 0 } }, orderBy: { clickCount: "desc" }, take: 5, select: { id: true, title: true, company: true, clickCount: true } }),
  ])
  return NextResponse.json(
    {
      generatedAt: now.toISOString(),
      offers: { total, open, closingSoon, published30 },
      clicks: sums._sum.clickCount ?? 0,
      shares: sums._sum.shareCount ?? 0,
      newsletter,
      adminSessions,
      passwordLogin: rescueOnly() ? "secours" : "tous",
      refusedLogins24h,
      top: top.map((o) => ({ id: o.id, title: o.title, company: o.company, clicks: o.clickCount ?? 0 })),
    },
    { headers: { "Cache-Control": "no-store" } },
  )
}
