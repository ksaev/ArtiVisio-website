"use client"

import Image from "next/image"
import { Star } from "lucide-react"
import { ChapterHeading, Reveal } from "./primitives"

const featured = {
  name: "Romaric Mangoua",
  role: "Commercial B to B solution IT & cybersécurité",
  company: "Infinity Africa Technology",
  avatar: "/images/temoignages/temoignage5.jpg",
  text: "Grâce à ArtiVisio, j'ai décroché mon emploi actuel. J'ai apprécié la clarté des offres et la qualité des échanges. Votre soutien a été déterminant.",
}

const others = [
  {
    name: "Ahiri Jeanne",
    role: "Comptable · Cabinet Abundance Consulting",
    avatar: "/images/temoignages/temoignage1.jpg",
    text: "Leur approche en personal branding m'a permis de mieux mettre en avant mes compétences sur LinkedIn. J'ai gagné en visibilité.",
  },
  {
    name: "Kouassi Lambert Médard",
    role: "Assistant comptable · KS Côte d'Ivoire",
    avatar: "/images/temoignages/temoignage7.jpg",
    text: "Mon CV et mon portfolio ont pris une dimension beaucoup plus professionnelle. J'ai rapidement obtenu des entretiens.",
  },
  {
    name: "N'Da Franck Olivier",
    role: "Technicien laboratoire · Clinique Polymed",
    avatar: "/images/temoignages/temoignage4.jpg",
    text: "J'ai restructuré mon CV et décroché un entretien en moins d'un mois.",
  },
  {
    name: "Laurette Blin",
    role: "Conseillère client · 7 Days Group",
    avatar: "/images/temoignages/temoignage6.jpg",
    text: "Au-delà des services, j'ai apprécié le réseau et les conseils pratiques. ArtiVisio m'a aidée à franchir un cap.",
  },
  {
    name: "Gnahore Zebro Elvire",
    role: "Stagiaire · MINEDDTE / PNCC",
    avatar: "/images/temoignages/temoignage8.jpg",
    text: "L'accompagnement m'a aidée à clarifier mes objectifs et à mieux structurer mon parcours professionnel.",
  },
]

function Stars() {
  return (
    <div className="flex gap-0.5" aria-label="5 étoiles sur 5">
      {Array.from({ length: 5 }).map((_, i) => (
        <Star key={i} className="h-4 w-4 fill-amber-500 text-amber-500" aria-hidden="true" />
      ))}
    </div>
  )
}

export default function Voices() {
  return (
    <section id="temoignages" aria-labelledby="temoignages-title" className="bg-[#f6efe5] py-24 lg:py-32">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <ChapterHeading
          id="temoignages-title"
          eyebrow="Ils témoignent"
          title="Leur carrière a pris"
          highlight="un nouveau départ."
        />

        <div className="mt-14 grid gap-6 lg:grid-cols-[1.15fr_1fr] lg:items-start">
          <Reveal className="lg:sticky lg:top-28">
            <figure className="relative flex flex-col justify-between overflow-hidden rounded-[2rem] bg-white p-8 sm:p-10 av-paper-shadow">
              <span aria-hidden="true" className="absolute -right-4 -top-10 text-[12rem] font-extrabold leading-none text-amber-100">
                “
              </span>
              <div className="relative">
                <Stars />
                <blockquote className="mt-6 font-display text-2xl font-medium leading-snug tracking-tight av-ink sm:text-[2rem] text-balance">
                  {featured.text}
                </blockquote>
              </div>
              <figcaption className="relative mt-10 flex items-center gap-4">
                <Image src={featured.avatar} alt="" width={64} height={64} className="h-16 w-16 rounded-full object-cover ring-4 ring-amber-100" />
                <div>
                  <p className="font-bold av-ink">{featured.name}</p>
                  <p className="text-sm av-muted">{featured.role}</p>
                  <p className="text-sm font-semibold av-brand">{featured.company}</p>
                </div>
              </figcaption>
            </figure>
          </Reveal>

          <ul className="grid gap-4 sm:grid-cols-2">
            {others.map((o, i) => (
              <Reveal as="li" key={o.name} delay={i * 0.06} className={i === others.length - 1 ? "sm:col-span-2" : undefined}>
                <figure className="flex h-full flex-col justify-between rounded-[1.5rem] border border-[#ecdfcf] bg-[#fcfaf6] p-6">
                  <blockquote className="leading-relaxed av-ink-soft">« {o.text} »</blockquote>
                  <figcaption className="mt-5 flex items-center gap-3">
                    <Image src={o.avatar} alt="" width={40} height={40} className="h-10 w-10 rounded-full object-cover" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold av-ink">{o.name}</p>
                      <p className="truncate text-xs av-muted">{o.role}</p>
                    </div>
                  </figcaption>
                </figure>
              </Reveal>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
