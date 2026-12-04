"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { ArrowUpRight, MapPin } from "lucide-react"
import { ChapterHeading, Reveal } from "./primitives"
import { isExpired, jobPath } from "@/lib/jobs"

type Offer = {
  id: number
  title: string
  company: string
  location: string
  type: string
  expire: string // JJ/MM/AAAA (format de /api/jobs/get-offers)
}

/** Les vraies offres ouvertes, lues dans la base. Aucune offre affichée si aucune n'est ouverte. */
export default function LatestOffers() {
  const [offers, setOffers] = useState<Offer[] | null>(null)

  useEffect(() => {
    fetch("/api/jobs/get-offers", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : []))
      .then((data: Offer[]) => setOffers(Array.isArray(data) ? data.filter((o) => !isExpired(o)) : []))
      .catch(() => setOffers([]))
  }, [])

  return (
    <section aria-labelledby="offres-title" className="bg-[#fcfaf6] py-24 lg:py-28">
      <div className="mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:gap-8 lg:px-8">
        <div className="lg:col-span-5">
          <ChapterHeading
            id="offres-title"
            eyebrow="Offres d'emploi"
            title="Des offres vérifiées,"
            highlight="publiées gratuitement."
            intro="En Afrique et à distance. Postulez directement auprès de l'employeur, sans intermédiaire."
          />
          <Reveal className="mt-8 flex flex-wrap gap-x-6 gap-y-3">
            <Link
              href="/offres-emploi"
              className="av-cta inline-flex h-12 items-center gap-2 rounded-full px-6 font-semibold text-white"
            >
              Voir toutes les offres <ArrowUpRight className="h-4 w-4" />
            </Link>
            <Link
              href="/add-offres"
              className="inline-flex h-12 items-center font-semibold av-brand underline decoration-amber-600/30 underline-offset-4 hover:decoration-amber-600"
            >
              Recruteur ? Publier une offre
            </Link>
          </Reveal>
        </div>

        <div className="lg:col-span-7">
          {offers === null && <p className="py-10 av-muted" role="status">Chargement des offres…</p>}
          {offers !== null && offers.length === 0 && (
            <div className="rounded-[1.75rem] border border-[#ecdfcf] bg-white p-8 sm:p-10">
              <p className="text-sm av-muted">Aucune offre ouverte en ce moment : les prochaines arrivent sur la page des offres.</p>
              <p className="mt-6 font-display text-3xl font-semibold leading-tight tracking-tight av-ink">
                Vous recrutez&nbsp;? <span className="av-brand-text">Votre offre peut être la prochaine.</span>
              </p>
              <ul className="mt-6 space-y-2 av-ink-soft">
                <li>• Publication gratuite, après vérification par l&apos;équipe ArtiVisio</li>
                <li>• Les candidats postulent directement auprès de vous</li>
              </ul>
              <Link
                href="/add-offres"
                className="av-cta mt-8 inline-flex h-12 items-center gap-2 rounded-full px-6 font-semibold text-white"
              >
                Publier une offre <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
          )}
          {offers !== null && offers.length > 0 && (
            <ul className="divide-y divide-[#ecdfcf] rounded-[1.75rem] border border-[#ecdfcf] bg-white">
              {offers.slice(0, 4).map((o) => (
                <li key={o.id}>
                  <Link
                    href={jobPath(o)}
                    className="group flex items-center justify-between gap-4 p-5 sm:p-6"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-lg font-bold av-ink group-hover:text-amber-800">{o.title}</p>
                      <p className="mt-1 flex flex-wrap items-center gap-x-3 text-sm av-muted">
                        <span className="font-semibold av-ink-soft">{o.company}</span>
                        <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {o.location}</span>
                        <span>{o.type}</span>
                      </p>
                    </div>
                    <span className="shrink-0 text-right text-xs av-muted">
                      jusqu&apos;au<br />
                      <span className="font-semibold tabular-nums av-ink-soft">{o.expire}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  )
}
