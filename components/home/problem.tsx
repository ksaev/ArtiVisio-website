"use client"

import { Reveal } from "./primitives"

// À qui s'adresse le site et quel problème il résout, dit franchement.
const causes = [
  {
    n: "01",
    title: "Le CV ne passe pas le premier tri",
    text: "Mise en page confuse, mots clés absents : il est écarté avant d'être lu.",
  },
  {
    n: "02",
    title: "Le profil en ligne ne rassure pas",
    text: "Le recruteur cherche votre nom. Ce qu'il trouve ne donne pas envie d'appeler.",
  },
  {
    n: "03",
    title: "L'entretien se prépare mal seul",
    text: "Le stress, les questions pièges, le salaire : tout se joue en quelques minutes.",
  },
]

export default function Problem() {
  return (
    <section aria-labelledby="probleme-title" className="relative overflow-hidden bg-[#2a1d12] text-[#f5ebdf]">
      <div aria-hidden="true" className="absolute inset-0 opacity-40 [background-image:linear-gradient(to_right,rgb(245_165_36/0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgb(245_165_36/0.06)_1px,transparent_1px)] [background-size:56px_56px]" />
      <div className="relative mx-auto grid max-w-7xl gap-14 px-4 py-20 sm:px-6 lg:grid-cols-12 lg:gap-8 lg:px-8 lg:py-28">
        <Reveal className="lg:col-span-5">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-400">Le constat</p>
          <h2 id="probleme-title" className="mt-4 font-display text-[2.1rem] font-semibold leading-[1.08] tracking-[-0.02em] sm:text-5xl text-balance">
            Vous postulez.
            <br />
            <span className="text-amber-400">Personne ne rappelle.</span>
          </h2>
          <p className="mt-6 max-w-md text-lg leading-relaxed text-[#dccbb8]">
            Le talent ne suffit pas : il faut qu&apos;il se voie. Trois raisons reviennent presque toujours.
          </p>
        </Reveal>

        <ol className="lg:col-span-7 lg:col-start-6 divide-y divide-white/10 border-y border-white/10">
          {causes.map((c, i) => (
            <Reveal as="li" key={c.n} delay={i * 0.08} className="grid grid-cols-[3.5rem_1fr] gap-4 py-7 sm:grid-cols-[5rem_1fr]">
              <span className="font-display text-4xl font-semibold tabular-nums text-amber-400/80 sm:text-5xl">{c.n}</span>
              <div>
                <h3 className="text-xl font-bold text-white">{c.title}</h3>
                <p className="mt-2 leading-relaxed text-[#cdbba6]">{c.text}</p>
              </div>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  )
}
