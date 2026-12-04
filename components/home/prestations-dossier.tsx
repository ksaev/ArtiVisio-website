"use client"

import Image from "next/image"
import Link from "next/link"
import { ArrowUpRight, MessageCircle } from "lucide-react"
import { GROUPS, PRESTATIONS, priceLabel, whatsappOrderUrl, type Prestation } from "@/lib/prestations"
import { ChapterHeading, Reveal } from "./primitives"

/** Une prestation = une ligne de dossier : numéro, promesse, pour qui, prix, commande. */
function Row({ p, n }: { p: Prestation; n: number }) {
  return (
    <Reveal as="li" className="group grid gap-4 border-t border-[#d6bfae] py-8 first:border-t-0 sm:grid-cols-[3.5rem_1fr_auto] sm:gap-6">
      <span className="font-display text-2xl font-semibold tabular-nums av-muted">{String(n).padStart(2, "0")}</span>
      <div>
        <h3 className="font-display text-2xl font-semibold tracking-tight av-ink sm:text-[1.75rem]">
          <Link href={`/services#${p.slug}`} className="hover:text-amber-800">
            {p.title}
          </Link>
        </h3>
        <p className="mt-2 text-lg leading-relaxed av-ink-soft">{p.promise}</p>
        <p className="mt-3 text-sm av-muted">
          <span className="font-semibold av-brand">Pour vous si</span> — {p.forWho.charAt(0).toLowerCase() + p.forWho.slice(1)}
        </p>
      </div>
      <div className="flex flex-row items-center gap-3 sm:flex-col sm:items-end sm:justify-between">
        {p.price && <p className="text-sm font-semibold av-ink sm:text-right">{priceLabel(p)}</p>}
        <a
          href={whatsappOrderUrl(p.title)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-11 items-center gap-2 rounded-full border-2 border-[#2b2016]/15 bg-white px-4 text-sm font-semibold av-ink transition-colors hover:border-amber-600 hover:text-amber-800"
          aria-label={`Commander « ${p.title} » sur WhatsApp`}
        >
          <MessageCircle className="h-4 w-4 text-[#25D366]" /> Commander
        </a>
      </div>
    </Reveal>
  )
}

export default function PrestationsDossier() {
  const groups = (["etre-vu", "etre-pret"] as const).map((g) => ({
    key: g,
    ...GROUPS[g],
    items: PRESTATIONS.filter((p) => p.group === g),
  }))

  let counter = 0

  return (
    <section id="prestations" aria-labelledby="prestations-title" className="bg-[#fcfaf6] py-24 lg:py-32">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <ChapterHeading
            id="prestations-title"
            eyebrow="Nos prestations"
            title="Cinq façons de"
            highlight="vous rendre visible."
            intro="Chaque prestation se commande sur WhatsApp : on échange d'abord sur votre situation, et vous recevez le tarif et le délai avant de vous engager."
          />
          <Reveal>
            <Link
              href="/services"
              className="inline-flex items-center gap-2 font-semibold av-brand underline decoration-amber-600/30 underline-offset-4 hover:decoration-amber-600"
            >
              Le détail de chaque prestation <ArrowUpRight className="h-4 w-4" />
            </Link>
          </Reveal>
        </div>

        <div className="mt-16 space-y-20">
          {groups.map((g, gi) => (
            <div key={g.key} className="grid gap-10 lg:grid-cols-12 lg:gap-8">
              {/* Intercalaire du dossier */}
              <div className="lg:col-span-4">
                <div className="lg:sticky lg:top-28">
                  <p className="av-eyebrow">Intercalaire {gi + 1}</p>
                  <p className="mt-3 font-display text-4xl font-semibold tracking-tight av-ink">{g.label}</p>
                  <p className="mt-3 max-w-xs leading-relaxed av-ink-soft">{g.intro}</p>
                  <div className="relative mt-8 hidden aspect-[4/5] w-[78%] overflow-hidden rounded-2xl border border-[#ecdfcf] bg-white p-1.5 av-paper-shadow lg:block lg:-rotate-2">
                    <div className="relative h-full w-full overflow-hidden rounded-xl">
                      <Image
                        src={gi === 0 ? "/CVP.webp" : "/images/coaching/coaching.jpg"}
                        alt={gi === 0 ? "CV réalisé par ArtiVisio" : "Séance de coaching ArtiVisio"}
                        fill
                        sizes="25vw"
                        className={gi === 0 ? "object-cover object-top" : "object-cover"}
                      />
                    </div>
                  </div>
                </div>
              </div>

              <ol className="lg:col-span-8">
                {g.items.map((p) => {
                  counter += 1
                  return <Row key={p.slug} p={p} n={counter} />
                })}
              </ol>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
