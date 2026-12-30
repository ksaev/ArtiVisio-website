"use client"

import Link from "next/link"
import { useCallback, useEffect, useMemo, useState } from "react"
import {
  ArrowRight,
  CalendarPlus,
  Copy,
  ExternalLink,
  Link2,
  MousePointerClick,
  Pencil,
  RefreshCw,
  Search,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { offerDecisions, sectorYield } from "@/lib/offer-decisions"
import { countryLabel, jobPath, sectorLabel } from "@/lib/jobs"
import { ConfirmDialog, adminFetch, useNotice, useCan } from "./admin-shell"

type Offer = {
  id: number
  title: string
  company: string
  location: string
  type: string
  sector: string
  posted: string
  expire: string
  mail: string
  link: string
  countryId: string
  clickCount: number | null
  shareCount: number | null
  description: string
  requirements: string
}
type Data = {
  offers: Offer[]
  stats: {
    total: number
    activeCount: number
    expiredCount: number
    closingSoon: number
    noApplyChannel: number
    offersBySector: { sector: string; count: number }[]
    totalClicks: number
    totalShares: number
  }
  pro: { feedUrl: string; proUrl: string; signed: boolean; exposedOpen: number }
}
type Tab = "open" | "soon" | "closed"
type Sort = "recent" | "expire" | "clicks"
const SORTS: Record<Sort, (a: Offer, b: Offer) => number> = {
  recent: (a, b) => b.posted.localeCompare(a.posted),
  expire: (a, b) => a.expire.localeCompare(b.expire),
  clicks: (a, b) => (b.clickCount ?? 0) - (a.clickCount ?? 0),
}

const fmt = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" })
const daysTo = (iso: string) => Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000)

export default function DashboardView() {
  const notify = useNotice()
  const can = useCan()
  const canWrite = can("artivisio.offres.ecrire")
  const canDelete = can("artivisio.offres.supprimer")
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState(false)
  const [tab, setTab] = useState<Tab>("open")
  const [q, setQ] = useState("")
  const [sort, setSort] = useState<Sort>("recent")
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [confirm, setConfirm] = useState<{ ids: number[]; label: string } | null>(null)
  const [busy, setBusy] = useState<number | "bulk" | null>(null)

  const load = useCallback(async () => {
    setError(false)
    try {
      const res = await adminFetch("/api/control/authentification/offers-control")
      if (!res.ok) throw new Error()
      setData(await res.json())
    } catch {
      setError(true)
    }
  }, [])
  useEffect(() => {
    load()
  }, [load])

  const lists = useMemo(() => {
    const now = Date.now()
    const offers = [...(data?.offers ?? [])].sort(SORTS[sort])
    const needle = q.trim().toLowerCase()
    const match = (o: Offer) => !needle || `${o.title} ${o.company} ${o.location}`.toLowerCase().includes(needle)
    const open = offers.filter((o) => new Date(o.expire).getTime() >= now)
    return {
      open: open.filter(match),
      soon: open.filter((o) => daysTo(o.expire) <= 7).filter(match),
      closed: offers.filter((o) => new Date(o.expire).getTime() < now).filter(match),
    }
  }, [data, q, sort])
  const rows = lists[tab]

  useEffect(() => setSelected(new Set()), [tab, q])

  const extend = async (id: number, days: number) => {
    setBusy(id)
    try {
      const res = await adminFetch("/api/control/authentification/offers-control", { method: "PATCH", body: JSON.stringify({ id, action: "extend", days }) })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error)
      notify("success", `Offre prolongée de ${days} jours.`)
      await load()
    } catch (e) {
      notify("error", e instanceof Error && e.message ? e.message : "Prolongation impossible.")
    } finally {
      setBusy(null)
    }
  }

  const remove = async (ids: number[]) => {
    setConfirm(null)
    setBusy(ids.length > 1 ? "bulk" : ids[0])
    try {
      const res = await adminFetch(`/api/control/authentification/offers-control?ids=${ids.join(",")}`, { method: "DELETE" })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error)
      notify("success", json.message)
      setSelected(new Set())
      await load()
    } catch (e) {
      notify("error", e instanceof Error && e.message ? e.message : "Suppression impossible.")
    } finally {
      setBusy(null)
    }
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-red-200 bg-white p-8 text-center">
        <p className="font-semibold">Les données n&apos;ont pas pu être chargées.</p>
        <button type="button" onClick={load} className="mt-4 inline-flex h-10 items-center gap-2 rounded-full bg-amber-700 px-4 text-sm font-semibold text-white">
          <RefreshCw className="h-4 w-4" /> Réessayer
        </button>
      </div>
    )
  }
  if (!data) return <DashboardSkeleton />

  const { stats, pro } = data
  const decisions = offerDecisions(data.offers)
  const yields = sectorYield(data.offers)
  const maxYield = Math.max(1, ...yields.map((y) => y.average))
  const maxSector = Math.max(1, ...stats.offersBySector.map((s) => s.count))
  const top = [...data.offers].sort((a, b) => (b.clickCount ?? 0) - (a.clickCount ?? 0)).slice(0, 5).filter((o) => (o.clickCount ?? 0) > 0)

  return (
    <div className="space-y-6">
      {/* Indicateurs */}
      <section aria-label="Indicateurs" className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Kpi label="Offres ouvertes" value={stats.activeCount} tone="emerald" />
        <Kpi label="Clôture sous 7 jours" value={stats.closingSoon} tone={stats.closingSoon ? "amber" : "stone"} />
        <Kpi label="Offres clôturées" value={stats.expiredCount} tone="stone" />
        <Kpi label="Clics « Postuler »" value={stats.totalClicks} icon={MousePointerClick} />
        <Kpi label="Partages" value={stats.totalShares} icon={Share2} />
      </section>

      {/* Décisions à prendre, la plus urgente d'abord */}
      {stats.activeCount === 0 ? (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900">
          <p>Aucune offre ouverte : la page Offres d&apos;emploi et ArtiVisio Pro n&apos;affichent rien de nouveau.</p>
          <Link href="/admin/dashboard/create-offer" className="font-semibold underline">Publier une offre</Link>
        </section>
      ) : decisions.length > 0 ? (
        <section aria-labelledby="decisions-title" className="rounded-2xl border border-[#e7dccf] bg-white">
          <h2 id="decisions-title" className="px-5 pb-3 pt-4 font-semibold">À traiter <span className="tabular-nums text-[#8a7361]">{decisions.length}</span></h2>
          <ul className="max-h-80 divide-y divide-[#f2ebe2] overflow-y-auto border-t border-[#f2ebe2]">
            {decisions.map((x) => (
              <li key={`${x.kind}-${x.id}`} className="flex flex-col gap-2 px-5 py-3 text-sm sm:flex-row sm:items-center sm:gap-4">
                <span className={cn("w-32 shrink-0 text-xs font-semibold", x.urgent ? "text-red-700" : "text-amber-700")}>{x.label}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{x.title} <span className="font-normal text-[#7a6554]">· {x.company}</span></span>
                  <span className="block text-xs text-[#7a6554]">{x.advice}</span>
                </span>
                <Link href={`/admin/dashboard/offres/${x.id}`} className="inline-flex shrink-0 items-center gap-1 font-semibold text-amber-800 hover:underline">
                  {x.action} <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-3">
        {/* Tableau des offres */}
        <section aria-labelledby="offres-title" className="overflow-hidden rounded-2xl border border-[#e7dccf] bg-white xl:col-span-2">
          <div className="flex flex-col gap-3 border-b border-[#efe6db] p-4 md:flex-row md:flex-wrap md:items-center md:justify-between">
            <h2 id="offres-title" className="sr-only">Offres</h2>
            <div role="tablist" aria-label="Filtrer les offres" className="flex gap-1 rounded-full bg-[#f7f3ee] p-1">
              {(
                [
                  ["open", "Ouvertes", lists.open.length],
                  ["soon", "Clôture proche", lists.soon.length],
                  ["closed", "Clôturées", lists.closed.length],
                ] as const
              ).map(([id, label, n]) => (
                <button
                  key={id}
                  role="tab"
                  type="button"
                  aria-selected={tab === id}
                  onClick={() => setTab(id)}
                  className={cn(
                    "rounded-full px-3 py-1.5 text-xs font-semibold transition-colors sm:text-sm",
                    tab === id ? "bg-white text-[#2b2016] shadow-sm" : "text-[#7a6554] hover:text-[#2b2016]",
                  )}
                >
                  {label} <span className="tabular-nums text-[#a8927c]">{n}</span>
                </button>
              ))}
            </div>
            <div className="flex flex-1 flex-col gap-2 sm:flex-row md:justify-end">
            <label>
              <span className="sr-only">Trier les offres</span>
              <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="h-10 w-full rounded-full border border-[#e7dccf] bg-white px-3 text-sm focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20 sm:w-auto">
                <option value="recent">Plus récentes</option>
                <option value="expire">Date limite</option>
                <option value="clicks">Plus cliquées</option>
              </select>
            </label>
            <label className="relative">
              <span className="sr-only">Rechercher une offre</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#a8927c]" aria-hidden="true" />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Titre, entreprise, ville…"
                className="h-10 w-full rounded-full border border-[#e7dccf] bg-white pl-9 pr-3 text-sm focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20 sm:w-64"
              />
            </label>
            </div>
          </div>

          {canDelete && tab === "closed" && selected.size > 0 && (
            <div className="flex items-center justify-between gap-3 border-b border-[#efe6db] bg-red-50/60 px-4 py-2.5 text-sm">
              <span>{selected.size} offre(s) sélectionnée(s)</span>
              <button
                type="button"
                disabled={busy === "bulk"}
                onClick={() => setConfirm({ ids: [...selected], label: `${selected.size} offres clôturées` })}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" /> Supprimer la sélection
              </button>
            </div>
          )}

          {rows.length === 0 ? (
            <p className="p-10 text-center text-sm text-[#7a6554]">
              {q ? "Aucune offre ne correspond à cette recherche." : tab === "open" ? "Aucune offre ouverte." : tab === "soon" ? "Aucune offre ne se clôture dans les 7 jours." : "Aucune offre clôturée."}
            </p>
          ) : (
            <ul className="divide-y divide-[#f2ebe2]">
              {canDelete && tab === "closed" && (
                <li className="flex items-center gap-3 bg-[#fbf8f4] px-4 py-2 text-xs text-[#7a6554]">
                  <input
                    type="checkbox"
                    aria-label="Tout sélectionner"
                    checked={selected.size === rows.length}
                    onChange={(e) => setSelected(e.target.checked ? new Set(rows.map((r) => r.id)) : new Set())}
                    className="h-4 w-4 accent-amber-700"
                  />
                  Tout sélectionner
                </li>
              )}
              {rows.map((o) => {
                const d = daysTo(o.expire)
                const closed = d < 1 && new Date(o.expire).getTime() < Date.now()
                const noChannel = !o.mail?.trim() && !o.link?.trim()
                return (
                  <li key={o.id} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center">
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      {canDelete && tab === "closed" && (
                        <input
                          type="checkbox"
                          aria-label={`Sélectionner ${o.title}`}
                          checked={selected.has(o.id)}
                          onChange={() =>
                            setSelected((s) => {
                              const n = new Set(s)
                              n.has(o.id) ? n.delete(o.id) : n.add(o.id)
                              return n
                            })
                          }
                          className="mt-1 h-4 w-4 accent-amber-700"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{o.title}</p>
                        <p className="mt-0.5 truncate text-sm text-[#7a6554]">
                          {o.company} · {[o.location, countryLabel(o.countryId)].filter(Boolean).join(", ")}
                        </p>
                        <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#7a6554]">
                          <span className={cn("font-semibold", closed ? "text-stone-500" : d <= 3 ? "text-red-700" : d <= 7 ? "text-amber-700" : "text-emerald-700")}>
                            {closed ? `Clôturée le ${fmt(o.expire)}` : d <= 1 ? "Clôture aujourd'hui ou demain" : `Clôture dans ${d} j (${fmt(o.expire)})`}
                          </span>
                          <span>{sectorLabel(o.sector) || o.sector}</span>
                          <span className="inline-flex items-center gap-1"><MousePointerClick className="h-3 w-3" /> {o.clickCount ?? 0}</span>
                          <span className="inline-flex items-center gap-1"><Share2 className="h-3 w-3" /> {o.shareCount ?? 0}</span>
                          {noChannel && <span className="font-semibold text-red-700">Sans moyen de candidature</span>}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-1.5 sm:justify-end">
                      <IconLink href={jobPath(o)} label="Voir sur le site" external>
                        <ExternalLink className="h-4 w-4" />
                      </IconLink>
                      {canWrite && (<>
                      <IconLink href={`/admin/dashboard/offres/${o.id}`} label="Modifier">
                        <Pencil className="h-4 w-4" />
                      </IconLink>
                      <IconLink href={`/admin/dashboard/create-offer?from=${o.id}`} label="Réutiliser pour une nouvelle offre">
                        <Copy className="h-4 w-4" />
                      </IconLink>
                      <label className="relative">
                        <span className="sr-only">Prolonger {o.title}</span>
                        <CalendarPlus className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7a6554]" aria-hidden="true" />
                        <select
                          value=""
                          disabled={busy === o.id}
                          onChange={(e) => e.target.value && extend(o.id, Number(e.target.value))}
                          className="h-9 appearance-none rounded-full border border-[#e7dccf] bg-white pl-8 pr-3 text-xs font-semibold text-[#5c4a3c] hover:border-amber-600 disabled:opacity-50"
                        >
                          <option value="">Prolonger</option>
                          <option value="7">+ 7 jours</option>
                          <option value="15">+ 15 jours</option>
                          <option value="30">+ 30 jours</option>
                        </select>
                      </label>
                      </>)}
                      {canDelete && <button
                        type="button"
                        onClick={() => setConfirm({ ids: [o.id], label: `« ${o.title} »` })}
                        disabled={busy === o.id}
                        aria-label={`Supprimer ${o.title}`}
                        className="flex h-9 w-9 items-center justify-center rounded-full text-red-600 ring-1 ring-[#e7dccf] hover:bg-red-50 hover:ring-red-200 disabled:opacity-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>}
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        <div className="space-y-6">
          {/* Liaison ArtiVisio Pro */}
          <section aria-labelledby="pro-title" className="rounded-2xl border border-[#e7dccf] bg-white p-5">
            <div className="flex items-center justify-between">
              <h2 id="pro-title" className="font-semibold">Liaison ArtiVisio Pro</h2>
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1",
                  pro.signed ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : "bg-amber-50 text-amber-800 ring-amber-200",
                )}
              >
                {pro.signed ? <ShieldCheck className="h-3.5 w-3.5" /> : <ShieldAlert className="h-3.5 w-3.5" />}
                {pro.signed ? "Flux signé" : "Flux non signé"}
              </span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-[#5c4a3c]">
              ArtiVisio Pro importe les offres publiées ici. {pro.exposedOpen} offre(s) ouverte(s) sont actuellement transmises.
            </p>
            <dl className="mt-4 space-y-2 text-xs">
              <div className="flex gap-2">
                <dt className="w-24 shrink-0 text-[#a8927c]">Flux</dt>
                <dd className="min-w-0 break-all font-mono text-[#5c4a3c]">{pro.feedUrl}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="w-24 shrink-0 text-[#a8927c]">Intégrité</dt>
                <dd className="text-[#5c4a3c]">
                  {pro.signed
                    ? "Chaque réponse est signée (HMAC-SHA256, horodatée)."
                    : "Ajoutez PRO_SYNC_SECRET (32 caractères ou plus) sur Vercel et dans ArtiVisio Pro pour signer le flux."}
                </dd>
              </div>
            </dl>
            <a href={pro.proUrl} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-amber-800 hover:underline">
              <Link2 className="h-4 w-4" /> Ouvrir ArtiVisio Pro
            </a>
          </section>

          {/* Secteurs */}
          <section aria-labelledby="secteurs-title" className="rounded-2xl border border-[#e7dccf] bg-white p-5">
            <h2 id="secteurs-title" className="font-semibold">Offres ouvertes par secteur</h2>
            {stats.offersBySector.length === 0 ? (
              <p className="mt-3 text-sm text-[#7a6554]">Aucune offre ouverte.</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {stats.offersBySector.slice(0, 8).map((s) => (
                  <li key={s.sector}>
                    <div className="flex justify-between gap-3 text-xs">
                      <span className="truncate text-[#5c4a3c]">{sectorLabel(s.sector) || s.sector}</span>
                      <span className="font-semibold tabular-nums">{s.count}</span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#f2ebe2]">
                      <div className="h-full rounded-full bg-amber-600" style={{ width: `${(s.count / maxSector) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Intérêt des candidats par secteur, sur tout l'historique */}
          {yields.length > 1 && (
            <section aria-labelledby="interet-title" className="rounded-2xl border border-[#e7dccf] bg-white p-5">
              <h2 id="interet-title" className="font-semibold">Ce que les candidats recherchent</h2>
              <p className="mt-0.5 text-sm text-[#7a6554]">Clics « Postuler » par offre, secteurs d&apos;au moins 2 offres.</p>
              <ul className="mt-4 space-y-3">
                {yields.slice(0, 6).map((y) => (
                  <li key={y.sector}>
                    <div className="flex justify-between gap-3 text-xs">
                      <span className="truncate text-[#5c4a3c]">{sectorLabel(y.sector) || y.sector} <span className="text-[#8a7361]">({y.count} offres)</span></span>
                      <span className="font-semibold tabular-nums">{y.average.toLocaleString("fr-FR", { maximumFractionDigits: 1 })}</span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#f2ebe2]">
                      <div className="h-full rounded-full bg-[#5c4a3c]" style={{ width: `${(y.average / maxYield) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Offres les plus consultées */}
          {top.length > 0 && (
            <section aria-labelledby="top-title" className="rounded-2xl border border-[#e7dccf] bg-white p-5">
              <h2 id="top-title" className="font-semibold">Les plus cliquées</h2>
              <ol className="mt-3 space-y-2.5">
                {top.map((o, i) => (
                  <li key={o.id} className="flex items-center gap-3 text-sm">
                    <span className="w-4 text-xs font-bold tabular-nums text-[#a8927c]">{i + 1}</span>
                    <span className="min-w-0 flex-1 truncate">{o.title}</span>
                    <span className="text-xs font-semibold tabular-nums text-[#5c4a3c]">{o.clickCount}</span>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={!!confirm}
        danger
        title="Supprimer définitivement ?"
        body={<>Vous allez supprimer {confirm?.label}. L&apos;offre disparaîtra du site et d&apos;ArtiVisio Pro. Cette action est irréversible.</>}
        confirmLabel="Supprimer"
        onCancel={() => setConfirm(null)}
        onConfirm={() => confirm && remove(confirm.ids)}
      />
    </div>
  )
}

function Kpi({ label, value, tone, icon: Icon }: { label: string; value: number; tone?: "emerald" | "amber" | "stone"; icon?: typeof Share2 }) {
  return (
    <div className="rounded-2xl border border-[#e7dccf] bg-white p-4">
      <p className="flex items-center gap-1.5 text-xs font-medium text-[#7a6554]">
        {tone && <span className={cn("h-2 w-2 rounded-full", tone === "emerald" ? "bg-emerald-500" : tone === "amber" ? "bg-amber-500" : "bg-stone-300")} />}
        {Icon && <Icon className="h-3.5 w-3.5" aria-hidden="true" />}
        {label}
      </p>
      <p className="mt-2 font-display text-3xl font-semibold tabular-nums">{value}</p>
    </div>
  )
}

function IconLink({ href, label, external, children }: { href: string; label: string; external?: boolean; children: React.ReactNode }) {
  const cls = "flex h-9 w-9 items-center justify-center rounded-full text-[#5c4a3c] ring-1 ring-[#e7dccf] hover:text-amber-800 hover:ring-amber-600"
  return external ? (
    <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label} title={label} className={cls}>
      {children}
    </a>
  ) : (
    <Link href={href} aria-label={label} title={label} className={cls}>
      {children}
    </Link>
  )
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Chargement">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-24 animate-pulse rounded-2xl bg-white" />
        ))}
      </div>
      <div className="h-96 animate-pulse rounded-2xl bg-white" />
    </div>
  )
}
