"use client"

import Image from "next/image"
import Link from "next/link"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { AnimatePresence, MotionConfig, motion } from "framer-motion"
import { ArrowRight, ArrowUpRight, Info, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { KSTA_URL, PRO_URL } from "@/lib/site"
import {
  CATEGORY_LABELS,
  KIND_LABELS,
  REALISATIONS,
  type Realisation,
  type RealisationCategory,
} from "@/lib/realisations"

type Filter = RealisationCategory | "all"
const ease = [0.22, 1, 0.36, 1] as const
const FEATURED = "dossier-rh-samira-benali"


export default function RealisationsGallery() {
  const [filter, setFilter] = useState<Filter>("all")
  const [openSlug, setOpenSlug] = useState<string | null>(null)

  // Lien direct vers une réalisation : /realisations#slug
  useEffect(() => {
    const fromHash = () => {
      const slug = decodeURIComponent(window.location.hash.slice(1))
      setOpenSlug(REALISATIONS.some((r) => r.slug === slug) ? slug : null)
    }
    fromHash()
    window.addEventListener("hashchange", fromHash)
    return () => window.removeEventListener("hashchange", fromHash)
  }, [])

  const open = useCallback((slug: string) => {
    history.replaceState(null, "", `#${slug}`)
    setOpenSlug(slug)
  }, [])
  const close = useCallback(() => {
    history.replaceState(null, "", window.location.pathname + window.location.search)
    setOpenSlug(null)
  }, [])

  const featured = REALISATIONS.find((r) => r.slug === FEATURED)!
  const filters: { id: Filter; label: string; count: number }[] = useMemo(
    () => [
      { id: "all", label: "Tout", count: REALISATIONS.length },
      ...(Object.keys(CATEGORY_LABELS) as RealisationCategory[]).map((c) => ({
        id: c,
        label: CATEGORY_LABELS[c],
        count: REALISATIONS.filter((r) => r.category === c).length,
      })),
    ],
    [],
  )
  const items = REALISATIONS.filter(
    (r) => (filter === "all" ? r.slug !== FEATURED : r.category === filter),
  )
  const current = REALISATIONS.find((r) => r.slug === openSlug) ?? null

  return (
    <MotionConfig reducedMotion="user">
      <div className="bg-[#fcfaf6]">
        {/* ── Introduction ── */}
        <section className="relative overflow-hidden av-page-top pb-16 lg:pb-24">
          <div aria-hidden="true" className="av-grid-paper absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)]" />
          <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
            <div className="lg:col-span-7">
              <motion.p
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5 }}
                className="av-eyebrow"
              >
                Nos réalisations
              </motion.p>
              <motion.h1
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: 0.05, ease }}
                className="mt-5 font-display text-[2.4rem] font-semibold leading-[1.03] tracking-[-0.025em] av-ink sm:text-6xl lg:text-[4.2rem]"
              >
                Des documents qui donnent <span className="av-brand-text">envie de vous rencontrer.</span>
              </motion.h1>
              <motion.p
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: 0.15 }}
                className="mt-6 max-w-xl text-lg leading-relaxed av-ink-soft"
              >
                CV, lettres de motivation et portfolios en ligne. Pour chaque exemple : le besoin de départ, le support
                conçu et ce qu&apos;il change pour le recruteur.
              </motion.p>
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.6, delay: 0.3 }}
                className="mt-7 flex max-w-xl items-start gap-3 rounded-2xl border border-[#ecdfcf] bg-white/80 p-4 text-sm leading-relaxed av-ink-soft"
              >
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                <span>
                  Ces exemples sont des <strong className="av-ink">modèles de démonstration</strong> : noms et coordonnées
                  sont fictifs. Les documents de nos clients restent confidentiels.
                </span>
              </motion.p>
            </div>

            {/* Trois feuilles posées sur la table */}
            <div aria-hidden="true" className="relative mx-auto hidden h-[440px] w-full max-w-[440px] lg:col-span-5 lg:block">
              {[
                { src: "/images/realisations/LmPro.jpg", w: 582, h: 752, cls: "left-0 top-10 w-[52%]", r: -9, d: 0.1 },
                { src: "/CVP.webp", w: 1414, h: 2000, cls: "right-0 top-0 w-[54%]", r: 7, d: 0.2 },
                { src: "/images/realisations/CV_HENRI_FELIX.jpg", w: 1653, h: 2339, cls: "left-[22%] top-16 w-[56%]", r: -1, d: 0.3 },
              ].map((s) => (
                <motion.div
                  key={s.src}
                  initial={{ opacity: 0, y: 30, rotate: 0 }}
                  animate={{ opacity: 1, y: 0, rotate: s.r }}
                  transition={{ duration: 0.9, delay: s.d, ease }}
                  className={cn("av-paper-shadow absolute overflow-hidden rounded-md bg-white", s.cls)}
                >
                  <Image src={s.src} alt="" width={s.w} height={s.h} sizes="240px" priority className="h-auto w-full" />
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* ── Le dossier complet (mise en avant) ── */}
        <section aria-labelledby="dossier-title" className="pb-16 lg:pb-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <motion.article
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.8, ease }}
              className="grid items-center gap-10 overflow-hidden rounded-[2rem] border border-[#ecdfcf] bg-[#f6efe5] p-6 sm:p-10 lg:grid-cols-12 lg:gap-8 lg:p-12"
            >
              <div className="relative lg:col-span-7">
                <div className="av-paper-shadow overflow-hidden rounded-xl border border-black/5 bg-white">
                  <div className="flex items-center gap-1.5 border-b border-black/5 bg-[#f4f1ec] px-3 py-2" aria-hidden="true">
                    <span className="h-2 w-2 rounded-full bg-[#e8ddd0]" />
                    <span className="h-2 w-2 rounded-full bg-[#e8ddd0]" />
                    <span className="h-2 w-2 rounded-full bg-[#e8ddd0]" />
                  </div>
                  <Image
                    src={featured.images[0].src}
                    alt={featured.images[0].alt}
                    width={featured.images[0].width}
                    height={featured.images[0].height}
                    sizes="(min-width: 1024px) 55vw, 100vw"
                    className="h-auto w-full"
                  />
                </div>
                <div className="av-paper-shadow absolute -bottom-6 -right-2 hidden w-[30%] rotate-[5deg] overflow-hidden rounded-md bg-white sm:block">
                  <Image src={featured.images[2].src} alt={featured.images[2].alt} width={1414} height={2000} sizes="200px" className="h-auto w-full" />
                </div>
              </div>
              <div className="lg:col-span-5">
                <p className="av-eyebrow">Le dossier complet</p>
                <h2 id="dossier-title" className="mt-4 font-display text-3xl font-semibold leading-tight tracking-tight av-ink sm:text-4xl">
                  Un CV et un portfolio qui racontent la même histoire.
                </h2>
                <p className="mt-4 leading-relaxed av-ink-soft">{featured.value}</p>
                <p className="mt-3 text-sm av-muted">
                  {featured.persona} · {KIND_LABELS[featured.kind]}
                </p>
                <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
                  <button
                    type="button"
                    onClick={() => open(featured.slug)}
                    className="av-cta inline-flex h-12 items-center gap-2 rounded-full px-6 font-semibold text-white"
                  >
                    Voir le détail <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                  {featured.open && (
                    <a
                      href={featured.open.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-12 items-center gap-1.5 font-semibold av-brand underline decoration-amber-600/30 underline-offset-4 hover:decoration-amber-600"
                    >
                      {featured.open.label} <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>
            </motion.article>
          </div>
        </section>

        {/* ── Galerie ── */}
        <section aria-labelledby="galerie-title" className="pb-20 lg:pb-28">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col gap-6 border-t border-[#ecdfcf] pt-10 md:flex-row md:items-end md:justify-between">
              <h2 id="galerie-title" className="font-display text-3xl font-semibold tracking-tight av-ink sm:text-4xl">
                Toutes les réalisations
              </h2>
              <div role="group" aria-label="Filtrer par type de support" className="flex flex-wrap gap-2">
                {filters.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    aria-pressed={filter === f.id}
                    onClick={() => setFilter(f.id)}
                    className={cn(
                      "inline-flex h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors",
                      filter === f.id
                        ? "border-[#2b2016] bg-[#2b2016] text-white"
                        : "border-[#dccbb8] bg-white av-ink-soft hover:border-amber-600 hover:text-amber-800",
                    )}
                  >
                    {f.label}
                    <span className={cn("tabular-nums text-xs", filter === f.id ? "text-white/60" : "av-muted")}>{f.count}</span>
                  </button>
                ))}
              </div>
            </div>

            <motion.ul layout className="mt-10 grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-12">
              <AnimatePresence mode="popLayout">
                {items.map((r, i) => (
                  <RealisationCard key={r.slug} r={r} index={i} onOpen={open} />
                ))}
              </AnimatePresence>
            </motion.ul>
          </div>
        </section>

        {/* ── Appel à l'action ── */}
        <section aria-labelledby="cta-title" className="bg-[#2a1d12] py-20 text-[#f5ebdf] lg:py-24">
          <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:items-end lg:px-8">
            <div className="lg:col-span-7">
              <h2 id="cta-title" className="font-display text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">
                Vous souhaitez valoriser votre profil&nbsp;?{" "}
                <span className="text-amber-400">Découvrez nos accompagnements.</span>
              </h2>
              <Link
                href="/services"
                className="av-cta mt-8 inline-flex h-12 items-center gap-2 rounded-full px-6 font-semibold text-white"
              >
                Voir les accompagnements <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
            <div className="space-y-5 text-sm leading-relaxed text-[#dccbb8] lg:col-span-5">
              <p>
                Vous préférez le faire vous-même&nbsp;? Créez votre CV rapidement, transformez-le en portfolio en moins de 5 minutes et gardez vos documents avec vous, à partager en un clic, avec{" "}
                <a href={PRO_URL} className="font-semibold text-white underline decoration-white/30 underline-offset-4 hover:decoration-white">
                  ArtiVisio Pro
                </a>
                . Version gratuite disponible.
              </p>
              <p className="border-t border-white/10 pt-5">
                Site d&apos;entreprise, présentation commerciale, identité visuelle&nbsp;: ces projets sont confiés à notre partenaire{" "}
                <a
                  href={KSTA_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-white underline decoration-white/30 underline-offset-4 hover:decoration-white"
                >
                  KSTA GROUP
                </a>
                .
              </p>
            </div>
          </div>
        </section>

        <AnimatePresence>{current && <RealisationDialog key={current.slug} r={current} onClose={close} />}</AnimatePresence>
      </div>
    </MotionConfig>
  )
}

/* ─────────────────────────── Carte ─────────────────────────── */

function RealisationCard({ r, index, onOpen }: { r: Realisation; index: number; onOpen: (slug: string) => void }) {
  const img = r.images[0]
  const landscape = img.width > img.height
  const tilt = ["-rotate-[1.5deg]", "rotate-[1.2deg]", "-rotate-[0.6deg]"][index % 3]

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ duration: 0.5, delay: (index % 3) * 0.06, ease }}
      className={cn(landscape ? "sm:col-span-2 lg:col-span-8" : "lg:col-span-4")}
    >
      <button
        type="button"
        onClick={() => onOpen(r.slug)}
        aria-haspopup="dialog"
        className="group block w-full text-left focus-visible:outline-none"
      >
        <div
          className={cn(
            "relative flex items-start justify-center overflow-hidden rounded-[1.5rem] bg-[#f3ebe0] ring-amber-600 transition group-focus-visible:ring-2",
            landscape ? "aspect-[16/9] p-5 sm:p-8" : "aspect-[4/5] px-8 pt-8 sm:px-10 sm:pt-10",
          )}
        >
          <div
            className={cn(
              "av-paper-shadow overflow-hidden bg-white transition-transform duration-500 group-hover:-translate-y-1 group-hover:rotate-0",
              landscape ? "w-full rounded-lg" : cn("w-full rounded-sm", tilt),
            )}
          >
            <Image
              src={img.src}
              alt={img.alt}
              width={img.width}
              height={img.height}
              sizes={landscape ? "(min-width: 1024px) 60vw, 100vw" : "(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 90vw"}
              className="h-auto w-full"
            />
          </div>
          <span className="absolute bottom-4 right-4 flex h-11 w-11 items-center justify-center rounded-full bg-white text-amber-800 shadow-lg transition-transform duration-300 group-hover:scale-110">
            <ArrowUpRight className="h-5 w-5" aria-hidden="true" />
          </span>
        </div>
        <p className="mt-5 flex flex-wrap items-center gap-x-2 text-xs font-semibold uppercase tracking-[0.14em] text-amber-800">
          {CATEGORY_LABELS[r.category]}
          <span aria-hidden="true" className="av-muted">·</span>
          <span className="av-muted normal-case tracking-normal">{KIND_LABELS[r.kind]}</span>
        </p>
        <h3 className="mt-2 font-display text-2xl font-semibold leading-snug tracking-tight av-ink group-hover:text-amber-800">
          {r.title}
        </h3>
        <p className="mt-2 max-w-xl leading-relaxed av-ink-soft">{r.summary}</p>
        <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold av-brand underline decoration-amber-600/30 underline-offset-4 group-hover:decoration-amber-600">
          Voir le détail <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      </button>
    </motion.li>
  )
}

/* ─────────────────────────── Détail ─────────────────────────── */

function RealisationDialog({ r, onClose }: { r: Realisation; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(0)
  const img = r.images[active]

  useEffect(() => {
    const returnTo = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    ref.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return onClose()
      if (e.key !== "Tab" || !ref.current) return
      const els = ref.current.querySelectorAll<HTMLElement>("a[href], button")
      const first = els[0]
      const last = els[els.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener("keydown", onKey)
    return () => {
      document.body.style.overflow = overflow
      document.removeEventListener("keydown", onKey)
      returnTo?.focus?.()
    }
  }, [onClose])

  const rows = [
    { label: "Le besoin", text: r.need },
    { label: "Le support conçu", text: r.support },
    { label: "Ce qu'il apporte", text: r.value },
  ]

  return (
    <motion.div
      className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
    >
      <div aria-hidden="true" onClick={onClose} className="absolute inset-0 bg-[#1a0d05]/55 backdrop-blur-[2px]" />
      <motion.div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="realisation-title"
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 24 }}
        transition={{ duration: 0.4, ease }}
        className="relative grid max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-t-[1.75rem] bg-[#fcfaf6] sm:rounded-[1.75rem] lg:grid-cols-[1.1fr_1fr] lg:overflow-hidden"
      >
        <button
          type="button"
          onClick={onClose}
          data-autofocus
          aria-label="Fermer le détail"
          className="absolute right-3 top-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/90 av-ink shadow ring-1 ring-black/5 hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-600"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        {/* Aperçu */}
        <div className="flex min-h-0 flex-col bg-[#f3ebe0]">
          <div className="max-h-[38vh] min-h-0 flex-1 overflow-y-auto p-5 sm:p-8 lg:max-h-[92vh]">
            <Image
              src={img.src}
              alt={img.alt}
              width={img.width}
              height={img.height}
              sizes="(min-width: 1024px) 520px, 100vw"
              className="av-paper-shadow mx-auto h-auto w-full max-w-md rounded-sm bg-white lg:max-w-none"
            />
          </div>
          {r.images.length > 1 && (
            <div className="flex gap-2 border-t border-[#e7d9c7] px-5 py-3" role="group" aria-label="Choisir l'aperçu">
              {r.images.map((im, i) => (
                <button
                  key={im.src}
                  type="button"
                  onClick={() => setActive(i)}
                  aria-pressed={active === i}
                  aria-label={im.alt}
                  className={cn(
                    "relative h-12 w-16 overflow-hidden rounded-md ring-2 transition",
                    active === i ? "ring-amber-600" : "ring-transparent opacity-70 hover:opacity-100",
                  )}
                >
                  <Image src={im.src} alt="" fill sizes="64px" className="object-cover object-top" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Lecture */}
        <div className="min-h-0 p-6 sm:p-8 lg:overflow-y-auto lg:p-10">
          <p className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-amber-800">
            {CATEGORY_LABELS[r.category]}
            <span className="rounded-full bg-[#f3ebe0] px-2.5 py-1 normal-case tracking-normal av-ink-soft">{KIND_LABELS[r.kind]}</span>
          </p>
          <h2 id="realisation-title" className="mt-3 pr-10 font-display text-3xl font-semibold leading-tight tracking-tight av-ink">
            {r.title}
          </h2>
          <p className="mt-1 text-sm av-muted">
            {r.persona}
            {r.kind === "demo" && " (personnage fictif)"}
          </p>

          <dl className="mt-7 space-y-6">
            {rows.map((row, i) => (
              <div key={row.label} className="grid grid-cols-[2rem_1fr] gap-x-3">
                <dt className="contents">
                  <span className="pt-0.5 font-display text-lg font-semibold tabular-nums text-amber-700">0{i + 1}</span>
                  <span className="font-bold av-ink">{row.label}</span>
                </dt>
                <dd className="col-start-2 mt-1 leading-relaxed av-ink-soft">{row.text}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-[#ecdfcf] pt-6">
            <Link
              href={`/services#${r.service}`}
              className="av-cta inline-flex h-12 items-center gap-2 rounded-full px-6 font-semibold text-white"
            >
              Je veux le même <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            {r.open && (
              <a
                href={r.open.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-12 items-center gap-1.5 font-semibold av-brand underline decoration-amber-600/30 underline-offset-4 hover:decoration-amber-600"
              >
                {r.open.label} <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                <span className="sr-only">(nouvel onglet)</span>
              </a>
            )}
          </div>
        </div>
      </motion.div>
    </motion.div>
  )
}
