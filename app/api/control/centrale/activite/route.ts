// POST /api/control/centrale/activite { q, page, size } : appel signé de Pro, journal d'administration du site.
import { NextResponse } from "next/server"
import { readCentraleBody } from "@/lib/centrale"
import { prisma } from "@/lib/prisma"
import { SUBMISSION_ACTIONS } from "@/lib/submission-guard"

const int = (v: unknown, min: number, max: number, def: number) => (Number.isInteger(v) ? Math.min(max, Math.max(min, v as number)) : def)

export async function POST(req: Request) {
  const r = await readCentraleBody(req)
  if ("denied" in r) return r.denied
  const q = typeof r.body.q === "string" ? r.body.q.trim().slice(0, 100) : ""
  const page = int(r.body.page, 1, 10_000, 1)
  const size = int(r.body.size, 1, 100, 50)
  // Les compteurs anti-abus des formulaires publics ne sont pas des opérations d'administration.
  const where = { action: { notIn: SUBMISSION_ACTIONS }, ...(q ? { who: { contains: q, mode: "insensitive" as const } } : {}) }
  const [rows, total] = await Promise.all([
    prisma.adminLog.findMany({ where, orderBy: { at: "desc" }, skip: (page - 1) * size, take: size }),
    prisma.adminLog.count({ where }),
  ])
  return NextResponse.json({ rows, total }, { headers: { "Cache-Control": "no-store" } })
}
