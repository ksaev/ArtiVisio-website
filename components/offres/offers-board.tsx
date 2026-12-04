"use client"

import Link from "next/link"
import { useEffect, useMemo, useState } from "react"
import { useSearchParams } from "next/navigation"
import { AnimatePresence, MotionConfig, motion } from "framer-motion"
import { ArrowRight, ArrowUpRight, ChevronDown, MapPin, RotateCcw, Search, SlidersHorizontal } from "lucide-react"
import { cn } from "@/lib/utils"
import { PRO_URL } from "@/lib/site"
import {
  closingLabel,
  countryLabel,
  daysLeft,
  fetchJobs,
  initials,
  isExpired,
  isNew,
  jobPath,
  parseFrDate,
  sectorLabel,
  type JobOffer,
} from "@/lib/jobs"

const ease = [0.22, 1, 0.36, 1] as const
const PAGE = 12
type Sort = "recent" | "closing"

export default function OffersBoard() {
  const params = useSearchParams()
  const [jobs, setJobs] = useState<JobOffer[] | null>(null)
  const [error, setError] = useState(false)

  const [q, setQ] = useState(params.get("q") ?? "")
  const [sector, setSector] = useState(params.get("secteur") ?? "all")
  const [country, setCountry] = useState(params.get("pays") ?? "all")
  const [type, setType] = useState(params.get("contrat") ?? "all")
  const [sort, setSort] = useState<Sort>(params.get("tri") === "cloture" ? "closing" : "recent")
  const [shown, setShown] = useState(PAGE)

  const load = () => {
    setError(false)
    setJobs(null)
    fetchJobs()
      .then(setJobs)
      .catch(() => {
        setError(true)
        setJobs([])
      })
  }
  useEffect(load, [])

  // Filtres dans l'adresse : une recherche se partage par lien.
  useEffect(() => {
    const sp = new URLSearchParams()
    if (q.trim()) sp.set("q", q.trim())
    if (sector !== "all") sp.set("secteur", sector)
    if (country !== "all") sp.set("pays", country)
    if (type !== "all") sp.set("contrat", type)
    if (sort === "closing") sp.set("tri", "cloture")
    const qs = sp.toString()
    window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname)
    setShown(PAGE)
  }, [q, sector, country, type, sort])

  const now = useMemo(() => new Date(), [])
  const open = useMemo(() => (jobs ?? []).filter((j) => !isExpired(j, now)), [jobs, now])
  const closed = useMemo(() => (jobs ?? []).filter((j) => isExpired(j, now)), [jobs, now])

  // Options proposées : uniquement les valeurs présentes dans les offres ouvertes.
  const options = useMemo(() => {
    const uniq = (xs: string[]) => [...new Set(xs.filter(Boolean))]
    return {
      sectors: uniq(open.map((j) => j.sector)).map((id) => ({ id, label: sectorLabel(id) || id })).sort((a, b) => a.label.localeCompare(b.label, "fr")),
      countries: uniq(open.map((j) => j.countryId)).map((id) => ({ id, label: countryLabel(id) || id })).sort((a, b) => a.label.localeCompare(b.label, "fr")),
      types: uniq(open.map((j) => j.type?.trim())).sort((a, b) => a.localeCompare(b, "fr")),
    }
  }, [open])

  const matches = (j: JobOffer) => {
    const needle = q.trim().toLowerCase()
    const hay = `${j.title} ${j.company} ${j.location} ${countryLabel(j.countryId)}`.toLowerCase()
    return (
      (!needle || hay.includes(needle)) &&
      (sector === "all" || j.sector === sector) &&
      (country === "all" || j.countryId === country) &&
      (type === "all" || j.type?.trim() === type)
    )
  }

  const results = useMemo(() => {
    const list = open.filter(matches)
    if (sort === "closing") {
      list.sort((a, b) => (parseFrDate(a.expire)?.getTime() ?? Infinity) - (parseFrDate(b.expire)?.getTime() ?? Infinity))
    }
    return list
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, q, sector, country, type, sort])
  const closedResults = useMemo(() => closed.filter(matches).slice(0, 12), [closed, q, sector, country, type]) // eslint-disable-line react-hooks/exhaustive-deps

  const filtered = q.trim() !== "" || sector !== "all" || country !== "all" || type !== "all"
  const reset = () => {
    setQ("")
    setSector("all")
    setCountry("all")
    setType("all")
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="bg-[#fcfaf6]">
        {/* ── Introduction ── */}
        <section className="relative overflow-hidden av-page-top pb-12 lg:pb-16">
          <div aria-hidden="true" className="av-grid-paper absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)]" />
          <div className="relative mx-auto grid max-w-7xl items-end gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
            <div className="lg:col-span-8">
              <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="av-eyebrow">
                Offres d&apos;emploi
              </motion.p>
              <motion.h1
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: 0.05, ease }}
                className="mt-4 font-display text-[2.3rem] font-semibold leading-[1.04] tracking-[-0.025em] av-ink sm:text-5xl lg:text-[3.8rem]"
              >
                Des offres vérifiées, <span className="av-brand-text">en Afrique et à distance.</span>
              </motion.h1>
              <motion.p
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: 0.15 }}
                className="mt-5 max-w-2xl text-lg leading-relaxed av-ink-soft"
              >
                Chaque offre est relue par l&apos;équipe ArtiVisio avant sa publication. Vous postulez directement auprès de
                l&apos;employeur, sans intermédiaire et sans frais.
              </motion.p>
            </div>

            {/* Chiffres lus en direct dans les offres */}
            <motion.dl
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: open.length ? 1 : 0, y: open.length ? 0 : 16 }}
              transition={{ duration: 0.6, ease }}
              className={cn("grid grid-cols-3 divide-x divide-[#ecdfcf] rounded-2xl border border-[#ecdfcf] bg-white/80 lg:col-span-4", jobs !== null && open.length === 0 && "hidden")}
              aria-live="polite"
            >
              {[
                { n: open.length, l: open.length > 1 ? "offres ouvertes" : "offre ouverte" },
                { n: new Set(open.map((j) => j.countryId)).size, l: "pays" },
                { n: new Set(open.map((j) => j.sector)).size, l: "secteurs" },
              ].map((s) => (
                <div key={s.l} className="px-4 py-4 text-center sm:py-5">
                  <dt className="sr-only">{s.l}</dt>
                  <dd>
                    <span className="block font-display text-3xl font-semibold tabular-nums av-ink">{s.n}</span>
                    <span className="mt-0.5 block text-xs av-muted">{s.l}</span>
                  </dd>
                </div>
              ))}
            </motion.dl>
          </div>
        </section>

        {/* ── Recherche et filtres ── */}
        <div
          className={cn(
            "z-30 border-y border-[#ecdfcf] bg-[#fcfaf6]/95 backdrop-blur lg:sticky lg:top-[calc(var(--av-promo-h)+5rem)]",
            jobs !== null && open.length === 0 && "hidden",
          )}
        >
          <form
            role="search"
            onSubmit={(e) => e.preventDefault()}
            className="mx-auto grid max-w-7xl grid-cols-2 gap-2 px-4 py-3.5 sm:gap-2.5 sm:px-6 lg:grid-cols-[1.6fr_repeat(4,minmax(0,1fr))] lg:px-8"
          >
            <label className="relative col-span-2 lg:col-span-1">
              <span className="sr-only">Rechercher un poste, une entreprise ou une ville</span>
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 av-muted" aria-hidden="true" />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Poste, entreprise, ville…"
                className="h-12 w-full rounded-full border border-[#dccbb8] bg-white pl-11 pr-4 text-[0.95rem] av-ink placeholder:text-[#9a8a7a] focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
              />
            </label>
            <Select label="Secteur" value={sector} onChange={setSector} all="Tous les secteurs" options={options.sectors.map((s) => ({ value: s.id, label: s.label }))} />
            <Select label="Pays" value={country} onChange={setCountry} all="Tous les pays" options={options.countries.map((c) => ({ value: c.id, label: c.label }))} />
            <Select label="Contrat" value={type} onChange={setType} all="Tous les contrats" options={options.types.map((t) => ({ value: t, label: t }))} />
            <Select
              label="Trier"
              value={sort}
              onChange={(v) => setSort(v as Sort)}
              options={[
                { value: "recent", label: "Plus récentes" },
                { value: "closing", label: "Clôture proche" },
              ]}
            />
          </form>
        </div>

        {/* ── Résultats ── */}
        <section aria-labelledby="resultats-title" className="py-10 lg:py-14">
          <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
            <div className="lg:col-span-8">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <h2 id="resultats-title" className="text-sm font-semibold av-ink-soft" aria-live="polite">
                  {jobs === null
                    ? "Chargement des offres…"
                    : `${results.length} offre${results.length > 1 ? "s" : ""} ouverte${results.length > 1 ? "s" : ""}${filtered ? " pour cette recherche" : ""}`}
                </h2>
                {filtered && (
                  <button type="button" onClick={reset} className="inline-flex items-center gap-1.5 text-sm font-semibold av-brand underline decoration-amber-600/30 underline-offset-4 hover:decoration-amber-600">
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Effacer les filtres
                  </button>
                )}
              </div>

              {jobs === null && <SkeletonList />}

              {error && (
                <div role="alert" className="mt-6 rounded-[1.5rem] border border-[#ecdfcf] bg-white p-8 text-center">
                  <p className="av-ink">Les offres n&apos;ont pas pu être chargées. Vérifiez votre connexion puis réessayez.</p>
                  <button type="button" onClick={load} className="av-cta mt-5 inline-flex h-11 items-center gap-2 rounded-full px-5 font-semibold text-white">
                    <RotateCcw className="h-4 w-4" aria-hidden="true" /> Réessayer
                  </button>
                </div>
              )}

              {jobs !== null && !error && results.length === 0 && (
                <div className="mt-6 rounded-[1.5rem] border border-dashed border-[#dccbb8] bg-white/60 p-8 text-center">
                  <p className="font-display text-2xl font-semibold av-ink">
                    {filtered ? "Aucune offre ouverte pour cette recherche." : "Aucune offre ouverte en ce moment."}
                  </p>
                  <p className="mt-2 av-ink-soft">
                    {filtered ? "Élargissez la recherche ou retirez un filtre." : "Les prochaines offres seront publiées ici dès leur vérification."}
                  </p>
                  {filtered && (
                    <button type="button" onClick={reset} className="mt-5 inline-flex h-11 items-center gap-2 rounded-full border border-[#dccbb8] bg-white px-5 font-semibold av-ink hover:border-amber-600">
                      <RotateCcw className="h-4 w-4" aria-hidden="true" /> Effacer les filtres
                    </button>
                  )}
                </div>
              )}

              {results.length > 0 && (
                <ul className="mt-5 overflow-hidden rounded-[1.5rem] border border-[#ecdfcf] bg-white">
                  <AnimatePresence initial={false}>
                    {results.slice(0, shown).map((job, i) => (
                      <OfferRow key={job.id} job={job} now={now} index={i} />
                    ))}
                  </AnimatePresence>
                </ul>
              )}

              {results.length > shown && (
                <div className="mt-6 text-center">
                  <button
                    type="button"
                    onClick={() => setShown((s) => s + PAGE)}
                    className="inline-flex h-12 items-center gap-2 rounded-full border border-[#dccbb8] bg-white px-6 font-semibold av-ink hover:border-amber-600 hover:text-amber-800"
                  >
                    Afficher plus d&apos;offres <span className="av-muted">({results.length - shown})</span>
                  </button>
                </div>
              )}

              {closedResults.length > 0 && (
                <details className="group mt-10 rounded-[1.5rem] border border-[#ecdfcf] bg-white/60">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 font-semibold av-ink-soft [&::-webkit-details-marker]:hidden">
                    Offres récemment clôturées ({closedResults.length})
                    <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden="true" />
                  </summary>
                  <ul className="border-t border-[#ecdfcf]">
                    {closedResults.map((job, i) => (
                      <OfferRow key={job.id} job={job} now={now} index={i} muted />
                    ))}
                  </ul>
                </details>
              )}
            </div>

            {/* ── Colonne d'appui ── */}
            <aside className="space-y-5 lg:col-span-4 lg:pt-10">
              <div className="rounded-[1.5rem] border border-[#ecdfcf] bg-[#f6efe5] p-6">
                <p className="av-eyebrow">Avant de postuler</p>
                <h2 className="mt-3 font-display text-2xl font-semibold leading-snug av-ink">Votre candidature mérite d&apos;être remarquée.</h2>
                <p className="mt-3 text-[0.95rem] leading-relaxed av-ink-soft">
                  Un CV clair, une lettre ciblée et un entretien préparé : nos prestations se commandent en un message WhatsApp.
                </p>
                <Link href="/services" className="av-cta mt-5 inline-flex h-11 items-center gap-2 rounded-full px-5 font-semibold text-white">
                  Voir les prestations <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
              <div className="rounded-[1.5rem] border border-[#ecdfcf] bg-white p-6">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-800">ArtiVisio Pro</p>
                <p className="mt-2 font-semibold av-ink">Les offres classées selon votre profil, et chaque candidature suivie.</p>
                <p className="mt-2 text-sm leading-relaxed av-ink-soft">Votre CV créé rapidement, en portfolio en moins de 5 min. Version gratuite disponible.</p>
                <a href={PRO_URL} className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold av-brand underline decoration-amber-600/30 underline-offset-4 hover:decoration-amber-600">
                  Découvrir ArtiVisio Pro <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
              <p className="px-1 text-xs leading-relaxed av-muted">
                Conseil : ne payez jamais pour postuler à une offre d&apos;emploi. En cas de doute sur une annonce, écrivez-nous depuis la page{" "}
                <Link href="/contact" className="underline underline-offset-2 hover:text-amber-800">Contact</Link>.
              </p>
            </aside>
          </div>
        </section>

        {/* ── Recruteurs ── */}
        <section aria-labelledby="recruteurs-title" className="bg-[#2a1d12] py-16 text-[#f5ebdf] lg:py-20">
          <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 sm:px-6 lg:flex-row lg:items-end lg:justify-between lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-400">Recruteurs</p>
              <h2 id="recruteurs-title" className="mt-3 font-display text-3xl font-semibold leading-tight sm:text-4xl">
                Vous recrutez&nbsp;? <span className="text-amber-400">Publiez votre offre gratuitement.</span>
              </h2>
              <p className="mt-3 text-[#dccbb8]">Envoyez votre annonce : l&apos;équipe la vérifie puis la publie. Les candidats vous écrivent directement.</p>
            </div>
            <Link href="/add-offres" className="av-cta inline-flex h-12 shrink-0 items-center gap-2 self-start rounded-full px-6 font-semibold text-white lg:self-auto">
              Publier une offre <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </div>
    </MotionConfig>
  )
}

/* ─────────────────────────── Ligne d'offre ─────────────────────────── */

function OfferRow({ job, now, index, muted = false }: { job: JobOffer; now: Date; index: number; muted?: boolean }) {
  const left = daysLeft(job, now)
  const soon = left !== null && left <= 3
  const fresh = !muted && isNew(job, now)
  const place = [job.location, countryLabel(job.countryId)].filter(Boolean).join(", ")
  const sectorName = sectorLabel(job.sector)

  return (
    <motion.li
      layout="position"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35, delay: Math.min(index, 8) * 0.03, ease }}
      className="border-b border-[#f0e6da] last:border-b-0"
    >
      <Link
        href={jobPath(job)}
        className={cn(
          "group grid grid-cols-[3rem_1fr] gap-x-4 gap-y-3 px-4 py-5 transition-colors hover:bg-[#fcfaf6] focus-visible:bg-[#fcfaf6] focus-visible:outline-none sm:grid-cols-[3rem_1fr_auto] sm:px-6",
          muted && "opacity-70",
        )}
      >
        <span
          aria-hidden="true"
          className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#f3ebe0] font-display text-lg font-semibold text-amber-800 ring-1 ring-[#e7d9c7]"
        >
          {initials(job.company)}
        </span>

        <span className="min-w-0">
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-[1.05rem] font-bold leading-snug av-ink group-hover:text-amber-800">{job.title}</span>
            {fresh && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[0.68rem] font-semibold text-emerald-700 ring-1 ring-emerald-200">Nouvelle</span>}
            {soon && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[0.68rem] font-semibold text-amber-800 ring-1 ring-amber-200">Clôture proche</span>}
          </span>
          <span className="mt-1 flex flex-wrap items-center gap-x-2 text-sm av-ink-soft">
            <span className="font-semibold">{job.company}</span>
            {place && (
              <span className="inline-flex items-center gap-1 av-muted">
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" /> {place}
              </span>
            )}
          </span>
          <span className="mt-2.5 flex flex-wrap gap-1.5">
            {job.type?.trim() && <Chip>{job.type}</Chip>}
            {sectorName && <Chip>{sectorName}</Chip>}
            {job.salary?.trim() && <Chip>{job.salary}</Chip>}
          </span>
        </span>

        <span className="col-start-2 flex items-center justify-between gap-3 sm:col-start-3 sm:row-start-1 sm:flex-col sm:items-end sm:justify-between">
          <span className={cn("text-xs font-semibold", soon ? "text-amber-800" : "av-muted")}>{closingLabel(job, now)}</span>
          <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[#e7d9c7] text-amber-800 transition-all group-hover:border-amber-600 group-hover:bg-amber-600 group-hover:text-white">
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </span>
        </span>
      </Link>
    </motion.li>
  )
}

function Chip({ children }: { children: React.ReactNode }) {
  return <span className="rounded-full bg-[#f6efe5] px-2.5 py-1 text-xs font-medium av-ink-soft">{children}</span>
}

function Select({
  label,
  value,
  onChange,
  options,
  all,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  options: { value: string; label: string }[]
  all?: string
}) {
  return (
    <label className="relative">
      <span className="sr-only">{label}</span>
      <SlidersHorizontal className="pointer-events-none absolute left-3.5 top-1/2 hidden h-3.5 w-3.5 -translate-y-1/2 av-muted sm:block" aria-hidden="true" />
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 w-full appearance-none truncate rounded-full border border-[#dccbb8] bg-white pl-4 pr-8 text-[0.8rem] sm:pl-9 font-medium sm:h-12 sm:text-sm av-ink focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
      >
        {all && <option value="all">{all}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 av-muted" aria-hidden="true" />
    </label>
  )
}

function SkeletonList() {
  return (
    <ul className="mt-5 overflow-hidden rounded-[1.5rem] border border-[#ecdfcf] bg-white" aria-hidden="true">
      {Array.from({ length: 5 }).map((_, i) => (
        <li key={i} className="flex gap-4 border-b border-[#f0e6da] px-6 py-5 last:border-b-0">
          <span className="h-12 w-12 animate-pulse rounded-xl bg-[#f3ebe0]" />
          <span className="flex-1 space-y-2.5">
            <span className="block h-4 w-2/3 animate-pulse rounded bg-[#f3ebe0]" />
            <span className="block h-3 w-1/3 animate-pulse rounded bg-[#f6efe5]" />
            <span className="block h-6 w-1/2 animate-pulse rounded-full bg-[#f6efe5]" />
          </span>
        </li>
      ))}
    </ul>
  )
}
