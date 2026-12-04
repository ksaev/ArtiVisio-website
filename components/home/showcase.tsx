"use client"

import Image from "next/image"
import Link from "next/link"
import { ArrowUpRight } from "lucide-react"
import { cn } from "@/lib/utils"
import { ChapterHeading, Reveal } from "./primitives"
import { CATEGORY_LABELS, KIND_LABELS, REALISATIONS } from "@/lib/realisations"

// Extrait du catalogue unique (lib/realisations.ts) : le dossier complet, un CV, une lettre.
const items = ["dossier-rh-samira-benali", "cv-qhse-henri-felix", "lettre-candidature-spontanee-jean-francois"]
  .map((slug) => REALISATIONS.find((r) => r.slug === slug)!)
  .map((r) => ({
    slug: r.slug,
    title: r.title,
    client: `${r.persona} · ${KIND_LABELS[r.kind].toLowerCase()}`,
    category: CATEGORY_LABELS[r.category],
    image: r.images[0].src,
    landscape: r.images[0].width > r.images[0].height,
    description: r.summary,
  }))

export default function Showcase() {
  return (
    <section id="realisations" aria-labelledby="realisations-title" className="bg-[#fcfaf6] py-24 lg:py-32">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <ChapterHeading
            id="realisations-title"
            eyebrow="Nos réalisations"
            title="Des profils qui"
            highlight="ne passent plus inaperçus."
            intro="CV, lettres et portfolios : des modèles de démonstration, aux noms fictifs, pour montrer notre travail sans exposer nos clients."
          />
          <Reveal>
            <Link
              href="/realisations"
              className="inline-flex items-center gap-2 font-semibold av-brand underline decoration-amber-600/30 underline-offset-4 hover:decoration-amber-600"
            >
              Toutes les réalisations <ArrowUpRight className="h-4 w-4" />
            </Link>
          </Reveal>
        </div>

        <ul className="mt-14 grid gap-x-6 gap-y-12 md:grid-cols-2 lg:grid-cols-3">
          {items.map((item, i) => {
            return (
              <Reveal as="li" key={item.title} delay={(i % 3) * 0.08} className={cn(i % 3 === 1 && "lg:translate-y-10")}>
                <Link href={`/realisations#${item.slug}`} className="group block">
                  <div className="relative aspect-[4/3] overflow-hidden rounded-[1.5rem] border border-[#ecdfcf] bg-[#f6efe5]">
                    <Image
                      src={item.image}
                      alt={`${item.category} — ${item.title}`}
                      fill
                      sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
                      className={cn("object-cover transition-transform duration-700 group-hover:scale-105", item.landscape ? "object-left-top" : "object-top")}
                    />
                    <span className="absolute left-4 top-4 rounded-full bg-white/90 px-3 py-1 text-xs font-bold av-ink backdrop-blur">
                      {item.category}
                    </span>
                    <span className="absolute bottom-4 right-4 flex h-11 w-11 items-center justify-center rounded-full bg-white text-amber-800 opacity-0 shadow-lg transition-all duration-300 group-hover:opacity-100 group-focus-visible:opacity-100">
                      <ArrowUpRight className="h-5 w-5" />
                    </span>
                  </div>
                  <div className="mt-5 flex items-start justify-between gap-4">
                    <div>
                      <h3 className="text-lg font-bold av-ink group-hover:text-amber-800">{item.title}</h3>
                      <p className="mt-1 text-sm av-muted">{item.client}</p>
                    </div>
                  </div>
                  <p className="mt-2 leading-relaxed av-ink-soft">{item.description}</p>
                </Link>
              </Reveal>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
