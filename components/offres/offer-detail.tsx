"use client"

import Link from "next/link"
import { useEffect, useMemo, useState } from "react"
import { MotionConfig, motion } from "framer-motion"
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Banknote,
  Briefcase,
  CalendarClock,
  CalendarDays,
  Check,
  Copy,
  Layers,
  Mail,
  MapPin,
  Share2,
  ShieldCheck,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { PRO_URL } from "@/lib/site"
import {
  closingLabel,
  countryLabel,
  daysLeft,
  fetchJobs,
  initials,
  isExpired,
  isoDate,
  jobPath,
  sectorLabel,
  trackEvent,
  type JobOffer,
} from "@/lib/jobs"

const ease = [0.22, 1, 0.36, 1] as const
// Puces, tirets et émojis en début de ligne (les annonces en base en contiennent) : retirés à l'affichage.
const LEADING_SYMBOLS = /^[-•*\p{Extended_Pictographic}\uFE0F\u200D\s]+/u

export default function OfferDetail({ slug }: { slug: string }) {
  const id = Number(slug.split("-")[0])
  const [jobs, setJobs] = useState<JobOffer[] | null>(null)
  const [error, setError] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    fetchJobs()
      .then(setJobs)
      .catch(() => {
        setError(true)
        setJobs([])
      })
  }, [])

  const now = useMemo(() => new Date(), [])
  const job = jobs?.find((j) => j.id === id) ?? null
  const expired = job ? isExpired(job, now) : false

  // Offres proches : même secteur, puis même pays, puis récentes ; toujours ouvertes.
  const similar = useMemo(() => {
    if (!job || !jobs) return []
    const others = jobs.filter((j) => j.id !== job.id && !isExpired(j, now))
    const ranked = [
      ...others.filter((j) => j.sector === job.sector),
      ...others.filter((j) => j.sector !== job.sector && j.countryId === job.countryId),
      ...others.filter((j) => j.sector !== job.sector && j.countryId !== job.countryId),
    ]
    return ranked.slice(0, 3)
  }, [job, jobs, now])

  // Titre de l'onglet et données structurées (JobPosting), seulement pour une offre ouverte.
  useEffect(() => {
    if (!job) return
    document.title = `${job.title} · ${job.company} | Offres d'emploi ArtiVisio`
    if (expired) return
    const el = document.createElement("script")
    el.type = "application/ld+json"
    el.text = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "JobPosting",
      title: job.title,
      description: [job.description, ...job.requirements].filter(Boolean).join("\n"),
      datePosted: isoDate(job.posted),
      validThrough: isoDate(job.expire),
      employmentType: job.type || undefined,
      hiringOrganization: { "@type": "Organization", name: job.company },
      jobLocation: {
        "@type": "Place",
        address: { "@type": "PostalAddress", addressLocality: job.location, addressCountry: job.countryId?.toUpperCase() },
      },
    })
    document.head.appendChild(el)
    return () => el.remove()
  }, [job, expired])

  const share = async () => {
    if (!job) return
    trackEvent(job.id, "share")
    const url = window.location.origin + jobPath(job)
    if (navigator.share) {
      try {
        await navigator.share({ title: job.title, text: `${job.title} · ${job.company}`, url })
        return
      } catch {
        /* partage annulé : on propose la copie */
      }
    }
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch {}
  }

  if (jobs === null) return <DetailSkeleton />

  if (!job) {
    return (
      <div className="bg-[#fcfaf6] av-page-top pb-24">
        <div className="mx-auto max-w-2xl px-4 text-center">
          <p className="av-eyebrow">Offres d&apos;emploi</p>
          <h1 className="mt-4 font-display text-4xl font-semibold av-ink">
            {error ? "L'offre n'a pas pu être chargée." : "Cette offre n'existe plus."}
          </h1>
          <p className="mt-4 av-ink-soft">
            {error ? "Vérifiez votre connexion puis réessayez." : "Elle a peut-être été retirée par l'employeur. D'autres offres vous attendent."}
          </p>
          <Link href="/offres-emploi" className="av-cta mt-8 inline-flex h-12 items-center gap-2 rounded-full px-6 font-semibold text-white">
            Voir les offres ouvertes <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    )
  }

  const place = [job.location, countryLabel(job.countryId)].filter(Boolean).join(", ")
  const sectorName = sectorLabel(job.sector)
  const left = daysLeft(job, now)
  const mail = job.mail?.trim()
  const link = job.link?.trim()
  const mailHref = mail
    ? `mailto:${mail}?subject=${encodeURIComponent(`Candidature : ${job.title}`)}&body=${encodeURIComponent(
        `Madame, Monsieur,\n\nJe vous adresse ma candidature au poste de ${job.title}, offre vue sur ArtiVisio.\n\n`,
      )}`
    : null

  const missing = (v?: string | null) => !v?.trim() || /^non\s+pr[ée]cis/i.test(v.trim())
  const meta = [
    { icon: MapPin, label: "Lieu", value: place },
    { icon: Briefcase, label: "Contrat", value: job.type?.trim() },
    { icon: Banknote, label: "Rémunération", value: job.salary?.trim() },
    { icon: Layers, label: "Secteur", value: sectorName },
  ].filter((m) => !missing(m.value))

  return (
    <MotionConfig reducedMotion="user">
      <div className="bg-[#fcfaf6]">
        <div className="mx-auto grid max-w-7xl gap-6 px-4 av-page-top pb-16 sm:px-6 lg:grid-cols-12 lg:gap-8 lg:px-8 lg:pb-20">
          <div className="min-w-0 lg:col-span-8">
            <nav aria-label="Fil d'Ariane" className="flex flex-wrap items-center gap-x-2 text-sm av-muted">
              <Link href="/offres-emploi" className="inline-flex items-center gap-1.5 font-semibold av-brand hover:underline">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Offres d&apos;emploi
              </Link>
              {sectorName && (
                <>
                  <span aria-hidden="true">/</span>
                  <Link href={`/offres-emploi?secteur=${encodeURIComponent(job.sector)}`} className="truncate hover:text-amber-800 hover:underline">
                    {sectorName}
                  </Link>
                </>
              )}
            </nav>

            {/* ── En-tête de l'offre ── */}
            <motion.header
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease }}
              className="mt-4 rounded-[1.5rem] border border-[#ecdfcf] bg-white p-5 sm:p-8"
            >
              <div className="flex items-center gap-4">
                <span
                  aria-hidden="true"
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#f3ebe0] font-display text-lg font-semibold text-amber-800 ring-1 ring-[#e7d9c7] sm:h-14 sm:w-14 sm:text-xl"
                >
                  {initials(job.company)}
                </span>
                <div className="min-w-0">
                  <p className="truncate font-semibold av-ink">{job.company}</p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                    <span className={cn("inline-flex items-center gap-1.5 font-semibold", expired ? "text-stone-500" : "text-emerald-700")}>
                      <span aria-hidden="true" className={cn("h-1.5 w-1.5 rounded-full", expired ? "bg-stone-400" : "bg-emerald-500")} />
                      {expired ? "Clôturée" : "Ouverte"}
                    </span>
                    <span aria-hidden="true" className="av-muted">·</span>
                    <span className={cn(left !== null && left <= 3 ? "font-semibold text-amber-800" : "av-muted")}>
                      {expired ? `depuis le ${job.expire}` : closingLabel(job, now)}
                    </span>
                  </p>
                </div>
              </div>

              <h1 className="mt-5 font-display text-[1.75rem] font-semibold leading-[1.12] tracking-[-0.015em] av-ink sm:text-[2.4rem] text-balance">
                {job.title}
              </h1>

              {meta.length > 0 && (
                <ul className="mt-5 flex flex-wrap gap-2" aria-label="Informations clés">
                  {meta.map(({ icon: Icon, label, value }) => (
                    <li key={label} className="inline-flex items-center gap-1.5 rounded-full bg-[#f6efe5] px-3 py-1.5 text-sm font-medium av-ink-soft">
                      <Icon className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
                      <span className="sr-only">{label} : </span>
                      {value}
                    </li>
                  ))}
                </ul>
              )}

              <p className="mt-5 flex flex-wrap gap-x-5 gap-y-1 border-t border-[#f0e6da] pt-4 text-sm av-muted">
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" /> Publiée le {job.posted}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" /> Date limite : {job.expire}
                </span>
              </p>

              {/* Accès direct à la candidature sur mobile (la colonne d'action passe sous le texte) */}
              <a
                href="#postuler"
                className={cn(
                  "mt-5 flex h-12 items-center justify-center gap-2 rounded-full px-6 font-semibold lg:hidden",
                  expired ? "border border-[#dccbb8] bg-white av-ink" : "av-cta text-white",
                )}
              >
                {expired ? "Voir les détails de clôture" : "Postuler à cette offre"} <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </a>
            </motion.header>

            {/* ── Contenu ── */}
            {(job.description.trim() || job.requirements.length > 0) && (
              <article className="mt-6 space-y-8 rounded-[1.5rem] border border-[#ecdfcf] bg-white p-5 sm:p-8">
                {job.description.trim() && (
                  <section aria-labelledby="mission-title">
                    <h2 id="mission-title" className="text-xs font-bold uppercase tracking-[0.18em] text-amber-800">Le poste</h2>
                    <div className="mt-4 space-y-3 text-[1rem] leading-[1.75] av-ink-soft">
                      {job.description
                        .split(/\n+/)
                        .map((p) => p.replace(LEADING_SYMBOLS, "").trim())
                        .filter(Boolean)
                        .map((p, i) => (
                          <p key={i}>{p}</p>
                        ))}
                    </div>
                  </section>
                )}

                {job.requirements.length > 0 && (
                  <section aria-labelledby="profil-title" className={cn(job.description.trim() && "border-t border-[#f0e6da] pt-8")}>
                    <h2 id="profil-title" className="text-xs font-bold uppercase tracking-[0.18em] text-amber-800">Profil recherché</h2>
                    <ul className="mt-4 space-y-2.5">
                      {job.requirements.map((req, i) => (
                        <li key={i} className="flex gap-3 leading-relaxed av-ink-soft">
                          <Check className="mt-1 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                          <span>{req.replace(LEADING_SYMBOLS, "")}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </article>
            )}
          </div>

          {/* ── Colonne d'action ── */}
          <aside className="space-y-5 lg:col-span-4 lg:pt-9">
            <div id="postuler" className="scroll-mt-32 rounded-[1.5rem] border border-[#ecdfcf] bg-white p-6 lg:sticky lg:top-[calc(var(--av-promo-h)+6rem)]">
              <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-amber-800">Postuler</h2>
              {expired ? (
                <>
                  <p className="mt-3 text-[0.95rem] leading-relaxed av-ink-soft">
                    Cette offre est clôturée depuis le {job.expire}. Les candidatures ne sont plus recevables.
                  </p>
                  <Link href="/offres-emploi" className="av-cta mt-5 flex h-12 items-center justify-center gap-2 rounded-full px-6 font-semibold text-white">
                    Voir les offres ouvertes <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </>
              ) : (
                <>
                  <p className="mt-3 text-[0.95rem] leading-relaxed av-ink-soft">
                    Vous postulez directement auprès de {job.company}.{left !== null && ` Il vous reste ${left === 0 ? "aujourd'hui" : left === 1 ? "jusqu'à demain" : `${left} jours`}.`}
                  </p>
                  <div className="mt-5 space-y-3">
                    {mailHref && (
                      <a
                        href={mailHref}
                        onClick={() => trackEvent(job.id, "click")}
                        className="av-cta flex h-12 items-center justify-center gap-2 rounded-full px-6 font-semibold text-white"
                      >
                        <Mail className="h-4 w-4" aria-hidden="true" /> Postuler par e-mail
                      </a>
                    )}
                    {link && (
                      <a
                        href={link}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => trackEvent(job.id, "click")}
                        className={cn(
                          "flex h-12 items-center justify-center gap-2 rounded-full px-6 font-semibold",
                          mailHref ? "border border-[#dccbb8] av-ink hover:border-amber-600 hover:text-amber-800" : "av-cta text-white",
                        )}
                      >
                        <ArrowUpRight className="h-4 w-4" aria-hidden="true" /> Postuler sur le site de l&apos;employeur
                        <span className="sr-only">(nouvel onglet)</span>
                      </a>
                    )}
                    {!mailHref && !link && (
                      <p className="rounded-xl bg-[#f6efe5] p-4 text-sm av-ink-soft">
                        Les modalités de candidature ne sont pas précisées. <Link href="/contact" className="font-semibold underline">Écrivez-nous</Link> : nous transmettrons.
                      </p>
                    )}
                  </div>
                  {mail && <p className="mt-3 break-all text-center text-xs av-muted">{mail}</p>}
                </>
              )}

              <button
                type="button"
                onClick={share}
                className="mt-5 flex h-11 w-full items-center justify-center gap-2 rounded-full border border-[#ecdfcf] text-sm font-semibold av-ink-soft transition-colors hover:border-amber-600 hover:text-amber-800"
              >
                {copied ? <Copy className="h-4 w-4" aria-hidden="true" /> : <Share2 className="h-4 w-4" aria-hidden="true" />}
                <span aria-live="polite">{copied ? "Lien copié" : "Partager l'offre"}</span>
              </button>

              <p className="mt-5 flex gap-2 border-t border-[#f0e6da] pt-4 text-xs leading-relaxed av-muted">
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                Offre vérifiée par l&apos;équipe ArtiVisio avant publication. Ne payez jamais pour postuler.
              </p>
            </div>

            <div className="rounded-[1.5rem] border border-[#ecdfcf] bg-[#f6efe5] p-6">
              <p className="av-eyebrow">Avant d&apos;envoyer</p>
              <p className="mt-3 font-display text-xl font-semibold leading-snug av-ink">Un CV et une lettre à la hauteur de ce poste.</p>
              <div className="mt-4 flex flex-col gap-2 text-sm font-semibold">
                <Link href="/services#cv-lettre" className="inline-flex items-center gap-1.5 av-brand underline decoration-amber-600/30 underline-offset-4 hover:decoration-amber-600">
                  CV et lettre de motivation <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
                <Link href="/services#entretien" className="inline-flex items-center gap-1.5 av-brand underline decoration-amber-600/30 underline-offset-4 hover:decoration-amber-600">
                  Préparer mon entretien <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
                <a href={PRO_URL} className="inline-flex items-center gap-1.5 av-brand underline decoration-amber-600/30 underline-offset-4 hover:decoration-amber-600">
                  Suivre ma candidature avec ArtiVisio Pro <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>
          </aside>
        </div>

        {/* ── Offres proches ── */}
        {similar.length > 0 && (
          <section aria-labelledby="similaires-title" className="border-t border-[#ecdfcf] bg-white py-14 lg:py-20">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <h2 id="similaires-title" className="font-display text-3xl font-semibold av-ink">Offres proches</h2>
                <Link href="/offres-emploi" className="inline-flex items-center gap-1.5 font-semibold av-brand underline decoration-amber-600/30 underline-offset-4 hover:decoration-amber-600">
                  Toutes les offres <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
              <ul className="mt-8 grid gap-4 md:grid-cols-3">
                {similar.map((o) => (
                  <li key={o.id}>
                    <Link
                      href={jobPath(o)}
                      className="group flex h-full flex-col rounded-[1.5rem] border border-[#ecdfcf] bg-[#fcfaf6] p-5 transition-colors hover:border-amber-600"
                    >
                      <span className="flex items-center gap-3">
                        <span aria-hidden="true" className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#f3ebe0] font-display font-semibold text-amber-800">
                          {initials(o.company)}
                        </span>
                        <span className="min-w-0 text-sm">
                          <span className="block truncate font-semibold av-ink">{o.company}</span>
                          <span className="block truncate av-muted">{[o.location, countryLabel(o.countryId)].filter(Boolean).join(", ")}</span>
                        </span>
                      </span>
                      <span className="mt-4 line-clamp-2 text-lg font-bold leading-snug av-ink group-hover:text-amber-800">{o.title}</span>
                      <span className="mt-auto flex items-center justify-between pt-5 text-xs font-semibold av-muted">
                        {closingLabel(o, now)}
                        <ArrowRight className="h-4 w-4 text-amber-800 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}
      </div>
    </MotionConfig>
  )
}

function DetailSkeleton() {
  return (
    <div className="bg-[#fcfaf6] av-page-top pb-24" aria-busy="true" aria-label="Chargement de l'offre">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <span className="block h-4 w-32 animate-pulse rounded bg-[#f3ebe0]" />
        <div className="mt-8 flex gap-6">
          <span className="h-20 w-20 animate-pulse rounded-2xl bg-[#f3ebe0]" />
          <span className="flex-1 space-y-3">
            <span className="block h-4 w-40 animate-pulse rounded bg-[#f6efe5]" />
            <span className="block h-10 w-3/4 animate-pulse rounded bg-[#f3ebe0]" />
            <span className="block h-5 w-1/3 animate-pulse rounded bg-[#f6efe5]" />
          </span>
        </div>
        <span className="mt-10 block h-24 animate-pulse rounded-[1.5rem] bg-white" />
      </div>
    </div>
  )
}
